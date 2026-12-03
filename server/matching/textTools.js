// Turns a sentence into a clean list of important words.
//
//   "Didn't you REALLY cut the Gordian knots?!"
//      → ["not", "cut", "gordian", "knot"]
//
// Both the user's question AND our predicted examples go through this same
// function, so they can be compared fairly.
const stopWords = require('../data/stopWords.json');
const synonyms = require('../data/synonyms.json');
const abbreviations = require('../data/abbreviations.json');
/** Entries of abbreviations.json that are several words long ("please do", "no thanks"), longest first. */
const PHRASES = Object.keys(abbreviations)
  .filter((key) => key.includes(' '))
  .sort((a, b) => b.length - a.length);

// 1a. Lower case, expand short forms, remove punctuation
/**
 * Normalises a sentence so different ways of typing the same thing compare equal.
 * @param {string} text Raw sentence.
 * @returns {string} Lower-case text with short forms expanded, only letters, digits and single spaces.
 */
function cleanText(text) {
  return text
    .toLowerCase()
    .replace(/’/g, "'")          // curly apostrophe → normal one
    .replace(/can't/g, 'can not')
    .replace(/won't/g, 'will not')
    .replace(/n't/g, ' not')     // didn't → did not
    .replace(/'re/g, ' are')     // you're → you are
    .replace(/'ve/g, ' have')
    .replace(/'ll/g, ' will')
    .replace(/'m/g, ' am')
    .replace(/'s/g, '')          // alexander's → alexander
    .replace(/[^a-z0-9\s]/g, ' ') // anything that isn't a letter, number or space → space
    .replace(/\s+/g, ' ')        // many spaces → one space
    .trim();
}

// 1a+. Spell out text-speak so it matches like the full words: "wyd" → "what are you doing", "idk" → "unsure"
/**
 * Replaces abbreviations with the words they stand for; fillers like "tbh" map to nothing and are dropped.
 * Done before the other steps, so an abbreviation can stand for several words.
 * @param {string} text Text from cleanText.
 * @returns {string} The text with every abbreviation spelled out.
 */
function expandAbbreviations(text) {
  // Whole phrases first ("please do" → "yes"), longest first, so a short phrase can't break up a longer one.
  const withPhrases = PHRASES.reduce(
    (current, phrase) => current.replaceAll(` ${phrase} `, ` ${abbreviations[phrase]} `),
    ` ${text} `
  ).trim();
  return withPhrases
    .split(' ')
    .map((word) => (Object.hasOwn(abbreviations, word) ? abbreviations[word] : word))
    .filter(Boolean)
    .join(' ');
}

// 1b. Cut common word endings so different forms look the same
//     knots → knot, conquering → conquer, visited → visit, prophecies → prophecy
/**
 * Reduces a word to a simpler form so plurals and tenses match their base word.
 * @param {string} word One cleaned word.
 * @returns {string} The word without a common ending; words of 4 letters or fewer are unchanged.
 */
function stem(word) {
  if (word.length <= 4) return word; // short words are left alone

  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';

  if (word.endsWith('ing') && word.length - 3 >= 4) return word.slice(0, -3);
  if (word.endsWith('ed') && word.length - 2 >= 4) return word.slice(0, -2);

  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);

  return word;
}

// 1c. Swap a word for its synonym if we have one (mum → mother)
/**
 * Maps a word to the shared word in synonyms.json so different words for one idea match.
 * @param {string} word One cleaned word.
 * @returns {string} Its synonym, or the word itself if it has none.
 */
function useSynonym(word) {
  return synonyms[word] || word;
}

// The main function: sentence → list of important words (no repeats)
/**
 * Turns a sentence into the words that carry its meaning, so questions and examples can be compared.
 * @param {string} text A user question or a predicted example.
 * @returns {string[]} Cleaned, stemmed, synonym-mapped words with filler words and repeats removed.
 */
function getImportantWords(text) {
  const words = expandAbbreviations(cleanText(text)).split(' ');
  const result = [];

  for (const word of words) {
    if (word === '' || stopWords.includes(word)) continue; // skip "the", "did", "you"...

    // synonym → stem → synonym again (so "killing" → "kill" → "death")
    const finalWord = useSynonym(stem(useSynonym(word)));

    if (!result.includes(finalWord)) {
      result.push(finalWord);
    }
  }

  return result;
}

module.exports = { getImportantWords };
