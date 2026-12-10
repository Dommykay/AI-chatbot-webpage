/**
 * @file Express backend for the Alexander chatbot: the chat API, and serving the built React app.
 * Listens on port 3002.
 */
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// ---- Predicted replies ----
// OFF unless you start the server with USE_PREDICTED_REPLIES=true
/** Whether POST /api/chat tries a pre-written predicted reply before the fallback. Set by the USE_PREDICTED_REPLIES env var. */
const USE_PREDICTED_REPLIES = process.env.USE_PREDICTED_REPLIES === 'true';

// Loaded safely: if anything in matching/ is broken, the chatbot keeps working without it
/**
 * Finds the predicted reply for a message (see matching/predictedReply.js), or null if matching/ failed to load,
 * so a broken matcher can't stop the server starting.
 * @type {((message: string, history?: object[], studentMode?: boolean) => { id: string, reply: string, followUps: string[], mood: string, factStatus?: string, sources?: string[] } | null) | null}
 */
let getPredictedReply = null;
try {
  ({ getPredictedReply } = require('./matching/predictedReply'));
} catch (err) {
  console.error('Predicted replies not loaded:', err.message);
}

// ---- AI replies (Claude, or the visitor's choice of AI with their own key) ----
// Loaded safely like the predicted replies. Used when LLM_API_KEY is set, or when the visitor gave a key in Settings.
/**
 * Asks the AI for Alexander's reply (see llmReply.js), or null when llmReply.js failed to load.
 * @type {((message: string, history?: object[], learnerMode?: boolean, visitorAi?: VisitorAi | null, lite?: boolean) => Promise<{ reply: string, sources: string[], mood: string, recognisedTopic: boolean }>) | null}
 */
let getLlmReply = null;
/** The AIs a visitor can choose, by id: `{ label, model }` (llmReply.js PROVIDERS). */
let aiProviders = {};
try {
  ({ getLlmReply, PROVIDERS: aiProviders = { claude: { label: 'Claude' } } } = require('./llmReply'));
} catch (err) {
  console.error('AI replies not loaded:', err.message);
}
/** Whether the server has its own AI key (read once at startup). */
const SERVER_HAS_AI_KEY = Boolean(process.env.LLM_API_KEY);

/**
 * The site's own key for each AI that has one, from server/.env (see .env.example), read once at startup.
 * Visitors can choose to use these ("Use the site's key" in Settings); the keys themselves never leave the server.
 */
const SERVER_KEYS = { claude: process.env.LLM_API_KEY, gemini: process.env.GEMINI_API_KEY };
/**
 * SHA-256 of the debug key, so the code can check DEBUG_KEY in server/.env without the key itself being committed.
 * To change the key, put a new one in .env and its hash here. DEBUG_KEY_HASH in the environment replaces it (for tests).
 */
const DEBUG_KEY_HASH = process.env.DEBUG_KEY_HASH || 'cfaa452619c284f59dc247fbb0ff9679da07b60decd34e216d1839b7e0a0fcd3';

/**
 * Whether a key is the debug key: its SHA-256 must match the stored hash. Compared in constant time.
 * @param {unknown} key The DEBUG_KEY value from server/.env.
 * @param {string} [hash=DEBUG_KEY_HASH] The expected SHA-256, as hex.
 * @returns {boolean}
 */
function isDebugKey(key, hash = DEBUG_KEY_HASH) {
  if (typeof key !== 'string' || !key) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.createHash('sha256').update(key).digest();
  return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}

/**
 * Whether Debug mode is allowed: only on a server whose server/.env holds the right DEBUG_KEY (the developers' own
 * copies), so a public server never shows debug details.
 */
const DEBUG_ALLOWED = isDebugKey(process.env.DEBUG_KEY);
/** Which AIs the site has a key for, so Settings can offer them. */
const BUILT_IN_AIS = Object.keys(SERVER_KEYS).filter((provider) => SERVER_KEYS[provider] && Object.hasOwn(aiProviders, provider));

/** How often one visitor may ask an AI on the site's key, so nobody can run through its quota. */
const SITE_KEY_GAP_MS = 5000;
/** What Alexander says when a visitor asks the site's AI again too soon. */
/**
 * What each ancient writer says about a disputed event, by predicted reply id (data/accounts.json), sent with that topic's
 * Student mode reply so the page can show the accounts side by side.
 */
const ACCOUNTS = require('./data/accounts.json');

/** Moments in Alexander's life the visitor can pick (Settings → Chat), shared with the page so the ids match. */
const MOMENTS = require('../client/src/moments.json');

/** The "Simpler" button with no AI to rephrase: written replies only come one way. */
const SIMPLER_NEEDS_AI = 'Saying it more simply needs the AI, and none is switched on here. You can add a key in Settings, or ask me a shorter question.';

const SITE_KEY_WAIT = "The site's key answers one question every 5 seconds. Wait a moment, then ask again.";
/** When each visitor (by IP) last asked an AI on the site's key. In memory: resets when the server restarts. */
const siteKeyLastUse = new Map();

/**
 * Whether this visitor asked an AI on the site's key less than SITE_KEY_GAP_MS ago; if not, records this ask.
 * shortcut: per-IP and in memory, so visitors behind one network share the limit and it doesn't span servers; use a shared store if that matters.
 * @param {string} visitor The visitor's IP.
 * @param {number} [now=Date.now()] The time of this ask (ms).
 * @returns {boolean} True if they must wait.
 */
function siteKeyTooSoon(visitor, now = Date.now()) {
  if (now - (siteKeyLastUse.get(visitor) ?? -Infinity) < SITE_KEY_GAP_MS) return true;
  if (siteKeyLastUse.size > 10000) {
    for (const [ip, at] of siteKeyLastUse) if (now - at >= SITE_KEY_GAP_MS) siteKeyLastUse.delete(ip);
  }
  siteKeyLastUse.set(visitor, now);
  return false;
}

/**
 * The AI and API key a visitor chose in Settings.
 * @typedef {object} VisitorAi
 * @property {string} provider Which AI: a key of llmReply.js PROVIDERS ('claude', 'chatgpt', 'gemini').
 * @property {string} apiKey The key to use: the visitor's own, or the site's (builtIn). Passed straight to that AI; never stored or logged.
 * @property {boolean} [builtIn] True when the visitor chose the site's own key for that AI.
 */

/**
 * Checks the `ai` part of a chat request: `{ provider, apiKey }` (the visitor's key) or `{ provider, builtIn: true }`
 * (the site's key for that AI). Anything odd (unknown AI, missing or strange key, no site key for it) counts as no choice,
 * so the server's own AI (if any) answers instead.
 * @param {unknown} ai The request's `ai` field.
 * @returns {VisitorAi | null} The cleaned choice, or null.
 */
function readVisitorAi(ai) {
  if (!ai || typeof ai !== 'object' || !Object.hasOwn(aiProviders, ai.provider)) return null;
  if (ai.builtIn === true) {
    return BUILT_IN_AIS.includes(ai.provider) ? { provider: ai.provider, apiKey: SERVER_KEYS[ai.provider], builtIn: true } : null;
  }
  const apiKey = typeof ai.apiKey === 'string' ? ai.apiKey.trim() : '';
  if (!apiKey || apiKey.length > 500 || /\s/.test(apiKey)) return null;
  return { provider: ai.provider, apiKey };
}

/**
 * What to tell a visitor whose own API key the AI turned down or answered with an error, or null when the AI gave no error
 * status (network trouble, a refusal, an unusable answer), which gets the usual fallback.
 * @param {Error & { status?: number }} err What getLlmReply threw.
 * @param {VisitorAi} visitorAi The visitor's choice.
 * @returns {string | null} A short explanation pointing them to Settings.
 */
function visitorKeyProblem(err, visitorAi) {
  const name = aiProviders[visitorAi.provider].label;
  // The site's key can't be fixed from Settings, only switched off.
  const whose = visitorAi.builtIn ? "the site's" : 'your';
  const whatToDo = visitorAi.builtIn ? "Turn off \"Use the site's key\" in Settings and use your own, or try again later." : null;
  if (err.status === 401 || err.status === 403) return `${name} did not accept ${whose} API key, so I cannot ask it. ${whatToDo || 'Check the key in Settings.'}`;
  if (err.status === 429) return `${name} says ${whose} API key is out of credit or sending too many messages. ${whatToDo || 'Try again later, or check your account.'}`;
  // Any other error the AI sent back (e.g. 404: that model isn't open to this key), so the visitor isn't left guessing.
  if (typeof err.status === 'number') return `${name} sent back an error (${err.status}), so I cannot ask it. ${whatToDo || `Check that your key can use ${name}'s API, or try again later.`}`;
  return null; // no answer from the AI at all, or an unusable one: the usual fallback
}

// ---- Swearing ----
// Loaded safely too: if it breaks, nothing counts as swearing and the chat carries on.
/** Spots swearing so Alexander can scold it (not in Student mode) and the matchers can ignore it. See profanity.js. */
let profanity = { isProfane: () => false, withoutProfanity: (text) => text, scold: (reply) => reply, onlyRebuke: () => '' };
try {
  profanity = require('./profanity');
} catch (err) {
  console.error('Profanity check not loaded:', err.message);
}

const app = express();
const PORT = 3002;
app.use(cors());
app.use(express.json());
/** A body that isn't valid JSON (or is too big) gets a short JSON error instead of Express's HTML page, which shows file paths. */
app.use((err, req, res, next) => {
  if (!err.type) return next(err); // only body-parser's errors carry a type
  res.status(err.status || 400).json({ error: 'The request could not be read.' });
});
/**
 * Reads and parses a JSON file from server/data. Read on every request, so edits show up without a restart.
 * @param {string} filename File name inside server/data, e.g. 'dialogue.json'.
 * @returns {any} The parsed JSON.
 * @throws {Error} If the file is missing or isn't valid JSON.
 */
function loadJSON(filename) {
  const filePath = path.join(__dirname, 'data', filename);
  const rawData = fs.readFileSync(filePath, 'utf-8'); 
  return JSON.parse(rawData);
}
/**
 * GET /api/ai: which AIs the site has its own key for, and whether Debug mode is allowed (`{ builtIn: ['gemini', ...], debug }`),
 * so Settings can offer them. Never the keys.
 */
app.get('/api/ai', (req, res) => {
  res.json({ builtIn: BUILT_IN_AIS, serverAi: SERVER_HAS_AI_KEY, debug: DEBUG_ALLOWED });
});

/**
 * GET /api/health: tells you the server is up, and (for the debug panel, when Debug mode is allowed) what it has switched on.
 * Responds `{ status, message }`, plus `{ predictedReplies, serverAi, builtIn, uptimeSeconds }` when allowed. Never the keys.
 */
app.get('/api/health', (req, res) => {
  const up = { status: 'ok', message: 'Alexander chatbot backend is up and running' };
  if (!DEBUG_ALLOWED) return res.json(up);
  res.json({
    ...up,
    predictedReplies: USE_PREDICTED_REPLIES && Boolean(getPredictedReply),
    serverAi: Boolean(getLlmReply) && SERVER_HAS_AI_KEY,
    builtIn: BUILT_IN_AIS,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

/** GET /api/dialogue/start: the opening dialogue node from dialogue.json. */
app.get('/api/dialogue/start', (req, res) => {
  try {
    const dialogue = loadJSON('dialogue.json');
    res.json(dialogue.start);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load starting dialogue' });
  }
});
/** GET /api/sources: every source from sources.json, keyed by source id. */
app.get('/api/sources', (req, res) => {
  try {
    const sources = loadJSON('sources.json');
    res.json(sources);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load sources' });
  }
});

/**
 * Flattens a message for keyword matching: lowercase, letters and digits only, and common
 * spelling variants merged (ph→f, ae/oe→e, y→i, long repeated letters cut to two).
 * @param {string} text Raw text from the user or a keyword.
 * @returns {string} The cleaned text, single-spaced and trimmed.
 */
function normalizeInput(text) {
  return text
    .toLowerCase()
    .replace(/([a-z])\1{2,}/g, '$1$1') 
    .replace(/\bph/g, 'f') 
    .replace(/ae|oe/g, 'e')              
    .replace(/y/g, 'i')                  
    .replace(/\bpt/g, 't')
    .replace(/[^a-z0-9\s]/g, ' ') 
    .replace(/\s+/g, ' ')
    .trim();
}
/**
 * Splits a reply into chat bubbles at sentence boundaries, packing sentences together while they fit.
 * A single sentence longer than the limit still gets its own bubble.
 * @param {string} text The full reply.
 * @param {'desktop' | 'mobile'} [device='desktop'] Bubbles are at most 130 characters on mobile, 210 on desktop.
 * @returns {string[]} The bubbles, in order.
 */
function buildBubbles(text, device = 'desktop') {
  const maxBubbleLength = device === 'mobile' ? 130 : 210;
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
  const bubbles = [];
  let currentBubble = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    let candidate;

    if (currentBubble) {
      candidate = currentBubble + ' ' + sentence;
    } else {
      candidate = sentence;
    }

    if (candidate.length <= maxBubbleLength) {
      currentBubble = candidate;
    } else {
      if (currentBubble) bubbles.push(currentBubble);
      currentBubble = sentence;
    }
  }

  if (currentBubble) {
    bubbles.push(currentBubble);
  }

  return bubbles;
}
/**
 * Finds the first dialogue node whose keywords appear in the message.
 * Nodes without `keywords` match on their own id; 'start' and 'fallback' are never matched.
 * @param {string} normalizedMessage The user's message, already passed through normalizeInput.
 * @param {Record<string, object>} dialogue Contents of dialogue.json, keyed by node id.
 * @returns {object | null} The matching node, or null if none match.
 */
function findDialogueMatch(normalizedMessage, dialogue) {
  for (const [nodeId, node] of Object.entries(dialogue)) {
    if (nodeId === 'start' || nodeId === 'fallback') continue;
    const keywords = Array.isArray(node.keywords) ? node.keywords : [nodeId];
    const matched = keywords.some((keyword) => {
      const cleanKeyword = normalizeInput(String(keyword));
      return cleanKeyword && normalizedMessage.includes(cleanKeyword);
    });
    if (matched) return node;
  }
  return null;
}
/**
 * POST /api/chat: Alexander's reply to a message.
 * Body: `{ message, history?, device?, learnerMode?, ai?, aiLite?, simpler?, debate?, scenario?, moment? }`; only `message` is required. `ai` is the
 * visitor's own `{ provider, apiKey }` from Settings (see readVisitorAi), `aiLite: true` asks for its smaller model; `simpler: true` (the
 * page's Simpler button) skips the written replies and asks the AI to repeat its last reply in plain words; `debate: true` (Debate
 * mode) sends everything to the AI, told to challenge the visitor, when there is one (otherwise the written replies answer as usual);
 * `moment` (an id from client/src/moments.json) does the same, with the AI speaking from that point in his life; a key that AI turns down gets an explanation (`keyProblem: true`).
 * `debug: true` (the page's Debug mode, only on a server with the right DEBUG_KEY in .env) adds `debug: { origin, detail, steps, serverMs }`: where the reply came from and what was tried first.
 * Responds with `{ messages: string[], timestamp, portraitMood, factStatus, sources, suggestedReplies, ... }`,
 * from the matching dialogue node, a predicted reply or the fallback.
 * In Student mode a disputed predicted topic adds `accounts: { event, accounts: [{ source, says }] }` (data/accounts.json).
 * Text may contain **bold** and *italic*; a predicted reply may add `embed` (`{ kind: 'audio' | 'video', src, title, credit, page }` or `{ kind: 'spotify', id, title }`, never with learnerMode). 400 if the message is empty, 500 if the data can't be read.
 */
app.post('/api/chat', async (req, res) => {
  const started = Date.now();
  // Debug mode: notes on each step, sent back with the reply. Off by default, so normal replies do no extra work.
  const debugOn = DEBUG_ALLOWED && req.body?.debug === true;
  const steps = [];
  /**
   * Notes a step for the debug log (only in Debug mode).
   * @param {string} text What happened.
   */
  const note = (text) => {
    if (debugOn) steps.push(text);
  };
  /**
   * Sends a reply, with where it came from when Debug mode asked.
   * @param {object} body The reply.
   * @param {'dialogue' | 'predicted' | 'ai' | 'notice' | 'fallback'} origin Which step answered: 'ai' is the AI, the rest are written replies.
   * @param {string} [detail] Which node, topic or model.
   */
  const reply = (body, origin, detail = '') =>
    res.json(debugOn ? { ...body, debug: { origin, detail, steps, serverMs: Date.now() - started } } : body);
  try {
    const {
      message,
      history = [],
      device = 'desktop',
      learnerMode: learnerModeSent,
      scenario = null,
      moment = null
    } = req.body;
    const learnerMode = learnerModeSent === true; // only a real true, so "yes" or "false" can't switch Student mode on
    const visitorAi = readVisitorAi(req.body.ai);
    // Settings' Lite mode: a smaller, cheaper model. Always on with the site's key, to keep its cost down.
    const aiLite = req.body.aiLite === true || Boolean(visitorAi?.builtIn);
    const aiOn = Boolean(getLlmReply) && (SERVER_HAS_AI_KEY || Boolean(visitorAi));
    // What the page asked of this reply (llmReply.js ReplyOptions); these need the AI, so the written replies are skipped.
    const simpler = req.body.simpler === true;
    const debate = req.body.debate === true;
    // A moment in his life: only an id from moments.json counts, so the page can't put its own words in the AI's instructions.
    const momentPrompt = MOMENTS.find((entry) => entry.id === moment)?.prompt || '';
    const aiOptions = { simpler, ...(debate && { debate }), ...(momentPrompt && { moment: momentPrompt }) };
    // Debate mode and a moment need the AI (written replies can't argue, and speak as the older Alexander), so they skip the
    // written replies when there is one; without, those answer as usual.
    const onlyAi = simpler || ((debate || Boolean(momentPrompt)) && aiOn);
  if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Please enter a message before sending.' });
    }

    // Swearing is scolded in playful mode, and left out of the matching so the question underneath is still found.
    const swore = profanity.isProfane(message);
    const scolding = swore && !learnerMode;
    const matchMessage = profanity.withoutProfanity(message);
    const matchHistory = Array.isArray(history)
      ? history.map((entry) => (entry && typeof entry.text === 'string' ? { ...entry, text: profanity.withoutProfanity(entry.text) } : entry))
      : [];
    const onlySwearing = !matchMessage; // nothing left to answer, so skip straight to the fallback

    const cleanedMessage = normalizeInput(matchMessage);
    const dialogue = loadJSON('dialogue.json');
    const sources = loadJSON('sources.json');
    const timestamp = new Date().toISOString();

    if (simpler && !aiOn) {
      note('Simpler asked, but no AI is available');
      return reply({
        messages: buildBubbles(SIMPLER_NEEDS_AI, device),
        timestamp,
        portraitMood: 'thoughtful',
        factStatus: 'uncertain_or_disputed',
        sourceTraditions: [],
        pronunciations: [],
        artifact: null,
        sources: [],
        embed: null,
        understood: true,
        suggestedReplies: [],
        context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
      }, 'notice', 'simpler needs the AI');
    }
    if (simpler && aiOn) note('Simpler: straight to the AI');
    else if (onlyAi) note(`${debate ? 'Debate mode' : 'A moment in his life'}: straight to the AI`);

    const matchedNode = onlySwearing || onlyAi ? null : findDialogueMatch(cleanedMessage, dialogue);
    note(swore ? `Swearing found${learnerMode ? ' (ignored in Student mode)' : ', so Alexander scolds'}` : 'No swearing');
    if (!onlyAi) note(matchedNode ? 'dialogue.json: matched' : 'dialogue.json: no match');

    if (matchedNode) {
      const baseText = Array.isArray(matchedNode.messages)
        ? matchedNode.messages.join(' ')
        : matchedNode.text || '';

      const followUp = matchedNode.followUpQuestion || 'Would you like to hear more?';
      const answerText = `${baseText} ${followUp}`.trim();
      const combinedText = scolding ? profanity.scold(answerText) : answerText;

      const nodeSources = Array.isArray(matchedNode.sourceIds)
        ? matchedNode.sourceIds.map((id) => sources[id]).filter(Boolean)
        : [];

      return reply({
        messages: buildBubbles(combinedText, device),
        timestamp,
        portraitMood: matchedNode.portraitMood || 'composed',
        factStatus: matchedNode.factStatus || 'historical_record',
        sourceTraditions: matchedNode.sourceTraditions || [],
        pronunciations: matchedNode.pronunciations || [],
        artifact: matchedNode.artifact || null,
        sources: learnerMode ? nodeSources : [],
        suggestedReplies: matchedNode.suggestedReplies || [],
        context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
      }, 'dialogue', Object.keys(dialogue).find((id) => dialogue[id] === matchedNode));
    }
    // ---- Predicted replies: only used when dialogue.json had no match ----
    let predicted = null;
    if (USE_PREDICTED_REPLIES && getPredictedReply && !onlySwearing && !onlyAi) {
      try {
        predicted = getPredictedReply(matchMessage, matchHistory, learnerMode); // learnerMode = the Student mode switch
      } catch (err) {
        console.error('Predicted replies failed:', err.message); // carry on to the fallback
        note(`Predicted replies failed: ${err.message}`);
      }
    }
    if (onlyAi) note('Written replies skipped');
    else if (!USE_PREDICTED_REPLIES) note('Predicted replies: switched off');
    else note(predicted ? `Predicted replies: matched "${predicted.id}"` : 'Predicted replies: no match');
    // A stand-in like "that's all I'll say on that" gives way to the AI when it's on, since the AI can say more.
    if (predicted && predicted.preferAi && aiOn) {
      note('Predicted reply gives way to the AI');
      predicted = null;
    }

    if (predicted) {
      return reply({
        messages: buildBubbles(scolding ? profanity.scold(predicted.reply, predicted.rebuke) : predicted.reply, device),
        timestamp,
        portraitMood: predicted.mood,
        factStatus: predicted.factStatus || 'uncertain_or_disputed',
        sourceTraditions: [],
        pronunciations: [],
        artifact: null,
        sources: (predicted.sources || []).map((title) => ({ title })), // same { title } shape as sources.json
        embed: learnerMode ? null : predicted.embed || null, // media is for fun, so Student mode never gets it
        offerTopics: Boolean(predicted.offerTopics), // e.g. after "I see": the page adds random topic buttons
        // Student mode, on a disputed topic: each ancient writer's version, for the side-by-side panel.
        ...(learnerMode && ACCOUNTS[predicted.id] && { accounts: ACCOUNTS[predicted.id] }),
        suggestedReplies: predicted.followUps,
        context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
      }, 'predicted', predicted.id);
    }

    // Nothing matched: ask the AI. In Student mode it cites sources and declines anything they don't record.
    // It gets the message as written, swearing included, and scolds it itself (llmReply.js PLAY_RULES).
    // Any failure (no network, refusal, bad output) falls through to the fallback below.
    // Which AI answers and on whose key, for the debug log: the visitor's choice, or the server's own Claude.
    const aiProvider = visitorAi ? visitorAi.provider : 'claude';
    const aiModel = aiProviders[aiProvider]?.[aiLite ? 'liteModel' : 'model'] || aiProvider;
    const aiKeySource = visitorAi ? (visitorAi.builtIn ? "site's key" : 'own key') : "server's key";
    const aiDetail = `${aiProviders[aiProvider]?.label || aiProvider} · ${aiModel} · ${aiKeySource}${aiLite ? ' · lite' : ''}`;
    if (!aiOn) note('AI: not available (no key)');
    if (aiOn) {
      // A notice in place of the AI's answer: asking the site's AI too soon, or a key the AI turned down.
      let notice = null;
      let isKeyProblem = false;
      if (visitorAi?.builtIn && siteKeyTooSoon(req.ip)) notice = SITE_KEY_WAIT;
      else try {
        const aiStarted = Date.now();
        const ai = await getLlmReply(message, history, learnerMode, visitorAi, aiLite, aiOptions);
        note(`AI answered in ${Date.now() - aiStarted} ms${ai.recognisedTopic ? '' : " (didn't recognise the topic)"}`);
        return reply({
          messages: buildBubbles(ai.reply, device),
          timestamp,
          portraitMood: ai.mood,
          factStatus: ai.sources.length ? 'historical_record' : 'uncertain_or_disputed',
          sourceTraditions: [],
          pronunciations: [],
          artifact: null,
          sources: ai.sources.map((title) => ({ title })),
          embed: null,
          understood: ai.recognisedTopic, // false counts towards the topic buttons, like the fallback
          suggestedReplies: [],
          context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
        }, 'ai', aiDetail);
      } catch (err) {
        console.error('AI reply failed:', err.message); // the message never contains the key
        note(`AI failed: ${err.message}`);
        // The visitor's own key was turned down: say so, rather than the usual "I don't know" fallback.
        notice = visitorAi && visitorKeyProblem(err, visitorAi);
        isKeyProblem = Boolean(notice);
      }
      if (notice) {
        if (!isKeyProblem) note("Site's key asked again within 5 seconds");
        return reply({
          messages: buildBubbles(notice, device),
          timestamp,
          portraitMood: 'thoughtful',
          factStatus: 'uncertain_or_disputed',
          sourceTraditions: [],
          pronunciations: [],
          artifact: null,
          sources: [],
          embed: null,
          understood: true, // not the visitor's question at fault, so no topic buttons
          ...(isKeyProblem && { keyProblem: true }),
          suggestedReplies: [],
          context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
        }, 'notice', isKeyProblem ? `key problem · ${aiDetail}` : "site's key rate limit");
      }
    }
    const fallbackNode = dialogue.fallback || {};
    const fallbackText = Array.isArray(fallbackNode.messages)
      ? fallbackNode.messages.join(' ')
      : fallbackNode.text ||
        "My scribes kept orders and marches, not every rumor—and I won't guess where the ink runs dry.";
    const fallbackBody = scolding ? profanity.onlyRebuke() : fallbackText;
    return reply({
      messages: buildBubbles(fallbackBody, device),
      timestamp,
      portraitMood: fallbackNode.portraitMood || 'thoughtful',
      factStatus: fallbackNode.factStatus || 'uncertain_or_disputed',
      sourceTraditions: fallbackNode.sourceTraditions || [],
      pronunciations: fallbackNode.pronunciations || [],
      artifact: null,
      sources: [],
      understood: false, // the client offers topic buttons after several of these in a row
      suggestedReplies: fallbackNode.suggestedReplies || [
        'Ask about Gaugamela',
        'Compare Arrian and Plutarch',
        'View a historical object'
      ],
      context: { scenario, moment, historyLength: Array.isArray(history) ? history.length : 0 }
    }, 'fallback', scolding ? 'rebuke only' : '');
  } catch (err) {
    console.error('Chat request failed:', err.message);
    return res.status(500).json({ error: 'Unable to process chat request right now.', ...(debugOn && { debug: { origin: 'error', detail: err.message, steps, serverMs: Date.now() - started } }) });
  }
});

// The built React app. Page routing (/ and /chat) happens in the browser with React Router,
// so Express sends the same index.html for any page address; it only routes the API.
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist)); // the app's JS, CSS and images
app.use((req, res, next) => {
  // Unknown API routes and missing files (anything with an extension) still 404.
  if (req.method !== 'GET' || req.path.startsWith('/api') || path.extname(req.path)) return next();
  res.sendFile(path.join(clientDist, 'index.html'));
});

// Only listen when started directly (npm start); the tests import the app and listen on a spare port themselves.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = { app, normalizeInput, buildBubbles, findDialogueMatch, siteKeyTooSoon, siteKeyLastUse, isDebugKey };
