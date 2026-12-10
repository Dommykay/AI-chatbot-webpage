/**
 * @file Swearing checks (see profanity.js), loaded safely: if they break, nothing counts as swearing and the chat carries on.
 */

/** Spots swearing so Alexander can scold it (not in Student mode) and the matchers can ignore it. See profanity.js. */
let profanity = { isProfane: () => false, withoutProfanity: (text) => text, scold: (reply) => reply, onlyRebuke: () => '' };
try {
  profanity = require('../profanity');
} catch (err) {
  console.error('Profanity check not loaded:', err.message);
}

module.exports = profanity;
