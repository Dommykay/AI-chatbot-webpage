// Short answers like "tell me", "please do" or "nah I'm good" (data/shortReplies.json).
//
// They only count when they are the WHOLE message: the biggest possible match, so they are checked first.
// Inside a longer message they mean nothing special, so "tell me about your horse" is matched as a normal question.
const shortReplies = require('../data/shortReplies.json');
const { normaliseText } = require('./textTools');

/**
 * The short answers, normalised the same way as messages, so "I'm good" in the file matches "im good" typed.
 * @type {Map<string, string>}
 */
const SHORT_REPLIES = new Map(
  Object.entries(shortReplies).map(([phrase, meaning]) => [normaliseText(phrase), meaning])
);

/**
 * What a message means if the whole of it is a short answer, so "please do" can count as "yes" even though every word is filler.
 * @param {string} question One message from the user.
 * @returns {string} The meaning ("yes", "no"), or the message unchanged if it isn't a short answer.
 */
function asShortReply(question) {
  return SHORT_REPLIES.get(normaliseText(question)) || question;
}

module.exports = { asShortReply };
