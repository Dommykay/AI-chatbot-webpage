// The DECISION: is the best candidate good enough to use?
//
// Yes only if:
//   - its score is at least MIN_SCORE, and
//   - it clearly beats the second best (otherwise we can't be sure which one
//     the user meant, so the AI should answer instead of us guessing wrong).
const { MIN_SCORE, MIN_GAP } = require('./settings');

// ranked = [{ id, score }, ...] best first (from scoring.js)
/**
 * Whether the best candidate is safe to answer with, so unclear questions get no predicted reply rather than a wrong one.
 * @param {{ id: string, score: number }[]} ranked Candidates with scores, best first.
 * @returns {boolean} True if the best scores at least MIN_SCORE and leads the second by at least MIN_GAP.
 */
function isMatched(ranked) {
  const best = ranked[0];
  const second = ranked[1];

  if (!best || best.score < MIN_SCORE) return false;
  if (second && best.score - second.score < MIN_GAP) return false;

  return true;
}

module.exports = { isMatched };
