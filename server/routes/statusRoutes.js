/**
 * @file What the page can ask about the server (mounted under /api in server.js).
 */
const express = require('express');
const { getAi, getHealth } = require('../controllers/statusController');

/** GET /api/ai (which AIs the site offers) and GET /api/health (whether it's up). */
const router = express.Router();
router.get('/ai', getAi);
router.get('/health', getHealth);

module.exports = router;
