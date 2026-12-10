/**
 * @file Express backend for the Alexander chatbot: puts the app together and listens on port 3002.
 * Each part lives in its own folder:
 * - routes/: which endpoints exist
 * - controllers/: what each endpoint does
 * - services/: where data comes from (the JSON files, the AI, the predicted replies, swearing checks)
 * - middleware/: extra processing around the routes (bad JSON bodies, serving the built page)
 */
const express = require('express');
const cors = require('cors');
const chatRoutes = require('./routes/chatRoutes');
const statusRoutes = require('./routes/statusRoutes');
const dialogueRoutes = require('./routes/dialogueRoutes');
const { readJsonErrors } = require('./middleware/readJsonErrors');
const { clientFiles, clientPages } = require('./middleware/clientApp');

/** The server: the API under /api, then the built React app for everything else. */
const app = express();
/** Port to listen on: 3002 (where Vite's dev proxy looks), unless PORT says otherwise (end-to-end tests, hosts). */
const PORT = Number(process.env.PORT) || 3002;

app.use(cors());
app.use(express.json());
app.use(readJsonErrors);

app.use('/api', statusRoutes);
app.use('/api', dialogueRoutes);
app.use('/api', chatRoutes);

app.use(clientFiles);
app.use(clientPages);

// Only listen when started directly (npm start); the tests import the app and listen on a spare port themselves.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = { app };
