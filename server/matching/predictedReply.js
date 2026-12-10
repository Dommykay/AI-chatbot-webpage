// MAIN FILE for predicted replies.
// It only lists the steps. Every step is a function from another file.
//
// Used in controllers/chatController.js:   const predicted = getPredictedReply(message, history);
const { getUserQuestions } = require('./conversation');
const { NO_TOPIC, nextTopic } = require('./topic');
const { getImportantWords } = require('./textTools');
const { asShortReply } = require('./shortReplies');
const { findCandidates } = require('./candidates');
const { rankCandidates } = require('./scoring');
const { isMatched } = require('./decision');
const { getResponse } = require('./responses');
const { forStudents } = require('./studentMode');
const { pickVariant } = require('./variety');
const { isMoreRequest, moreAbout } = require('./moreAbout');

// Returns { id, reply, followUps, mood, ... } or null (= not one of our questions)
/**
 * The pre-written reply for a common question, so everyday questions get an in-character answer without the fallback.
 * @param {string} message The new message.
 * @param {object[]} [history=[]] Earlier messages, used to recognise follow-ups.
 * @param {boolean} [studentMode=false] Give the sourced version (or a refusal) instead of the playful one.
 * @returns {{ id: string, reply: string, followUps: string[], mood: string, factStatus?: string, sources?: string[] } | null}
 *   The reply, or null if it isn't a predicted question.
 */
function getPredictedReply(message, history = [], studentMode = false) {
  const questions = getUserQuestions(message, history);

  // Match every question in order, so follow-ups like "Would you use one?" know what came before,
  // even with a message or two in between that weren't recognised
  let topic = NO_TOPIC;
  let topicBefore = NO_TOPIC; // what was being talked about before the new message
  let matchedId = null;
  for (const question of questions) {
    topicBefore = topic;
    matchedId = matchQuestion(question, topic.id);
    topic = nextTopic(topic, matchedId);
  }

  // "Tell me more" about a topic with no follow-up story: its extra detail, or a polite "that's all"
  if (!matchedId && isMoreRequest(message)) return moreAbout(topicBefore.id, history, studentMode);
  if (!matchedId) return null;
  const response = getResponse(matchedId);
  if (!response) return null;
  if (studentMode) return forStudents(response);
  return pickVariant(response, history);
}

// Which predicted question is this? Returns its id, or null.
/**
 * Which predicted question a single question is, so it can be looked up or tested on its own.
 * @param {string} question One question from the user.
 * @param {string | null} [previousId=null] Id matched for the question before it, or null.
 * @returns {string | null} The matched id, or null.
 */
function matchQuestion(question, previousId = null) {
  // Biggest match first: a whole message like "please do" is a short answer before it is a set of words
  const words = getImportantWords(asShortReply(question));
  if (words.length === 0) return null;

  const candidates = findCandidates(words, previousId);
  if (candidates.length === 0) return null;

  const ranked = rankCandidates(words, candidates, previousId);
  if (!isMatched(ranked)) return null;

  return ranked[0].id;
}

module.exports = { getPredictedReply, matchQuestion };
