/**
 * One message in the conversation.
 * @typedef {object} Message
 * @property {'user' | 'bot'} from Who sent it.
 * @property {string} text What it says. Bot text may use **bold** and *italic*.
 * @property {string[]} [parts] A long bot reply split into short bubbles (joined, they make `text`). Missing for a one-bubble reply.
 * @property {string[]} [sources] Citations for a bot reply (Student mode only).
 * @property {FactStatus} [factStatus] How well the ancient sources back a reply (Student mode only).
 * @property {Accounts} [accounts] Each ancient writer's version of a disputed event (Student mode only).
 * @property {Embed | null} [embed] Audio or video shown under a bot reply (never in Student mode).
 * @property {boolean} [understood] False on a bot reply that didn't understand the question (the server's fallback).
 * @property {string[]} [topics] Topic questions offered as buttons inside a bot reply, after several misses in a row.
 * @property {number} [sentAt] When it was sent (ms since 1970), shown under the bubble. Missing on chats saved before timestamps.
 * @property {string} [object] On a question asked from a museum object: its id (objects.json), shown with the question.
 * @property {string} [origin] Where a bot reply came from (e.g. "predicted · bucephalus"), only recorded in Debug mode.
 */

/**
 * How well the ancient sources back a Student mode reply: recorded, disputed, not in them at all, or small talk.
 * @typedef {'historical_record' | 'uncertain_or_disputed' | 'not_recorded' | 'conversation'} FactStatus
 */

/**
 * What each ancient writer says about a disputed event, shown side by side (server/data/accounts.json).
 * @typedef {object} Accounts
 * @property {string} event The event, e.g. "The Gordian knot".
 * @property {{ source: string, says: string }[]} accounts Each source (with *italic* work titles) and its version.
 */

/**
 * Where a reply came from, sent back only in Debug mode.
 * @typedef {object} ReplyDebug
 * @property {'dialogue' | 'predicted' | 'ai' | 'notice' | 'fallback' | 'error'} origin Which step answered: 'ai' is the AI,
 *   the rest are written replies; 'error' means the server failed or couldn't be reached.
 * @property {string} detail Which node, topic or model, or what went wrong.
 * @property {string[]} steps What the server tried first, in order.
 * @property {number} [serverMs] How long the server took.
 * @property {number} totalMs How long the page waited, including the 1-second minimum.
 * @property {number} [status] The HTTP status.
 */

/**
 * The server's state, for the debug panel's status lights (GET /api/health).
 * @typedef {object} ServerStatus
 * @property {boolean} online Whether the server answered.
 * @property {number} [ms] How long it took to answer.
 * @property {boolean} [predictedReplies] Whether written predicted replies are switched on.
 * @property {boolean} [serverAi] Whether the server has its own AI (Claude) key.
 * @property {string[]} [builtIn] AIs the site has a key for.
 * @property {number} [uptimeSeconds] How long the server has been running.
 */

/**
 * Checks whether the server is up and what it has switched on (GET /api/health), for Debug mode. Never rejects.
 * @returns {Promise<ServerStatus>} `{ online: false }` if it can't be reached.
 */
export async function getServerStatus() {
  const started = performance.now();
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    const data = await res.json();
    return { ...data, online: res.ok && data.status === 'ok', ms: Math.round(performance.now() - started) };
  } catch {
    return { online: false };
  }
}

/**
 * Media shown under a bot reply.
 * @typedef {object} Embed
 * @property {'audio' | 'video' | 'spotify'} kind Which player to show.
 * @property {string} [src] Audio/video file URL (only upload.wikimedia.org is played).
 * @property {string} [id] Spotify track id (22 letters and digits), for kind 'spotify'.
 * @property {string} title What it is, shown under the player.
 * @property {string} [credit] Author and licence, as the licence requires (audio/video).
 * @property {string} [page] Where the file and its licence are described (audio/video).
 */

/**
 * What the server offers (GET /api/ai): which AIs it has its own key for, so Settings can offer "Use the site's key",
 * whether it has its own AI (so AI-only settings like Plain words work without a key), and whether Debug mode is allowed (only on a server with a key in server/.env). Never rejects.
 * @returns {Promise<{ builtIn: string[], serverAi: boolean, debug: boolean }>} AI ids such as `['gemini']` (see aiModels.js),
 *   whether the server has its own AI, and the Debug mode flag; none of them if the server can't say.
 */
export async function getSiteFeatures() {
  const none = { builtIn: [], serverAi: false, debug: false };
  try {
    const res = await fetch('/api/ai');
    if (!res.ok) return none;
    const data = await res.json();
    return { builtIn: Array.isArray(data.builtIn) ? data.builtIn : [], serverAi: data.serverAi === true, debug: data.debug === true };
  } catch {
    return none;
  }
}

/** Phone-sized screens (the same breakpoint as components.css), where the server keeps each bubble shorter. */
const PHONE_QUERY = '(max-width: 699px)';

/**
 * Which kind of screen the visitor has, so the server can size the reply's bubbles to it.
 * @returns {'mobile' | 'desktop'}
 */
export function deviceType() {
  return window.matchMedia(PHONE_QUERY).matches ? 'mobile' : 'desktop';
}

/**
 * How long to wait for a reply before giving up. Just over the server's 30-second limit on the AI (llmReply.js TIMEOUT_MS),
 * so a slow AI still answers, but a server that's down or out of reach doesn't leave the typing dots up for minutes
 * (a phone can wait about 2 minutes for a computer that drops its requests).
 */
export const REPLY_TIMEOUT_MS = 35_000;

/**
 * Get Alexander's reply to the conversation so far from the backend (POST /api/chat).
 * Waits at least 1 second and at most REPLY_TIMEOUT_MS, and never rejects: errors come back as a reply the user can read.
 * @param {Message[]} messages The conversation, with the new question last.
 * @param {boolean} [studentMode=false] Ask for sourced replies only, with citations (sent as `learnerMode`).
 * @param {{ provider: string, apiKey?: string, builtIn?: boolean } | null} [ai=null] The AI chosen in Settings (aiModels.js) with
 *   the visitor's own key, or `builtIn: true` for the site's key for it; null lets the server use its own AI.
 * @param {boolean} [lite=false] Lite mode: ask for the AI's smaller, cheaper model (sent as `aiLite`).
 * @param {boolean} [debug=false] Debug mode: ask the server where the reply came from, and time it.
 * @param {{ debate?: boolean, plain?: boolean, moment?: string }} [play={}] How Alexander should talk: `plain` (Plain words) keeps
 *   his answers short and simple, `debate` (Debate mode) has him challenge
 *   the visitor; `moment` (an id from moments.json, not 'any') has him speak from that point in his life.
 * @returns {Promise<{ text: string, parts?: string[], sources: string[], factStatus?: FactStatus, embed: Embed | null, understood: boolean, offerTopics: boolean, debug?: ReplyDebug }>}
 *   The reply text (and its bubbles, when the server split it), its citations and how well the sources back it (Student mode only), any media, whether the question was understood (false for the
 *   server's fallback or when the AI didn't recognise the topic), whether the reply asks for topic buttons (e.g. after "I see"),
 *   and in Debug mode where it came from.
 */
export async function getReply(messages, studentMode = false, ai = null, lite = false, debug = false, play = {}) {
  const started = performance.now();
  const history = messages.slice(0, -1);
  const question = messages[messages.length - 1];
  const message = question.text;
  // Wait at least this long so a fast reply still feels considered, not instant.
  const minDelay = new Promise((resolve) => setTimeout(resolve, 1000));
  // A timer rather than AbortSignal.timeout, so tests with fake timers can run the clock past it.
  const giveUp = new AbortController();
  const timer = setTimeout(() => giveUp.abort(), REPLY_TIMEOUT_MS);
  try {
    const [res] = await Promise.all([fetch('/api/chat', {
      method: 'POST',
      signal: giveUp.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, history, device: deviceType(), learnerMode: studentMode, ...(ai && { ai }), ...(lite && { aiLite: true }), ...(play.plain && { plain: true }), ...(play.debate && { debate: true }), ...(play.moment && play.moment !== 'any' && { moment: play.moment }), ...(debug && { debug: true }) }),
    }), minDelay]);
    const data = await res.json();
    /** Where the reply came from, plus timing and status (Debug mode only). */
    const withDebug = (reply) => (debug ? { ...reply, debug: { origin: 'error', detail: '', steps: [], ...data.debug, status: res.status, totalMs: Math.round(performance.now() - started) } } : reply);
    if (!res.ok) return withDebug({ text: data.error || 'Something went wrong. Please try again.', sources: [], embed: null, understood: true, offerTopics: false });
    // The server splits long replies into short bubbles. The whole text is kept too, for the history sent back to it.
    const text = data.messages.join(' ');
    const parts = data.messages.length > 1 ? { parts: data.messages } : {};
    const sources = (data.sources || []).map((source) => source.title);
    // Only Student mode replies are checked against the sources, so only they say how well the sources back them.
    const factStatus = studentMode && data.factStatus ? { factStatus: data.factStatus } : {};
    const accounts = studentMode && data.accounts ? { accounts: data.accounts } : {};
    return withDebug({ text, ...parts, sources, ...factStatus, ...accounts, embed: data.embed || null, understood: data.understood !== false, offerTopics: data.offerTopics === true });
  } catch (err) {
    await minDelay;
    const tooSlow = giveUp.signal.aborted;
    const offlineText = tooSlow ? 'The oracle took too long to answer. Please try again in a moment.' : 'The oracle cannot be reached right now. Please try again in a moment.';
    const offline = { text: offlineText, sources: [], embed: null, understood: true, offerTopics: false };
    return debug ? { ...offline, debug: { origin: 'error', detail: tooSlow ? `No answer within ${REPLY_TIMEOUT_MS / 1000} s` : `Server not reached: ${err.message}`, steps: [], totalMs: Math.round(performance.now() - started) } } : offline;
  } finally {
    clearTimeout(timer);
  }
}
