/**
 * @file The chat endpoint (mounted under /api in server.js).
 */
const express = require('express');
const { postChat } = require('../controllers/chatController');

/** POST /api/chat: Alexander's reply to a message. */
const router = express.Router();
router.post('/chat', postChat);

module.exports = router;
