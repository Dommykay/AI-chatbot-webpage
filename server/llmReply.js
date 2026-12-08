/**
 * @file Asks Claude for Alexander's reply when neither dialogue.json nor the predicted replies understood the message.
 * Used by POST /api/chat only when LLM_API_KEY is set. Throws on any failure; the caller falls back.
 */
const fs = require('fs');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');

/** Claude model that writes the replies. */
const MODEL = 'claude-opus-5-5';

/** Who Alexander is and how he talks (server/data/persona.md), read once at startup. */
const PERSONA = fs.readFileSync(path.join(__dirname, 'data', 'persona.md'), 'utf-8');

/** The short note telling the model what it is doing, sent before the persona. */
const TASK_NOTE =
  'You are generating the next reply of a chatbot on an educational web page. ' +
  'Below is the persona you play, then the conversation so far, each line labelled with who sent it ' +
  '("User" is the visitor, "Alexander" is you). Write only Alexander\'s next reply. ' +
  'Set "recognisedTopic" to true if you could tell what the visitor wants to talk about, or false if their message ' +
  'is gibberish, unclear, or impossible to connect to anything; after a few false answers in a row the page offers them topics.';

/** Extra rules for Student mode: only what the ancient sources record, with citations. */
const STUDENT_RULES =
  'STUDENT MODE IS ON. Still speak as Alexander, but only say what the ancient sources record ' +
  '(Arrian, Plutarch, Diodorus, Quintus Curtius, Justin). Give each source you rely on in "sources", like "Arrian, *Anabasis* 2.3" or ' +
  '"Plutarch, *Life of Alexander* 6". Where they disagree, say so. If the sources say nothing on it (anything modern, opinions, ' +
  'made-up scenarios), politely decline in character, return no sources, and suggest asking about your life or campaigns. Never invent. ' +
  'If the visitor swears, ignore it and answer the question as normal; do not comment on their language.';

/** Normal mode: playful, and no citations (sources are only named in Student mode). */
const PLAY_RULES =
  'Student mode is off: be entertaining. Do not name ancient writers or cite sources, and return "sources" as an empty list. ' +
  'If the visitor swears, start with one short, proud rebuke of their language in character (never swear back), then answer them anyway.';

/** Shape the reply must come back in, so Student-mode citations, the portrait mood and whether the topic was recognised arrive separately from the text. */
const REPLY_FORMAT = {
  type: 'json_schema',
  schema: {
    type: 'object',
    properties: {
      reply: { type: 'string' },
      sources: { type: 'array', items: { type: 'string' } },
      mood: { type: 'string', enum: ['composed', 'thoughtful'] },
      recognisedTopic: { type: 'boolean' },
    },
    required: ['reply', 'sources', 'mood', 'recognisedTopic'],
    additionalProperties: false,
  },
};

/** Client for the Claude API. Short timeout and one retry, so the visitor isn't left waiting on the typing dots. */
const client = new Anthropic({ apiKey: process.env.LLM_API_KEY, timeout: 30_000, maxRetries: 1 });

/**
 * Turns the chat into labelled lines ("User: ...", "Alexander: ..."), ending with the new message.
 * Accepts both history shapes the server sees: `{ from: 'user' | 'bot' }` (our client) and `{ role: 'user' | 'assistant' }`.
 * @param {string} message The visitor's new message.
 * @param {object[]} history Earlier messages, oldest first.
 * @returns {string} The transcript.
 */
function labelConversation(message, history) {
  const lines = history
    .filter((entry) => entry && typeof entry.text === 'string')
    .map((entry) => {
      const fromBot = entry.from === 'bot' || entry.role === 'assistant';
      return `${fromBot ? 'Alexander' : 'User'}: ${entry.text}`;
    });
  lines.push(`User: ${message}`);
  return lines.join('\n');
}

/**
 * The exact request sent to Claude for one message, kept separate so tests/tryLlm.js can show and check it without calling the API.
 * @param {string} message The visitor's new message.
 * @param {object[]} [history=[]] Earlier messages, oldest first.
 * @param {boolean} [learnerMode=false] Student mode: sourced answers only, with citations.
 * @returns {object} Parameters for client.beta.messages.create.
 */
function buildRequest(message, history = [], learnerMode = false) {
  return {
    model: MODEL,
    max_tokens: 4000,
    // A short chat reply: low effort keeps it quick.
    output_config: { effort: 'low', format: REPLY_FORMAT },
    // If a safety check declines, the API retries on a fallback model inside the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: `${TASK_NOTE}

${PERSONA}

${learnerMode ? STUDENT_RULES : PLAY_RULES}`,
    messages: [{ role: 'user', content: labelConversation(message, Array.isArray(history) ? history : []) }],
  };
}

/**
 * Turns Claude's response into the reply the server sends on, so a bad answer is caught here and the chat falls back.
 * @param {object} response What client.beta.messages.create returned.
 * @param {boolean} [learnerMode=false] Whether Student mode is on (sources are dropped otherwise).
 * @returns {{ reply: string, sources: string[], mood: 'composed' | 'thoughtful', recognisedTopic: boolean }} The reply,
 *   and whether the AI could tell what the visitor was talking about.
 * @throws {Error} If the model stopped early, sent no text, or sent an empty reply.
 */
function readReply(response, learnerMode = false) {
  if (response.stop_reason !== 'end_turn') throw new Error(`LLM stopped early: ${response.stop_reason}`);
  const text = response.content.find((block) => block.type === 'text');
  if (!text) throw new Error('LLM sent no text');
  const parsed = JSON.parse(text.text);
  if (!parsed.reply) throw new Error('LLM sent an empty reply');
  return { reply: parsed.reply, sources: learnerMode ? parsed.sources : [], mood: parsed.mood, recognisedTopic: parsed.recognisedTopic !== false };
}

/**
 * Gets Alexander's reply from Claude.
 * @param {string} message The visitor's new message.
 * @param {object[]} [history=[]] Earlier messages, oldest first.
 * @param {boolean} [learnerMode=false] Student mode: sourced answers only, with citations.
 * @returns {Promise<{ reply: string, sources: string[], mood: 'composed' | 'thoughtful', recognisedTopic: boolean }>} See readReply.
 * @throws {Error} If the API fails, refuses, or sends back something unusable.
 */
async function getLlmReply(message, history = [], learnerMode = false) {
  const response = await client.beta.messages.create(buildRequest(message, history, learnerMode));
  return readReply(response, learnerMode);
}

module.exports = { getLlmReply, buildRequest, readReply, labelConversation };
