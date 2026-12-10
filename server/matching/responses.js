// Looks up the written answer for a matched id in data/predictedResponses.json.
// Returns { id, reply, variants, followUps, mood, student, embed }, or null if someone forgot to write one.
const responses = require('../data/predictedResponses.json');

/**
 * The written reply for a matched question, with defaults filled in so the chat controller always gets the same shape.
 * @param {string} id A predicted question id.
 * @returns {{ id: string, reply: string, variants: string[], followUps: string[], mood: string, student: object | null, embed: object | null } | null} The reply, or null (with a warning) if none is written.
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
    variants: response.variants || [], // other ways to answer; variety.js picks one
    followUps: response.followUps || [],
    mood: response.mood || 'composed',
    student: response.student || null, // sourced version for student mode (see studentMode.js)
    embed: response.embed || null, // audio/video player shown under the reply, never in student mode
    more: response.more || null, // extra detail for "tell me more" (see moreAbout.js)
    rebuke: response.rebuke || null, // said first when the visitor swears (playful mode only; see ../profanity.js)
    offerTopics: response.offerTopics === true, // the page shows random topic buttons inside this reply
  };
}

module.exports = { getResponse };
