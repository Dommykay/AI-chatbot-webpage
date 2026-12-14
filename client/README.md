# Client

The website for the Alexander the Great chatbot: React 19, React Router and Vite. It was built from a Figma design, then rewritten by hand.

## Running it

From the project folder:

```
npm --prefix client install
npm --prefix client run build
npm --prefix server start
```

The server serves the built site at <http://localhost:3002>.

While working on the site, use the live-reloading dev server instead, with the server running alongside it for the chat API:

```
npm --prefix client run dev
```

Vite passes `/api` requests on to the server on port 3002.

## Pages

- **Welcome** (`/`): the message box, three suggested questions, "Who was Alexander?" and "Start from a museum object". `/?object=<id>` opens it on one museum object.
- **Chat** (`/chat`): the conversation. Long replies are split into several bubbles. Replies can carry sources, music or video, topic buttons and pronunciation notes, and have buttons to read them aloud or copy them.
- **Settings**: a full-page panel opened with the gear on either page, in five groups: Appearance, Accessibility, Chat, AI and Debug (Debug only shows on a server that has the debug key).

The chat and the settings are kept for the browser tab, so a reload doesn't lose them.

## Layout

| Path | What's in it |
|---|---|
| `src/App.jsx` | Holds all the state and routes `/` and `/chat`. |
| `src/pages/` | Welcome, Chat and Settings. |
| `src/components/` | The pieces the pages are built from, such as `ChatMessage`, `MessageInput`, `TempleLayout`, `Switch` and `Dropdown`. |
| `src/services/chatApi.js` | The only code that talks to the server. It never throws: errors become a reply. |
| `src/services/debugLog.js` | The Debug mode log. |
| `src/utils/` | Small helpers: speech, motion, topics, pronunciations, AI models, museum objects. |
| `src/data/` | Topics, museum objects, moments in his life and pronunciations. The server reads some of these too. |
| `src/styles/` | `theme.css` (every colour, for light, dark and high contrast), `components.css` (one section per component), `index.css`, `pillar.css`. |
| `src/assets/` | Images and icons, each in its own file. |
| `e2e/` | End-to-end tests (Playwright). |

## Layout sizes

| Width | Layout |
|---|---|
| 1476 px and wider | Full temple, three pillars each side. |
| 700–1475 px | One pillar each side. |
| 699 px and narrower | Phone layout: no temple. |

Windows 899 px tall or shorter hide the roof and the steps.

## Accessibility

Settings has dark mode, high contrast (every text colour at least 7:1), three text sizes, a reading-friendly font (Atkinson Hyperlegible), reduced motion, low detail (turns off heavy effects), read replies aloud with each word highlighted, and pronunciation notes.

## Tests

| Command (from the project folder) | What it checks |
|---|---|
| `npm --prefix client run lint` | Code style (ESLint). |
| `npm --prefix client test` | Unit and component tests (Vitest, jsdom, React Testing Library), including axe checks against WCAG 2.2 A/AA. |
| `npm --prefix client run test:e2e` | Builds the site, starts the real server and drives it in Chromium (Playwright), including colour contrast in every theme. |

Before the first end-to-end run, install the browser:

```
npx --prefix client playwright install chromium
```

Tests sit next to the file they test. `CLAUDE.md` in the project folder has the team's conventions.
