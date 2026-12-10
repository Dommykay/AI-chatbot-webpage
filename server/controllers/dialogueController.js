/**
 * @file The scripted dialogue's opening node and its list of sources.
 */
const { loadJSON } = require('../services/dataService');

/**
 * GET /api/dialogue/start: the opening dialogue node from dialogue.json.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function getDialogueStart(req, res) {
  try {
    const dialogue = loadJSON('dialogue.json');
    res.json(dialogue.start);
  } catch {
    res.status(500).json({ error: 'Failed to load starting dialogue' });
  }
}

/**
 * GET /api/sources: every source from sources.json, keyed by source id.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
function getSources(req, res) {
  try {
    const sources = loadJSON('sources.json');
    res.json(sources);
  } catch {
    res.status(500).json({ error: 'Failed to load sources' });
  }
}

module.exports = { getDialogueStart, getSources };
