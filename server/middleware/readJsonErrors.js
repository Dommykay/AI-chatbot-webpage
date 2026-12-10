/**
 * @file Runs after express.json(): a body that isn't valid JSON (or is too big) gets a short JSON error instead of
 * Express's HTML error page, which shows file paths.
 */

/**
 * Answers body-parser's errors with `{ error }`; any other error passes on.
 * @param {Error & { type?: string, status?: number }} err What went wrong.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function readJsonErrors(err, req, res, next) {
  if (!err.type) return next(err); // only body-parser's errors carry a type
  res.status(err.status || 400).json({ error: 'The request could not be read.' });
}

module.exports = { readJsonErrors };
