// VARIETY: picks one of a reply's versions at random, so the same question doesn't always get the same answer.
//
// A response in predictedResponses.json has `reply` plus optional `variants` (more ways to answer).
// Versions Alexander already said in this chat are skipped until every version has been used.

/**
 * Text squashed to compare replies with what the chat shows (the client joins bubbles with single spaces).
 * @param {string} text A reply.
 * @returns {string}
 */
function squash(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

/**
 * What Alexander has already said in this chat, so a repeated question gets a fresh answer.
 * @param {object[]} history Earlier messages from the request (`{ from: 'bot' }` from our frontend, or `{ role: 'assistant' }`).
 * @returns {string[]} His earlier replies, squashed.
 */
function saidBefore(history) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((item) => item && (item.from === 'bot' || item.role === 'assistant'))
    .map((item) => squash(item.text || item.content || ''));
}

/**
 * The reply with one of its versions chosen at random, preferring ones not yet said in this chat.
 * @param {{ reply: string, variants?: string[] }} response From getResponse.
 * @param {object[]} history Earlier messages from the request.
 * @param {() => number} [random=Math.random] Swappable so tests can pin the choice.
 * @returns {object} The same response with `reply` set to the chosen version.
 */
function pickVariant(response, history, random = Math.random) {
  const versions = [response.reply, ...(response.variants || [])];
  const said = saidBefore(history);
  // Inside, not equal: a reply may have been said with something in front of it (a rebuke for swearing).
  const fresh = versions.filter((version) => !said.some((text) => text.includes(squash(version))));
  const pool = fresh.length > 0 ? fresh : versions;
  const reply = pool[Math.floor(random() * pool.length)];
  return { ...response, reply };
}

module.exports = { pickVariant, saidBefore, squash };
