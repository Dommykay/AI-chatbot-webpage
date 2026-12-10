/**
 * @file Where the chat's own data comes from: the JSON files in server/data, and the list of moments shared with the page.
 */
const fs = require('fs');
const path = require('path');

/**
 * Reads and parses a JSON file from server/data. Read on every request, so edits show up without a restart.
 * @param {string} filename File name inside server/data, e.g. 'dialogue.json'.
 * @returns {any} The parsed JSON.
 * @throws {Error} If the file is missing or isn't valid JSON.
 */
function loadJSON(filename) {
  const filePath = path.join(__dirname, '..', 'data', filename);
  const rawData = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(rawData);
}

/**
 * What each ancient writer says about a disputed event, by predicted reply id (data/accounts.json), sent with that topic's
 * Student mode reply so the page can show the accounts side by side.
 */
const ACCOUNTS = require('../data/accounts.json');

/** Moments in Alexander's life the visitor can pick (Settings → Chat), shared with the page so the ids match. */
const MOMENTS = require('../../client/src/data/moments.json');

module.exports = { loadJSON, ACCOUNTS, MOMENTS };
