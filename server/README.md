# Server

The Express server behind the Alexander the Great chatbot. It answers chat messages at `POST /api/chat`, and serves the built website from `client/dist`.

## Running it

You need Node.js 22.9 or newer. From the project folder:

```
npm --prefix server install
npm --prefix server start
```

It listens on <http://localhost:3002>, or on the port in `PORT`. Build the client first (`npm --prefix client run build`), or the server has no page to serve.

## Settings

`npm --prefix server start` reads `server/.env`. Copy `.env.example` to `.env` and fill it in. `.env` is never committed. On a Mac, Finder can't create a file whose name starts with a dot, so use Terminal instead:

```
cp server/.env.example server/.env
```

| Setting | What it does |
|---|---|
| `USE_PREDICTED_REPLIES` | `true` turns on the written replies. **Without it, only the AI and the fallback line answer**, so Student mode sources, media and the side-by-side accounts don't appear. |
| `GEMINI_API_KEY` | The site's own Gemini key. Visitors can use it through "Use the site's key" in Settings, in Lite mode, one question every 5 seconds each. |
| `LLM_API_KEY` | The site's own Claude (Anthropic) key, used when a visitor gives no key of their own. |
| `DEBUG_KEY` | Unlocks Debug mode in Settings. Ask the team for it; leave it out to hide Debug. |
| `PORT` | The port to listen on (3002 if not set). |

All keys are optional: with none, the written replies still work. Visitors can also enter their own Claude, ChatGPT or Gemini key in Settings. It's sent with each message and never stored or logged on the server.

Running `node server/server.js` directly reads no `.env` file.

## How a message is answered

`POST /api/chat` tries, in order:

1. **`data/dialogue.json`**: scripted dialogue.
2. **Written replies** (`matching/`): pre-written answers to common questions, matched by topic words with allowance for typos and text-speak. Each has playful versions and, where the ancient sources cover it, a Student mode version with citations.
3. **The AI** (`llmReply.js`): Gemini, Claude or ChatGPT, given Alexander's persona (`data/persona.md`) and the chat so far. If a model is busy or fails, the next one in its list is tried, all within 30 seconds.
4. **The fallback line**, if nothing else answers.

Debate mode, Plain words and Moment in his life skip step 2 when an AI is available. Swear words are taken out before matching, and outside Student mode Alexander tells the visitor off for them.

## Endpoints

| Endpoint | What it returns |
|---|---|
| `POST /api/chat` | Alexander's reply to a message and the chat so far. |
| `GET /api/ai` | Which AIs the site has keys for (never the keys) and whether Debug mode is offered. |
| `GET /api/health` | That the server is up, plus more detail when Debug mode is unlocked. |
| `GET /api/dialogue/start` | The opening of the scripted dialogue. |
| `GET /api/sources` | The ancient sources list. |

Every other `GET` returns the website, which handles its own pages.

## Layout

| Path | What's in it |
|---|---|
| `server.js` | Sets up the app. Listens only when run directly, so tests can start it themselves. |
| `routes/` | Which endpoints exist. |
| `controllers/` | What each endpoint does. |
| `services/` | Where data comes from: JSON files, the AI, written replies, swearing, the debug key. |
| `middleware/` | Bad-JSON errors and serving the built website. |
| `matching/` | The written-reply matcher, one step per file (`predictedReply.js` lists them). |
| `llmReply.js` | The AI request, the model lists for each provider, and reading the AI's answer. |
| `profanity.js` | Finds and removes swear words, including disguised spellings. |
| `data/` | Replies, the persona, word lists and the side-by-side accounts. |
| `tests/` | Tests and checking tools. |

## Tests and tools

```
npm --prefix server test
```

This runs `tests/checkData.js`, which checks every written reply, follow-up, source and embed (it must print "All good ✓"), then the unit tests in `tests/*.test.js`. No AI key is needed: the tests use a stand-in for the AI.

From the `server` folder:

- `node tests/tryMatcher.js "your question"` shows each matching step for one question.
- `node tests/tryLlm.js "your question" [--student]` prints the exact AI request; with `LLM_API_KEY` set it also asks Claude.

Run `node tests/checkData.js` after any change to `data/` or `matching/`.
