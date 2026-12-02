// Decides if two words are "the same", allowing small typos.
//
//   isCloseMatch("gordian", "gordain")       → true  (two letters swapped)
//   isCloseMatch("hephaestion", "hephestion") → true  (one letter missing)
//   isCloseMatch("cut", "cat")               → false (short words must be exact)

// How many typos we allow, depending on how long the word is
/**
 * How many typos a word may have and still match, so longer words are more forgiving.
 * @param {string} word The word being compared.
 * @returns {number} 2 for 8+ letters, 1 for 5–7, 0 for shorter words.
 */
function allowedTypos(word) {
  if (word.length >= 8) return 2;
  if (word.length >= 5) return 1;
  return 0; // short words must be spelled exactly
}

// Counts how many single changes turn word A into word B.
// A change = add a letter, remove a letter, change a letter,
// or swap two letters that are next to each other.
//   typoDistance("knot", "knto") → 1 (swap)
//   typoDistance("babylon", "babilon") → 1 (change)
//
// It fills a table where table[i][j] = changes needed to turn the first i
// letters of A into the first j letters of B. The answer is the bottom-right cell.
/**
 * Counts the typos between two words, to judge whether one is a misspelling of the other.
 * @param {string} a First word.
 * @param {string} b Second word.
 * @returns {number} The fewest single-letter adds, removes, changes or neighbour swaps that turn a into b.
 */
function typoDistance(a, b) {
  const table = [];

  for (let i = 0; i <= a.length; i++) {
    table.push([]);
    for (let j = 0; j <= b.length; j++) {
      if (i === 0) {
        table[i][j] = j; // turning "" into j letters = j additions
      } else if (j === 0) {
        table[i][j] = i; // turning i letters into "" = i removals
      } else {
        const sameLetter = a[i - 1] === b[j - 1];
        table[i][j] = Math.min(
          table[i - 1][j] + 1,                        // remove a letter
          table[i][j - 1] + 1,                        // add a letter
          table[i - 1][j - 1] + (sameLetter ? 0 : 1)  // keep or change a letter
        );
        // swap two neighbouring letters ("ia" ↔ "ai")
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          table[i][j] = Math.min(table[i][j], table[i - 2][j - 2] + 1);
        }
      }
    }
  }

  return table[a.length][b.length];
}

/**
 * Whether two words count as the same word, allowing small typos so misspelt questions still match.
 * @param {string} a First word.
 * @param {string} b Second word.
 * @returns {boolean} True if they are equal or within the typos allowed for the shorter one.
 */
function isCloseMatch(a, b) {
  if (a === b) return true;

  const allowed = Math.min(allowedTypos(a), allowedTypos(b));
  if (allowed === 0) return false;

  // Quick check: if the lengths are too different, don't bother counting
  if (Math.abs(a.length - b.length) > allowed) return false;

  return typoDistance(a, b) <= allowed;
}

// Is `word` (or something very close to it) in `list`?
/**
 * Whether a word, or a close misspelling of it, is in a list.
 * @param {string[]} list Words to search.
 * @param {string} word Word to look for.
 * @returns {boolean} True if any list word is a close match.
 */
function containsWord(list, word) {
  return list.some((other) => isCloseMatch(other, word));
}

module.exports = { isCloseMatch, containsWord };
