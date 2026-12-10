/**
 * @file The predicted replies (pre-written answers to everyday questions, see matching/predictedReply.js), loaded safely:
 * if anything in matching/ is broken, the chatbot keeps working without them.
 */

// ---- Predicted replies ----
// OFF unless you start the server with USE_PREDICTED_REPLIES=true
/** Whether POST /api/chat tries a pre-written predicted reply before the fallback. Set by the USE_PREDICTED_REPLIES env var. */
const USE_PREDICTED_REPLIES = process.env.USE_PREDICTED_REPLIES === 'true';

/**
 * Finds the predicted reply for a message (see matching/predictedReply.js), or null if matching/ failed to load,
 * so a broken matcher can't stop the server starting.
 * @type {((message: string, history?: object[], studentMode?: boolean) => { id: string, reply: string, followUps: string[], mood: string, factStatus?: string, sources?: string[] } | null) | null}
 */
let getPredictedReply = null;
try {
  ({ getPredictedReply } = require('../matching/predictedReply'));
} catch (err) {
  console.error('Predicted replies not loaded:', err.message);
}

module.exports = { USE_PREDICTED_REPLIES, getPredictedReply };
