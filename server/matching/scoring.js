// The SIMILARITY SCORE: how close is the question to each candidate? (0 to 1)
//
// For each candidate we compare the question with every example phrasing and
// keep the best. The score is "how many words on both sides found a partner".
// Topic words count double, because they carry the meaning.
//   question: [cut, gordian, knot]   example: [cut, gordian, knot]  → 1
//   question: [gordian, knot, why]   example: [cut, gordian, knot]  → 0.8
const { containsWord } = require('./typoTools');
const { isFollowUp } = require('./candidates');
const { TOPIC_WEIGHT, FOLLOW_UP_BONUS } = require('./settings');

/**
 * How much a word counts in the score, so topic words weigh more than ordinary ones.
 * @param {string} word The word being counted.
 * @param {string[]} topicWords The entry's topic words.
 * @returns {number} TOPIC_WEIGHT for a topic word, otherwise 1.
 */
function weightOf(word, topicWords) {
  return containsWord(topicWords, word) ? TOPIC_WEIGHT : 1;
}

/**
 * How closely a question matches one example phrasing, counting words that have a partner on both sides.
 * @param {string[]} questionWords Important words of the question.
 * @param {string[]} exampleWords Important words of the example.
 * @param {string[]} topicWords The entry's topic words.
 * @returns {number} Weighted share of matched words, 0 to 1.
 */
function similarity(questionWords, exampleWords, topicWords) {
  let matched = 0;
  let total = 0;

  // Every word in the example: did the question have it?
  for (const word of exampleWords) {
    total += weightOf(word, topicWords);
    if (containsWord(questionWords, word)) matched += weightOf(word, topicWords);
  }

  // Every word in the question: did the example have it?
  for (const word of questionWords) {
    total += weightOf(word, topicWords);
    if (containsWord(exampleWords, word)) matched += weightOf(word, topicWords);
  }

  return total === 0 ? 0 : matched / total;
}

/**
 * A candidate's score: its best example, plus a bonus for a follow-up asked in the right place.
 * @param {string[]} words Important words of the question.
 * @param {object} entry A candidate from predictedList.
 * @param {string | null} previousId Id matched for the previous question, or null.
 * @returns {number} Score from 0 to 1.
 */
function scoreCandidate(words, entry, previousId) {
  let best = 0;
  for (const exampleWords of entry.examples) {
    best = Math.max(best, similarity(words, exampleWords, entry.topicWords));
  }

  if (isFollowUp(entry, previousId)) best += FOLLOW_UP_BONUS;

  return Math.min(best, 1); // never above 1
}

// Returns [{ id, score }, ...] with the best first
/**
 * Scores and sorts the candidates so the decision step can compare the best two.
 * @param {string[]} words Important words of the question.
 * @param {object[]} candidates Entries that passed the topic check.
 * @param {string | null} previousId Id matched for the previous question, or null.
 * @returns {{ id: string, score: number }[]} Scores rounded to 2 decimals, best first.
 */
function rankCandidates(words, candidates, previousId) {
  const ranked = candidates.map((entry) => ({
    id: entry.id,
    score: Number(scoreCandidate(words, entry, previousId).toFixed(2)),
  }));

  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

module.exports = { rankCandidates };
