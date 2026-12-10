/**
 * @file Random topic questions (topics.json) for the Welcome page, and for the chat after Alexander fails to understand
 * several messages in a row. Every topic is answered by the server, in Student mode too (server/tests/checkData.js checks).
 */
import TOPICS from '../data/topics.json';

/** How many unrecognised messages in a row before Alexander offers topics (and again after each further run of this many). */
export const MISSES_BEFORE_TOPICS = 3;

/** How many topics are offered at once. */
export const TOPIC_COUNT = 3;

/**
 * Some topic questions in random order, so each visit and each offer feels different.
 * @param {number} [count=TOPIC_COUNT] How many to pick.
 * @returns {string[]} Distinct questions from topics.json.
 */
export function pickTopics(count = TOPIC_COUNT) {
  const shuffled = [...TOPICS];
  // Fisher–Yates shuffle: every order equally likely.
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}

/**
 * How many of Alexander's latest replies in a row were "I didn't understand", so the chat knows when to offer topics.
 * @param {import('../services/chatApi.js').Message[]} messages The conversation, oldest first.
 * @returns {number} Unrecognised replies since the last understood one.
 */
export function missStreak(messages) {
  let misses = 0;
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (message.from !== 'bot') continue;
    if (message.understood !== false) break;
    misses++;
  }
  return misses;
}
