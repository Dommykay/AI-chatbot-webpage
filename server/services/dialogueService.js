/**
 * @file The scripted dialogue (data/dialogue.json): cleaning a message up for keyword matching, and finding the node it matches.
 */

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

module.exports = { normalizeInput, findDialogueMatch };
