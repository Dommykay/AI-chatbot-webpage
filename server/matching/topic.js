// Remembers what the conversation is about, so a follow-up still works after a message we didn't recognise.
//
//   "Tell me about your horse" → topic: bucephalus
//   "hmm interesting"          → not recognised, topic stays bucephalus (1 miss)
//   "How did you tame him?"    → matched as a follow-up of bucephalus
const { KEEP_TOPIC_FOR } = require('./settings');

/**
 * The topic before anything has been recognised.
 * @type {{ id: string | null, misses: number }}
 */
const NO_TOPIC = { id: null, misses: 0 };

/**
 * The topic after one more question, so follow-ups know what came before.
 * A recognised question becomes the new topic; an unrecognised one keeps the old topic for up to KEEP_TOPIC_FOR misses in a row.
 * @param {{ id: string | null, misses: number }} topic The topic before this question.
 * @param {string | null} matchedId Id this question matched, or null.
 * @returns {{ id: string | null, misses: number }} The topic for the next question.
 */
function nextTopic(topic, matchedId) {
  if (matchedId) return { id: matchedId, misses: 0 };
  const misses = topic.misses + 1;
  return misses > KEEP_TOPIC_FOR ? NO_TOPIC : { id: topic.id, misses };
}

module.exports = { NO_TOPIC, nextTopic };
