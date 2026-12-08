/**
 * @file Spots swearing in a visitor's message, so Alexander can scold it (playful mode only) and the matchers can ignore it.
 * Words are in data/profanity.json: `roots` also match with common endings (fucking, shitty, dickhead), `exact` only as
 * written. Disguised spellings are caught too: f*ck, sh1t, $hit, fuuuck.
 */
const { roots, exact, rebukes, onlyRebukes } = require('./data/profanity.json');

/** Endings a root may take and still be the same swear word. Kept short so "assassin", "cocky" or "Dickens" never match. */
const ENDINGS = ['', 's', 'es', 'ed', 'er', 'ers', 'ing', 'in', 'y', 'ty', 'py', 'head', 'heads', 'face', 'hole', 'holes', 'off'];

/** Every swear word form, lower case. */
const FORMS = new Set([...roots.flatMap((root) => ENDINGS.map((ending) => root + ending)), ...exact]);

/** Look-alike characters people use to sneak a swear word past a filter, and the letter each stands for. */
const LOOK_ALIKES = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', '@': 'a', $: 's', '!': 'i' };

/** One "word" of a message, including the characters used to disguise swearing. */
const WORD = /[a-z0-9*@$!]+/gi;

/**
 * Whether one word of a message is a swear word, however it is disguised.
 * @param {string} word One word, as written.
 * @returns {boolean} True for swear words.
 */
function isSwearWord(word) {
  const plain = word.toLowerCase().replace(/^!+|!+$/g, '').replace(/[013457@$!]/g, (c) => LOOK_ALIKES[c]);
  // "fuuuck" → "fuck", but keep doubles like "ass" by also trying runs cut to two.
  const tries = [plain, plain.replace(/(.)\1{2,}/g, '$1'), plain.replace(/(.)\1{2,}/g, '$1$1')];
  if (tries.some((tryWord) => FORMS.has(tryWord))) return true;
  // Stars stand for hidden letters: f*ck, s**t, f***. Only after a real first letter, so "**bold**" or "*it*" never counts.
  if (!/^[a-z][a-z*]*$/.test(plain) || !plain.includes('*')) return false;
  const pattern = new RegExp(`^${plain.replace(/\*+/g, '[a-z]*')}$`);
  return [...FORMS].some((form) => pattern.test(form));
}

/**
 * Whether a message contains swearing.
 * @param {string} text The visitor's message.
 * @returns {boolean} True if any word is a swear word.
 */
function isProfane(text) {
  return (text.match(WORD) || []).some(isSwearWord);
}

/**
 * The message with its swear words taken out, so "what the f*** is your horse called" still finds the horse answer.
 * @param {string} text The visitor's message.
 * @returns {string} The rest of the message (empty if it was only swearing).
 */
function withoutProfanity(text) {
  return text.replace(WORD, (word) => (isSwearWord(word) ? '' : word)).replace(/\s+/g, ' ').trim();
}

/**
 * Picks one line at random.
 * @param {string[]} lines The choices.
 * @returns {string} One of them.
 */
const pickOne = (lines) => lines[Math.floor(Math.random() * lines.length)];

/**
 * Alexander's reply with a scolding in front: the topic's own rebuke if it has one, otherwise a general one.
 * @param {string} reply The answer he gives anyway.
 * @param {string | null} [rebuke] The topic's rebuke (predictedResponses.json `rebuke`).
 * @returns {string} The rebuke, then the reply.
 */
function scold(reply, rebuke) {
  return `${rebuke || pickOne(rebukes)} ${reply}`;
}

/**
 * A scolding on its own, for when there is nothing else to answer (the message was only swearing, or not understood).
 * @returns {string} The rebuke.
 */
function onlyRebuke() {
  return pickOne(onlyRebukes);
}

module.exports = { isProfane, withoutProfanity, scold, onlyRebuke };
