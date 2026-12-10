/**
 * @file The AI side of the chat: which AI answers, on whose key (the server's, the site's, or the visitor's own from Settings),
 * the site key's rate limit, and what to tell a visitor whose key was turned down. The AI call itself is llmReply.js.
 */

// Loaded safely like the predicted replies. Used when LLM_API_KEY is set, or when the visitor gave a key in Settings.
/**
 * Asks the AI for Alexander's reply (see llmReply.js), or null when llmReply.js failed to load.
 * @type {((message: string, history?: object[], learnerMode?: boolean, visitorAi?: VisitorAi | null, lite?: boolean, options?: object) => Promise<{ reply: string, sources: string[], mood: string, recognisedTopic: boolean }>) | null}
 */
let getLlmReply = null;
/** The AIs a visitor can choose, by id: `{ label, model }` (llmReply.js PROVIDERS). */
let aiProviders = {};
try {
  ({ getLlmReply, PROVIDERS: aiProviders = { claude: { label: 'Claude' } } } = require('../llmReply'));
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
/** Which AIs the site has a key for, so Settings can offer them. */
const BUILT_IN_AIS = Object.keys(SERVER_KEYS).filter((provider) => SERVER_KEYS[provider] && Object.hasOwn(aiProviders, provider));

/** How often one visitor may ask an AI on the site's key, so nobody can run through its quota. */
const SITE_KEY_GAP_MS = 5000;
/** What Alexander says when a visitor asks the site's AI again too soon. */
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

module.exports = {
  getLlmReply,
  aiProviders,
  SERVER_HAS_AI_KEY,
  BUILT_IN_AIS,
  SITE_KEY_WAIT,
  siteKeyTooSoon,
  siteKeyLastUse,
  readVisitorAi,
  visitorKeyProblem,
};
