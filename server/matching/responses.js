// Looks up the written answer for a matched id in data/predictedResponses.json.
// Returns { id, reply, followUps, mood }, or null if someone forgot to write one.
const responses = require('../data/predictedResponses.json');

/**
 * The written reply for a matched question, with defaults filled in so index.js always gets the same shape.
 * @param {string} id A predicted question id.
 * @returns {{ id: string, reply: string, followUps: string[], mood: string } | null} The reply, or null (with a warning) if none is written.
 */
function getResponse(id) {
  const response = responses[id];

  if (!response) {
    console.warn(`No response written for "${id}" — check data/predictedResponses.json`);
    return null;
  }

  return {
    id,
    reply: response.reply,
    followUps: response.followUps || [],
    mood: response.mood || 'composed',
  };
}

module.exports = { getResponse };
