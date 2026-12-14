# Alexander the Great chatbot

A chat website where you talk to Alexander the Great, set inside a Greek temple. Ask him about his life, his battles or what he makes of the modern world, and he answers in his own voice.

Group 28: Dominic Kiewra, Daniel Wood, James Allen and Daniel Asiegbu.

## What it does

- **Chat with Alexander.** Common questions get written replies in his voice; anything else goes to an AI (Gemini, Claude or ChatGPT) if one is available, and a fallback line if not.
- **Student mode** answers only from the ancient sources (Arrian, Plutarch, Diodorus, Curtius…), cites them, labels disputed events, and shows the ancient writers' accounts side by side.
- **Chat options:** Debate mode (he argues back), Plain words (short, simple answers), and Moment in his life (he speaks as he was at a chosen point, like the night before Gaugamela). These need an AI.
- **Museum objects:** start a conversation from a pictured object, or open one directly with a link like `/?object=mosaic`.
- **Media:** some replies play music or video under the message.
- **Accessibility:** dark mode, high contrast, three text sizes, a reading-friendly font, reduced motion, low detail, read replies aloud with word highlighting, and pronunciation notes for hard names. Checked against WCAG 2.2 AA.
- **Works on any screen**, from phones to ultrawide monitors: the temple adds or drops pillars, roof and steps to fit.

## Getting started

You need [Node.js](https://nodejs.org) 22.9 or newer.

From the project folder:

```
npm --prefix client install
npm --prefix server install
npm --prefix client run build
npm --prefix server start
```

Then open <http://localhost:3002>.

Before starting the server, copy `server/.env.example` to `server/.env`. It turns on the written replies (`USE_PREDICTED_REPLIES=true`) and holds the AI keys; see [server/README.md](server/README.md#settings). Without any keys the site still works, with the written replies only.

## Project layout

| Folder | What's in it |
|---|---|
| [`client/`](client/README.md) | The website: React 19 and Vite. |
| [`server/`](server/README.md) | The Express server: the chat API, the written replies, the AI and serving the built site. |
| `Program guidance/` | The project brief, personas, requirements, diagrams and report. |
| `docs/` | Notes on how features were planned and which persona each change served. |
| `.github/workflows/` | Continuous integration: lint, tests, build and end-to-end tests on every push and pull request. |

## Developing

| Task | Command (from the project folder) |
|---|---|
| Live-reloading dev server (run the server too, for the API) | `npm --prefix client run dev` |
| Build the site | `npm --prefix client run build` |
| Start the server | `npm --prefix server start` |
| Lint | `npm --prefix client run lint` |
| Client tests | `npm --prefix client test` |
| Server tests | `npm --prefix server test` |
| End-to-end tests | `npm --prefix client run test:e2e` |

The first time you run the end-to-end tests, install their browser with `npx --prefix client playwright install chromium`.

Both test suites must pass before a pull request is merged. `CLAUDE.md` has the detailed conventions and how the pieces fit together.
