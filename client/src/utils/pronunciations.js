/**
 * @file Hard names and how to say them (pronunciations.json), shown the first time Alexander uses each in a chat,
 * for visitors who find ancient names hard to read (e.g. with dyslexia).
 */
import NAMES from '../data/pronunciations.json';

/**
 * How to say one name, and who or what it was.
 * @typedef {object} Pronunciation
 * @property {string} name The name as written.
 * @property {string} say How to say it, stressed syllable in capitals (e.g. "heh-FESS-tee-on").
 * @property {string} who A few words on who or what it was.
 */

/**
 * The listed names a text mentions, as whole words, in the order they first appear.
 * @param {string} text Bot text.
 * @returns {string[]} The names.
 */
function namesIn(text) {
  return Object.keys(NAMES)
    .map((name) => ({ name, at: text.search(new RegExp(`\\b${name}\\b`)) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)
    .map(({ name }) => name);
}

/**
 * For each message, the hard names Alexander uses there for the first time in the chat, so each is explained only once.
 * @param {import('../services/chatApi.js').Message[]} messages The conversation, oldest first.
 * @returns {Pronunciation[][]} One list per message (empty for the visitor's messages and names already explained).
 */
export function firstMentions(messages) {
  const explained = new Set();
  return messages.map((message) => {
    if (message.from !== 'bot' || !message.text) return [];
    const fresh = namesIn(message.text).filter((name) => !explained.has(name));
    fresh.forEach((name) => explained.add(name));
    return fresh.map((name) => ({ name, ...NAMES[name] }));
  });
}
