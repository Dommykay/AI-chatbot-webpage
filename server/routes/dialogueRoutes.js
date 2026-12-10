/**
 * @file The scripted dialogue's endpoints (mounted under /api in server.js).
 */
const express = require('express');
const { getDialogueStart, getSources } = require('../controllers/dialogueController');

/** GET /api/dialogue/start (the opening node) and GET /api/sources (the dialogue's sources). */
const router = express.Router();
router.get('/dialogue/start', getDialogueStart);
router.get('/sources', getSources);

module.exports = router;
