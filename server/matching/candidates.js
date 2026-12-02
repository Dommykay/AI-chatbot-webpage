// The TOPIC CHECK: which predicted questions could this be?
//
// A predicted question is a candidate if ONE of these is true:
//   1. the user mentions one of its topic words ("music", "phone", "knot"...)
//      This stops "Did you cut your hair?" matching the Gordian knot just
//      because it contains "cut".
//   2. the user typed exactly one of its examples (ignoring filler words),
//      e.g. "How are you?" — it has no topic word, but it's obviously that question.
//   3. it's a follow-up (like "Would you use one?") and the previous question
//      is the one it follows. Follow-ups ONLY count in that case.
const { predictedList } = require('./predictedList');
const { containsWord } = require('./typoTools');

/**
 * Whether the question mentions one of the entry's topic words, so unrelated questions sharing a common word don't match.
 * @param {string[]} words Important words of the question.
 * @param {object} entry A predicted question from predictedList.
 * @returns {boolean} True if any word is (close to) a topic word.
 */
function mentionsTopic(words, entry) {
  return words.some((word) => containsWord(entry.topicWords, word));
}

// Same words as one of the examples? (same length, every word has a partner)
/**
 * Whether the question is one of the entry's examples, so questions without a topic word can still match.
 * @param {string[]} words Important words of the question.
 * @param {object} entry A predicted question from predictedList.
 * @returns {boolean} True if some example has the same number of words and every question word is in it.
 */
function typedAnExample(words, entry) {
  return entry.examples.some(
    (exampleWords) =>
      exampleWords.length === words.length &&
      words.every((word) => containsWord(exampleWords, word))
  );
}

/**
 * Whether the entry is a follow-up to the question just matched, so follow-ups only count in context.
 * @param {object} entry A predicted question from predictedList.
 * @param {string | null} previousId Id matched for the previous question, or null.
 * @returns {boolean} True if the entry follows previousId.
 */
function isFollowUp(entry, previousId) {
  return previousId !== null && entry.followUpOf.includes(previousId);
}

/**
 * Whether an entry passes the topic check for this question.
 * @param {string[]} words Important words of the question.
 * @param {object} entry A predicted question from predictedList.
 * @param {string | null} previousId Id matched for the previous question, or null.
 * @returns {boolean} True if the entry may be scored.
 */
function isCandidate(words, entry, previousId) {
  // Follow-up questions only make sense straight after the question they follow
  if (entry.followUpOf.length > 0) {
    return isFollowUp(entry, previousId);
  }
  return mentionsTopic(words, entry) || typedAnExample(words, entry);
}

/**
 * Narrows all predicted questions down to the ones this question could be, before scoring.
 * @param {string[]} words Important words of the question.
 * @param {string | null} previousId Id matched for the previous question, or null.
 * @returns {object[]} The entries that pass the topic check.
 */
function findCandidates(words, previousId) {
  return predictedList.filter((entry) => isCandidate(words, entry, previousId));
}

module.exports = { findCandidates, isFollowUp };
