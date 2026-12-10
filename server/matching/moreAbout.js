// "Tell me more" (or "go on", "keep going", "elaborate"...) about whatever was just talked about.
//
//   "Who was Darius?"  → the darius reply
//   "tell me more"     → darius's `more` text (predictedResponses.json)
//   "tell me more"     → already said it, so NOTHING_MORE ("that is all I will say on that"), with topic buttons
//
// A topic with a follow-up story ("Shall I tell you how?") never gets here: the story is matched as a follow-up first.
const { getImportantWords } = require('./textTools');
const { asShortReply } = require('./shortReplies');
const { getResponse } = require('./responses');
const { saidBefore, squash } = require('./variety');

/**
 * Reply when there is nothing more written on the topic (or it was already said). Offers topic buttons, and
 * `preferAi` lets the chat controller hand the question to the AI instead when one is switched on, since it can say more.
 */
const NOTHING_MORE = {
  id: 'nothing-more',
  reply: "I have told you all I will on that for now; a king keeps *some* secrets. Is there anything else you'd like to talk about?",
  followUps: ['What was your greatest battle?', 'Tell me about your horse'],
  mood: 'composed',
  factStatus: 'conversation',
  sources: [],
  offerTopics: true,
  preferAi: true,
};

/** Student mode version: extra detail would need its own sources, so it points to other sourced topics instead. */
const NOTHING_MORE_STUDENT = {
  ...NOTHING_MORE,
  reply: "That is as much as the sources record on that. Is there anything else you'd like to talk about?",
};

/**
 * Whether a message asks to hear more about the current topic, so it can be answered even though it names no topic.
 * @param {string} message One message from the user.
 * @returns {boolean} True for "tell me more", "go on", "keep going", "elaborate" and the like.
 */
function isMoreRequest(message) {
  const words = getImportantWords(asShortReply(message));
  return words.length === 1 && words[0] === 'more';
}

/**
 * The extra detail on a topic the user asked to hear more about, or NOTHING_MORE when none is written or it was already said.
 * @param {string | null} topicId Id of the topic being talked about, or null.
 * @param {object[]} history Earlier messages, so the same extra detail isn't given twice.
 * @param {boolean} studentMode Whether Student mode is on (no unsourced extra detail).
 * @returns {object} A reply in the same shape as getPredictedReply's.
 */
function moreAbout(topicId, history, studentMode) {
  if (studentMode) return NOTHING_MORE_STUDENT;
  const response = topicId ? getResponse(topicId) : null;
  if (!response || !response.more) return NOTHING_MORE;
  if (saidBefore(history).some((text) => text.includes(squash(response.more)))) return NOTHING_MORE; // maybe after a rebuke
  return { ...response, reply: response.more, embed: null }; // the player was already shown with the first answer
}

module.exports = { isMoreRequest, moreAbout, NOTHING_MORE };
