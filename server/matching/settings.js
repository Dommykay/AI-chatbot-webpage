// All the numbers you can tune, in one place.

/**
 * Tuning numbers for predicted-reply matching, kept together so they can be adjusted without touching the logic.
 * @property {number} MIN_SCORE Lowest score (0 to 1) a match may have.
 * @property {number} MIN_GAP How far the best candidate must be ahead of the second best.
 * @property {number} TOPIC_WEIGHT How many times more topic words count than normal words.
 * @property {number} FOLLOW_UP_BONUS Extra score for a follow-up asked straight after its question.
 * @property {number} KEEP_TOPIC_FOR How many unrecognised messages in a row the last topic survives, so follow-ups still work after a miss.
 */
module.exports = {
  MIN_SCORE: 0.5,        // a match must score at least this (0 to 1)
  MIN_GAP: 0.05,         // the best must beat the second best by at least this
  TOPIC_WEIGHT: 2,       // topic words count this many times more than normal words
  FOLLOW_UP_BONUS: 0.1,  // extra score for a follow-up asked in the right place
  KEEP_TOPIC_FOR: 2,     // unrecognised messages in a row before the last topic is forgotten
};
