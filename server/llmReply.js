/**
 * @file Asks an AI (Claude by default, or the visitor's choice of ChatGPT or Gemini) for Alexander's reply when neither
 * dialogue.json nor the predicted replies understood the message. Uses the visitor's own API key when they gave one in
 * Settings, otherwise the server's LLM_API_KEY (an Anthropic key). Throws on any failure; the caller falls back.
 */
const fs = require('fs');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');

/** Claude model that writes the replies. */
const MODEL = 'claude-opus-5-5';

/**
 * Each AI's models by size tier, biggest first, newest first in each tier. Lists checked against each provider's model
 * list in December 2026; an id a key can't use just fails and the next one is tried, so update them as models change.
 */
const CLAUDE = {
  fable: ['claude-fable-5-2', 'claude-fable-5-1', 'claude-fable-5'],
  opus: [MODEL, 'claude-opus-5', 'claude-opus-4-8', 'claude-opus-4-7', 'claude-opus-4-6'],
  sonnet: ['claude-sonnet-5-5', 'claude-sonnet-5', 'claude-sonnet-4-6'],
  haiku: ['claude-haiku-5-5', 'claude-haiku-4-5'],
};
/** ChatGPT's tiers (Astra > Sol > Terra > Luna), then older untiered models. */
const CHATGPT = {
  astra: ['gpt-6.2-astra', 'gpt-6-astra'],
  sol: ['gpt-6.2-sol', 'gpt-6.1-sol', 'gpt-6-sol', 'gpt-5.6-sol'],
  terra: ['gpt-6.1-terra', 'gpt-5.6-terra'],
  luna: ['gpt-6-luna', 'gpt-5.6-luna'],
  older: ['gpt-5.5', 'gpt-5.4'],
};
/** Gemini's tiers: Gemini 4, Pro, Flash, Flash-Lite. Google doesn't rank the Gemini 4 models, so Hydrogen comes first. */
const GEMINI = {
  four: ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-argon', 'gemini-4-carbon'],
  pro: ['gemini-3.1-pro-preview', 'gemini-2.5-pro'],
  flash: ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3.6-flash', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-2.5-flash'],
  lite: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash-lite'],
};

/**
 * The AIs a visitor can pick in Settings: the name shown to them, the models to try in order (`models`, or `liteModels` in
 * Lite mode), and the first of each (`model`, `liteModel`). When a model fails (busy, down, not open to the key), the
 * next one is tried: first the same tier, then the nearest tiers, until every model has been tried.
 * The client's dropdown (client/src/utils/aiModels.js) lists the same ids.
 */
const PROVIDERS = {
  claude: withOrder('Claude',
    [...CLAUDE.opus, ...CLAUDE.sonnet, ...CLAUDE.fable, ...CLAUDE.haiku],
    [...CLAUDE.haiku, ...CLAUDE.sonnet, ...CLAUDE.opus, ...CLAUDE.fable]),
  chatgpt: withOrder('ChatGPT',
    [...CHATGPT.sol, ...CHATGPT.terra, ...CHATGPT.astra, ...CHATGPT.luna, ...CHATGPT.older],
    [...CHATGPT.luna, ...CHATGPT.terra, ...CHATGPT.sol, ...CHATGPT.astra, ...CHATGPT.older]),
  gemini: withOrder('Gemini',
    [...GEMINI.four, ...GEMINI.pro, ...GEMINI.flash, ...GEMINI.lite],
    [...GEMINI.lite, ...GEMINI.flash, ...GEMINI.pro, ...GEMINI.four]),
};

/**
 * One AI's entry in PROVIDERS.
 * @param {string} label The name shown to the visitor.
 * @param {string[]} models Models to try in order, normally.
 * @param {string[]} liteModels Models to try in order in Lite mode.
 * @returns {{ label: string, model: string, liteModel: string, models: string[], liteModels: string[] }}
 */
function withOrder(label, models, liteModels) {
  return { label, model: models[0], liteModel: liteModels[0], models, liteModels };
}

/** A model isn't tried with less time than this left: it couldn't answer in time anyway. */
const MIN_TRY_MS = 2000;

/** In Lite mode, only this many earlier messages are sent with the new one, so long chats cost less. */
const LITE_HISTORY = 6;

/**
 * Which model of an AI answers.
 * @param {keyof PROVIDERS} provider The AI.
 * @param {boolean} lite Lite mode: the smaller, cheaper model.
 * @returns {string} The model id.
 */
function modelFor(provider, lite) {
  return lite ? PROVIDERS[provider].liteModel : PROVIDERS[provider].model;
}

/**
 * Every model of an AI to try, in order.
 * @param {keyof PROVIDERS} provider The AI.
 * @param {boolean} lite Lite mode: start from the smaller, cheaper models.
 * @returns {string[]} Model ids.
 */
function modelsFor(provider, lite) {
  return lite ? PROVIDERS[provider].liteModels : PROVIDERS[provider].models;
}

/** How long to wait for an AI before giving up, across all the models tried, so the visitor isn't left watching the typing dots. Keep it under the page's REPLY_TIMEOUT_MS (client chatApi.js). */
const TIMEOUT_MS = 30_000;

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

/** Plain words (a Settings switch): every answer in words a child would follow, from the first time. */
const PLAIN_RULES =
  'PLAIN WORDS ARE ON: answer in short, plain words a nine-year-old would understand. Two or three short sentences, ' +
  'no long words where a short one will do, and if a hard name is needed, say who they were. Stay in character.';

/** Debate mode (a Settings switch): challenge the visitor's arguments instead of agreeing with them. */
const DEBATE_RULES =
  'DEBATE MODE IS ON: the visitor wants to be challenged. When they make a claim or an argument, test it: say what the evidence ' +
  '(or your own campaigns) shows against it and ask them to defend it. Hold your position when you are right, even if they push back. ' +
  'Concede plainly, and say what changed your mind, only when they show you are wrong. Never agree just to be agreeable. ' +
  'Keep it to a few sentences and end with one pointed question back to them.';

/**
 * A moment in his life (Settings → Chat): who he is then, and that he can't know what came after.
 * @param {string} moment The moment's description (client/src/data/moments.json `prompt`).
 * @returns {string} The rule.
 */
function momentRules(moment) {
  return `YOU ARE SPEAKING AT ONE MOMENT IN YOUR LIFE. ${moment} Speak from that moment: your age, mood and plans then. ` +
    'Anything that happened later you do not know; talk about it only as a hope or fear, never as something that happened. ' +
    'If the visitor asks about later events, say you cannot know them yet.';
}

/**
 * Extra things the page can ask of a reply, on top of the mode's rules.
 * @typedef {object} ReplyOptions
 * @property {boolean} [plain] Plain words: answer in short, simple words a child would follow.
 * @property {boolean} [debate] Debate mode: challenge the visitor's arguments.
 * @property {string} [moment] A moment in his life to speak from (its description), instead of looking back on all of it.
 */

/**
 * The extra rules for what the page asked of this reply.
 * @param {ReplyOptions} options What was asked.
 * @returns {string[]} Rules to add to the system prompt (none for an ordinary reply).
 */
function optionRules(options) {
  const rules = [];
  if (options.moment) rules.push(momentRules(options.moment));
  if (options.debate) rules.push(DEBATE_RULES);
  if (options.plain) rules.push(PLAIN_RULES);
  return rules;
}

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
 * Everything the AI is told before the chat: the task, the persona, and the rules for the current mode. Same for every AI.
 * @param {boolean} learnerMode Student mode: sourced answers only, with citations.
 * @param {ReplyOptions} [options={}] What the page asked of this reply (e.g. Plain words).
 * @returns {string} The system prompt.
 */
function systemPrompt(learnerMode, options = {}) {
  return [TASK_NOTE, PERSONA, learnerMode ? STUDENT_RULES : PLAY_RULES, ...optionRules(options)].join('\n\n');
}

/**
 * The chat as one labelled transcript, ignoring a history that isn't a list. Lite mode keeps only the latest messages.
 * @param {string} message The visitor's new message.
 * @param {unknown} history Earlier messages, oldest first.
 * @param {boolean} [lite=false] Lite mode: send only the last LITE_HISTORY earlier messages.
 * @returns {string} See labelConversation.
 */
function transcript(message, history, lite = false) {
  const earlier = Array.isArray(history) ? history : [];
  return labelConversation(message, lite ? earlier.slice(-LITE_HISTORY) : earlier);
}

/**
 * The exact request sent to Claude for one message, kept separate so tests/tryLlm.js can show and check it without calling the API.
 * @param {string} message The visitor's new message.
 * @param {object[]} [history=[]] Earlier messages, oldest first.
 * @param {boolean} [learnerMode=false] Student mode: sourced answers only, with citations.
 * @param {boolean} [lite=false] Lite mode: Claude Haiku and a shorter history, to use fewer tokens.
 * @param {ReplyOptions} [options={}] What the page asked of this reply.
 * @param {string} [model] Which Claude model to ask (a backup when the first failed); the first of the list by default.
 * @returns {object} Parameters for client.beta.messages.create.
 */
function buildRequest(message, history = [], learnerMode = false, lite = false, options = {}, model = modelFor('claude', lite)) {
  return {
    model,
    max_tokens: 4000,
    // A short chat reply: low effort keeps it quick.
    output_config: { effort: 'low', format: REPLY_FORMAT },
    // If a safety check declines, the API retries on a fallback model inside the same call.
    // Only on the main model: Claude Haiku has none, and backups may not either (a refusal there tries the next model instead).
    ...(model === MODEL && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
    system: systemPrompt(learnerMode, options),
    messages: [{ role: 'user', content: transcript(message, history, lite) }],
  };
}

/**
 * The request body sent to ChatGPT (OpenAI Responses API) for one message: same prompt and reply shape as Claude's.
 * @param {string} message The visitor's new message.
 * @param {object[]} [history=[]] Earlier messages, oldest first.
 * @param {boolean} [learnerMode=false] Student mode: sourced answers only, with citations.
 * @param {boolean} [lite=false] Lite mode: the smaller model and a shorter history.
 * @param {ReplyOptions} [options={}] What the page asked of this reply.
 * @param {string} [model] Which ChatGPT model to ask; the first of the list by default.
 * @returns {object} JSON body for POST https://api.openai.com/v1/responses.
 */
function buildOpenAiRequest(message, history = [], learnerMode = false, lite = false, options = {}, model = modelFor('chatgpt', lite)) {
  return {
    model,
    max_output_tokens: 4000,
    input: [
      { role: 'system', content: systemPrompt(learnerMode, options) },
      { role: 'user', content: transcript(message, history, lite) },
    ],
    text: { format: { type: 'json_schema', name: 'alexander_reply', schema: REPLY_FORMAT.schema, strict: true } },
  };
}

/**
 * The request body sent to Gemini (generateContent) for one message: same prompt and reply shape as Claude's.
 * @param {string} message The visitor's new message.
 * @param {object[]} [history=[]] Earlier messages, oldest first.
 * @param {boolean} [learnerMode=false] Student mode: sourced answers only, with citations.
 * @param {boolean} [lite=false] Lite mode: a shorter history (the smaller model is picked in the URL, see getLlmReply).
 * @param {ReplyOptions} [options={}] What the page asked of this reply.
 * @returns {object} JSON body for POST .../v1beta/models/<model>:generateContent.
 */
function buildGeminiRequest(message, history = [], learnerMode = false, lite = false, options = {}) {
  const { additionalProperties, ...schema } = REPLY_FORMAT.schema; // not every Gemini schema mode accepts it
  return {
    systemInstruction: { parts: [{ text: systemPrompt(learnerMode, options) }] },
    contents: [{ role: 'user', parts: [{ text: transcript(message, history, lite) }] }],
    generationConfig: { maxOutputTokens: 4000, responseMimeType: 'application/json', responseJsonSchema: schema },
  };
}

/**
 * Checks the JSON text every AI sends back and turns it into the reply the server sends on.
 * @param {string} text The AI's JSON answer.
 * @param {boolean} learnerMode Whether Student mode is on (sources are dropped otherwise).
 * @returns {{ reply: string, sources: string[], mood: 'composed' | 'thoughtful', recognisedTopic: boolean }} See readReply.
 * @throws {Error} If it isn't JSON or the reply is empty.
 */
function parseReply(text, learnerMode) {
  const parsed = JSON.parse(text);
  if (!parsed.reply || typeof parsed.reply !== 'string') throw new Error('LLM sent an empty reply');
  const sources = learnerMode && Array.isArray(parsed.sources) ? parsed.sources.filter((s) => typeof s === 'string') : [];
  const mood = parsed.mood === 'thoughtful' ? 'thoughtful' : 'composed';
  return { reply: parsed.reply, sources, mood, recognisedTopic: parsed.recognisedTopic !== false };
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
  return parseReply(text.text, learnerMode);
}

/**
 * Reads ChatGPT's response, like readReply does for Claude.
 * @param {object} response The JSON from /v1/responses.
 * @param {boolean} [learnerMode=false] Whether Student mode is on.
 * @returns {{ reply: string, sources: string[], mood: 'composed' | 'thoughtful', recognisedTopic: boolean }} See readReply.
 * @throws {Error} If it stopped early, refused, or sent no text.
 */
function readOpenAiReply(response, learnerMode = false) {
  if (response.status !== 'completed') throw new Error(`LLM stopped early: ${response.incomplete_details?.reason || response.status}`);
  const parts = (response.output || []).filter((item) => item.type === 'message').flatMap((item) => item.content || []);
  if (parts.some((part) => part.type === 'refusal')) throw new Error('LLM refused');
  const text = parts.find((part) => part.type === 'output_text');
  if (!text) throw new Error('LLM sent no text');
  return parseReply(text.text, learnerMode);
}

/**
 * Reads Gemini's response, like readReply does for Claude.
 * @param {object} response The JSON from generateContent.
 * @param {boolean} [learnerMode=false] Whether Student mode is on.
 * @returns {{ reply: string, sources: string[], mood: 'composed' | 'thoughtful', recognisedTopic: boolean }} See readReply.
 * @throws {Error} If it stopped early (blocked, too long) or sent no text.
 */
function readGeminiReply(response, learnerMode = false) {
  const candidate = (response.candidates || [])[0];
  if (!candidate || candidate.finishReason !== 'STOP') throw new Error(`LLM stopped early: ${candidate ? candidate.finishReason : 'no answer'}`);
  // Thinking models may add their thoughts as extra parts; only the answer counts.
  const text = (candidate.content?.parts || []).filter((part) => !part.thought && part.text).map((part) => part.text).join('');
  if (!text) throw new Error('LLM sent no text');
  return parseReply(text, learnerMode);
}

/**
 * POSTs JSON to an AI's REST API.
 * @param {string} url Endpoint.
 * @param {object} headers Auth headers.
 * @param {object} body Request body.
 * @param {number} [timeoutMs=TIMEOUT_MS] How long to wait for the answer.
 * @returns {Promise<object>} The parsed JSON response.
 * @throws {Error} With `status` set when the API answered with an error (401 = bad key, 429 = out of credit or too fast).
 */
async function postJson(url, headers, body, timeoutMs = TIMEOUT_MS) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    // Gemini reports a bad key as 400 API_KEY_INVALID rather than 401; count it as one so the visitor is told.
    const badKey = res.status === 400 && (await res.text()).includes('API_KEY_INVALID');
    throw Object.assign(new Error(`LLM API answered ${res.status}`), { status: badKey ? 401 : res.status });
  }
  return res.json();
}

/**
 * Asks one model of an AI once.
 * @param {keyof PROVIDERS} provider The AI.
 * @param {string} model Which of its models.
 * @param {string} apiKey The key to use.
 * @param {{ message: string, history: object[], learnerMode: boolean, lite: boolean, options: ReplyOptions }} ask What to ask.
 * @param {number} timeoutMs How long to wait.
 * @returns {Promise<{ reply: string, sources: string[], mood: 'composed' | 'thoughtful', recognisedTopic: boolean }>} See readReply.
 * @throws {Error} If the API fails, refuses, or sends back something unusable (`status` set for API errors).
 */
async function askModel(provider, model, apiKey, { message, history, learnerMode, lite, options }, timeoutMs) {
  if (provider === 'chatgpt') {
    const response = await postJson('https://api.openai.com/v1/responses', { Authorization: `Bearer ${apiKey}` }, buildOpenAiRequest(message, history, learnerMode, lite, options, model), timeoutMs);
    return readOpenAiReply(response, learnerMode);
  }
  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const response = await postJson(url, { 'x-goog-api-key': apiKey }, buildGeminiRequest(message, history, learnerMode, lite, options), timeoutMs);
    return readGeminiReply(response, learnerMode);
  }
  // No retry of the same model: the next model in the list is tried instead.
  const client = new Anthropic({ apiKey, timeout: timeoutMs, maxRetries: 0 });
  const response = await client.beta.messages.create(buildRequest(message, history, learnerMode, lite, options, model));
  return readReply(response, learnerMode);
}

/**
 * Gets Alexander's reply from the chosen AI, trying its models in order (PROVIDERS) until one answers, all within TIMEOUT_MS.
 * @param {string} message The visitor's new message.
 * @param {object[]} [history=[]] Earlier messages, oldest first.
 * @param {boolean} [learnerMode=false] Student mode: sourced answers only, with citations.
 * @param {{ provider: keyof PROVIDERS, apiKey: string } | null} [visitorAi=null] The AI and key the visitor chose in Settings;
 *   without it, Claude with the server's own LLM_API_KEY.
 * @param {boolean} [lite=false] Lite mode: the AI's smaller, cheaper models and a shorter history, to use fewer tokens.
 * @param {ReplyOptions} [options={}] What the page asked of this reply (e.g. Plain words).
 * @returns {Promise<{ reply: string, sources: string[], mood: 'composed' | 'thoughtful', recognisedTopic: boolean, model: string, failed: string[] }>}
 *   See readReply, plus which model answered and why each one before it failed (for the debug log).
 * @throws {Error} If there is no key, the key was turned down, or no model answered in time: the first model's error,
 *   since its `status` best explains the problem (e.g. 429 out of credit).
 */
async function getLlmReply(message, history = [], learnerMode = false, visitorAi = null, lite = false, options = {}) {
  const provider = visitorAi ? visitorAi.provider : 'claude';
  const apiKey = visitorAi ? visitorAi.apiKey : process.env.LLM_API_KEY;
  if (!apiKey) throw new Error('No AI key');
  const ask = { message, history, learnerMode, lite, options };
  const deadline = Date.now() + TIMEOUT_MS;
  const errors = [];
  for (const model of modelsFor(provider, lite)) {
    const timeLeft = deadline - Date.now();
    if (timeLeft < MIN_TRY_MS) break;
    try {
      const reply = await askModel(provider, model, apiKey, ask, timeLeft);
      return { ...reply, model, failed: errors.map((err) => `${err.model}: ${err.message}`) };
    } catch (err) {
      // A key the AI turned down is turned down by every model, so stop and tell the visitor.
      if (err.status === 401 || err.status === 403) throw err;
      errors.push(Object.assign(err, { model }));
    }
  }
  const backups = errors.length - 1;
  if (backups) errors[0].message += ` (and ${backups} backup model${backups === 1 ? '' : 's'} failed)`;
  throw errors[0];
}

module.exports = {
  PROVIDERS,
  TIMEOUT_MS,
  systemPrompt,
  getLlmReply,
  buildRequest,
  buildOpenAiRequest,
  buildGeminiRequest,
  readReply,
  readOpenAiReply,
  readGeminiReply,
  labelConversation,
};
