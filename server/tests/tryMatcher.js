// Try any question and watch each step of the matching.
//
//   node tests/tryMatcher.js "did u cut the gordain knot"
//   node tests/tryMatcher.js "why not" told-mother      ← 2nd part = previous id
const { getImportantWords } = require('../matching/textTools');
const { asShortReply } = require('../matching/shortReplies');
const { findCandidates } = require('../matching/candidates');
const { rankCandidates } = require('../matching/scoring');
const { isMatched } = require('../matching/decision');

const question = process.argv[2];
const previousId = process.argv[3] || null;

if (!question) {
  console.log('Usage: node tests/tryMatcher.js "your question" [previousId]');
  process.exit(1);
}

const words = getImportantWords(asShortReply(question)); // a whole-message short answer ("I see") becomes its meaning first
const candidates = findCandidates(words, previousId);
const ranked = rankCandidates(words, candidates, previousId);

console.log('Question:        ', question);
console.log('1. Important words:', words);
console.log('2. Topic check passed:', candidates.map((c) => c.id));
console.log('3. Scores:');
for (const result of ranked) {
  console.log(`     ${result.score.toFixed(2)}  ${result.id}`);
}
console.log('4. Result:       ', isMatched(ranked) ? `MATCHED "${ranked[0].id}"` : 'NO MATCH → the AI would answer');
