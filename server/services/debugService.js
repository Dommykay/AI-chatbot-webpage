/**
 * @file Whether Debug mode is allowed on this server: only where server/.env holds the right DEBUG_KEY.
 */
const crypto = require('crypto');

/**
 * SHA-256 of the debug key, so the code can check DEBUG_KEY in server/.env without the key itself being committed.
 * To change the key, put a new one in .env and its hash here. DEBUG_KEY_HASH in the environment replaces it (for tests).
 */
const DEBUG_KEY_HASH = process.env.DEBUG_KEY_HASH || 'cfaa452619c284f59dc247fbb0ff9679da07b60decd34e216d1839b7e0a0fcd3';

/**
 * Whether a key is the debug key: its SHA-256 must match the stored hash. Compared in constant time.
 * @param {unknown} key The DEBUG_KEY value from server/.env.
 * @param {string} [hash=DEBUG_KEY_HASH] The expected SHA-256, as hex.
 * @returns {boolean}
 */
function isDebugKey(key, hash = DEBUG_KEY_HASH) {
  if (typeof key !== 'string' || !key) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.createHash('sha256').update(key).digest();
  return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
}

/**
 * Whether Debug mode is allowed: only on a server whose server/.env holds the right DEBUG_KEY (the developers' own
 * copies), so a public server never shows debug details.
 */
const DEBUG_ALLOWED = isDebugKey(process.env.DEBUG_KEY);

module.exports = { isDebugKey, DEBUG_ALLOWED };
