// Loads data/predictedQuestions.json and turns every example into word lists.
// This runs ONCE when the server starts, not every time a user asks something.
const predictedQuestions = require('../data/predictedQuestions.json');
const { getImportantWords } = require('./textTools');

/**
 * Every predicted question with its topic words and examples already turned into important words,
 * worked out once at start-up so each request only compares word lists.
 * @type {{ id: string, topicWords: string[], followUpOf: string[], examples: string[][] }[]}
 */
const predictedList = predictedQuestions.map((entry) => ({
  id: entry.id,
  topicWords: entry.topicWords.flatMap((word) => getImportantWords(word)),
  followUpOf: entry.followUpOf || [],
  examples: entry.examples.map((example) => getImportantWords(example)),
}));

module.exports = { predictedList };
