/**
 * @file The Debug mode log: entries App records while Debug mode is on, and labels for where a reply came from.
 * Nothing here runs while Debug mode is off.
 */

/** The most entries kept; older ones drop off so a long session doesn't slow the page. */
export const LOG_LIMIT = 300;

/**
 * One line in the debug log.
 * @typedef {object} LogEntry
 * @property {number} at When it happened (ms since 1970).
 * @property {'you' | 'reply' | 'server' | 'setting' | 'page' | 'status' | 'error'} kind What sort of event, shown as a tag.
 * @property {string} text What happened.
 */

/**
 * Adds an entry to the end of the log, dropping the oldest past LOG_LIMIT.
 * @param {LogEntry[]} log The log so far.
 * @param {LogEntry['kind']} kind What sort of event.
 * @param {string} text What happened.
 * @returns {LogEntry[]} A new log; the old one is left as it was (it lives in React state).
 */
export function withEntry(log, kind, text) {
  return [...log, { at: Date.now(), kind, text }].slice(-LOG_LIMIT);
}

/**
 * Says where a reply came from, marking the AI apart from the written replies, e.g. "AI · Gemini (Google) · …" or
 * "Written · predicted · bucephalus".
 * @param {import('./chatApi.js').ReplyDebug} debug The reply's debug info.
 * @returns {string}
 */
export function describeOrigin(debug) {
  const kind = { ai: 'AI', error: 'Error' }[debug.origin] || 'Written';
  const where = debug.origin === 'ai' ? [] : [debug.origin];
  return [kind, ...where, debug.detail].filter(Boolean).join(' · ');
}
