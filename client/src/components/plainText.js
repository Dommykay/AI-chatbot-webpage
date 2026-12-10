/**
 * Bot text without its `**bold**` / `*italic*` marks, for copying or reading aloud, where the asterisks would only get in the way.
 * @param {string} text Text that may use ** and *.
 * @returns {string} The same text with the marks removed.
 */
export function plainText(text) {
  return text.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
}
