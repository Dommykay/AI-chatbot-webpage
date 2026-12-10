/**
 * @file Serves the built React app (client/dist). Page routing (/ and /chat) happens in the browser with React Router,
 * so any page address gets the same index.html; the server only routes the API.
 */
const express = require('express');
const path = require('path');

/** Where `npm --prefix client run build` puts the app. */
const CLIENT_DIST = path.join(__dirname, '..', '..', 'client', 'dist');

/** The app's JS, CSS and images. */
const clientFiles = express.static(CLIENT_DIST);

/**
 * Sends index.html for any other page address, so a reload on /chat works. Unknown API routes and missing files
 * (anything with an extension) still 404.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function clientPages(req, res, next) {
  if (req.method !== 'GET' || req.path.startsWith('/api') || path.extname(req.path)) return next();
  res.sendFile(path.join(CLIENT_DIST, 'index.html'));
}

module.exports = { clientFiles, clientPages };
