// Gets the user's questions in order, oldest first, ending with the new message.
//
//   message = "Would you use one?"
//   history = [{ role: 'user', text: 'What do you think of phones?' }, { role: 'assistant', text: '...' }]
//   → ['What do you think of phones?', 'Would you use one?']
//
// CHECK: if your frontend sends history in a different shape, change
// isUserMessage() and getText() below to match it.

/**
 * Whether a history item was written by the user, so only their questions are replayed.
 * @param {object} item One item from the request's history.
 * @returns {boolean} True if its role, sender or from is 'user' (our frontend sends `from`).
 */
function isUserMessage(item) {
  return item && (item.role === 'user' || item.sender === 'user' || item.from === 'user');
}

/**
 * The text of a history item, whichever field name it uses.
 * @param {object} item One item from the request's history.
 * @returns {string} Its text, content or message, or '' if none.
 */
function getText(item) {
  return item.text || item.content || item.message || '';
}

/**
 * The user's questions in order, so follow-ups can be matched against what came before.
 * @param {string} message The new message.
 * @param {object[]} history Earlier messages from the request.
 * @returns {string[]} The user's earlier questions, oldest first, ending with the new message.
 */
function getUserQuestions(message, history) {
  const previousQuestions = Array.isArray(history)
    ? history.filter(isUserMessage).map(getText)
    : [];

  return [...previousQuestions, message];
}

module.exports = { getUserQuestions };
