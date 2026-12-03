// Loads data/predictedQuestions.json and turns every example into word lists.
// This runs ONCE when the server starts, not every time a user asks something.
const predictedQuestions = require('../data/predictedQuestions.json');
const { getImportantWords } = require('./textTools');
const { asShortReply } = require('./shortReplies');

/**
 * Every predicted question with its topic words and examples already turned into important words,
 * worked out once at start-up so each request only compares word lists.
 * @type {{ id: string, topicWords: string[], followUpOf: string[], examples: string[][] }[]}
 */
const predictedList = predictedQuestions.map((entry) => ({
  id: entry.id,
  topicWords: entry.topicWords.flatMap((word) => getImportantWords(word)),
  followUpOf: entry.followUpOf || [],
  // Same steps as a typed message, so an example like "I see" becomes its short-answer meaning too
  examples: entry.examples.map((example) => getImportantWords(asShortReply(example))),
}));

module.exports = { predictedList };
