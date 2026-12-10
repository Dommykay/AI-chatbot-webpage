/**
 * @file What the page can ask about the server: which AIs it offers, and whether it's up.
 */
const { USE_PREDICTED_REPLIES, getPredictedReply } = require('../services/predictedService');
const { getLlmReply, SERVER_HAS_AI_KEY, BUILT_IN_AIS } = require('../services/aiService');
const { DEBUG_ALLOWED } = require('../services/debugService');

/**
 * GET /api/ai: which AIs the site has its own key for, and whether Debug mode is allowed (`{ builtIn: ['gemini', ...], debug }`),
 * so Settings can offer them. Never the keys.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function getAi(req, res) {
  res.json({ builtIn: BUILT_IN_AIS, serverAi: SERVER_HAS_AI_KEY, debug: DEBUG_ALLOWED });
}

/**
 * GET /api/health: tells you the server is up, and (for the debug panel, when Debug mode is allowed) what it has switched on.
 * Responds `{ status, message }`, plus `{ predictedReplies, serverAi, builtIn, uptimeSeconds }` when allowed. Never the keys.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function getHealth(req, res) {
  const up = { status: 'ok', message: 'Alexander chatbot backend is up and running' };
  if (!DEBUG_ALLOWED) return res.json(up);
  res.json({
    ...up,
    predictedReplies: USE_PREDICTED_REPLIES && Boolean(getPredictedReply),
    serverAi: Boolean(getLlmReply) && SERVER_HAS_AI_KEY,
    builtIn: BUILT_IN_AIS,
    uptimeSeconds: Math.round(process.uptime()),
  });
}

module.exports = { getAi, getHealth };
