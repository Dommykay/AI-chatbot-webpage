# AI chatbot webpage

A chat page where users talk to an AI voice of Alexander the Great, styled as a Greek temple.
Group project: personas and requirements are in `Program guidance/` (read those before adding features).

- `client/` — React 19 + Vite frontend. Built from a Figma design, then rewritten by hand. In `client/src/`: `pages/` (Welcome, Chat, Settings), `components/` (the pieces they're built from), `hooks/` (`useOverflow`), `services/` (`chatApi.js`, the only code that calls the server, and `debugLog.js`), `utils/` (small helpers: speech, motion, topics, pronunciations, AI models, museum objects), `data/` (the JSON lists; the server reads `moments.json`, `objects.json` and `topics.json` from here too), `styles/` (`index.css`, `theme.css`, `components.css`, `pillar.css`), `assets/`, `test/`. Tests sit next to the file they test.
- `server/` — Express backend (`server.js`, port 3002; laid out as `routes/` = which endpoints exist, `controllers/` = what each one does, `services/` = where data comes from (JSON files, AI, predicted replies, swearing, debug key), `middleware/` = bad-JSON errors and serving the built page): `POST /api/chat`, and it serves the built client. It does no page routing: every non-API GET gets `client/dist/index.html`.
- `POST /api/chat` tries, in order: `dialogue.json` → predicted replies → the AI (`server/llmReply.js`, when `LLM_API_KEY` holds an Anthropic API key or the visitor gave their own key in Settings) → the fallback text. The AI gets a short task note, `server/data/persona.md` (who Alexander is and how he talks; edit his voice there) and the chat as labelled `User:` / `Alexander:` lines, and answers as JSON `{ reply, sources, mood, recognisedTopic }`; `recognisedTopic: false` (it couldn't tell what the visitor meant) is sent on as `understood: false`, like the fallback. In Student mode it must cite sources or decline. Any AI error is logged and falls through to the fallback, except a visitor's own key that the AI turns down (401/403, Gemini's 400 `API_KEY_INVALID`, or 429): then the reply says so and points to Settings (`keyProblem: true`).
- Choosing the AI: Settings has an AI model dropdown (`client/src/utils/aiModels.js`: Claude, ChatGPT, Gemini) and an API key field. With a key, the page sends `ai: { provider, apiKey }` and the server asks that AI with it (Claude via the SDK, ChatGPT via the OpenAI Responses API, Gemini via `generateContent`, all with the same prompt and JSON reply shape). **Plain words** (Settings → Chat) sends `plain: true`; with an AI the server skips the written replies and tells the AI to answer in short, simple words (`PLAIN_RULES`, via `ReplyOptions` / `optionRules` in `llmReply.js`); without one, written replies answer as usual and Settings says it needs an AI (`aiAvailable` in `App`, using `serverAi` from `GET /api/ai`). **Debate mode** (Settings → Chat) sends `debate: true`; with an AI the server skips the written replies and tells the AI to challenge the visitor (`DEBATE_RULES`); without one, written replies answer as usual and Settings says it needs an AI. **Moment in his life** (Settings → Chat; `client/src/data/moments.json`, which the server also reads, so ids always match) sends `moment: id`; with an AI the server skips the written replies and gives the AI that moment's `prompt` (`momentRules`), and the chat names the moment above the messages. Only ids in the file count. Without a key, the server's own Claude answers (if `LLM_API_KEY` is set) whatever the dropdown says. Model ids are in `PROVIDERS` in `llmReply.js`; the dropdown's ids must match. **Lite mode** (switch under the key) sends `aiLite: true`: each AI's smaller `liteModel` (Claude Haiku, GPT-6 Luna, Gemini Flash-Lite) and only the last `LITE_HISTORY` messages. It applies to the server's own Claude too. Claude Haiku has no server-side fallback, so lite Claude requests leave `fallbacks` out. The key is kept in `sessionStorage` for the tab only and is never stored or logged on the server. **Site keys:** `npm --prefix server start` loads `server/.env` (gitignored; copy `server/.env.example`): `LLM_API_KEY` (Claude) and `GEMINI_API_KEY`. `GET /api/ai` lists which AIs have one (`{ builtIn: ['gemini'], serverAi, debug }`, never the keys); when it has one for `SITE_KEY_AI` (`aiModels.js`, Gemini) Settings shows a "Use the site's key" switch under any AI (off to start). Turning it on switches the dropdown to Gemini and locks Lite mode on (greyed out); picking another AI turns it off. It sends `ai: { provider, builtIn: true }` instead of a key, and the server forces Lite mode for it too, so anyone who turns it on spends the site's quota. Each visitor (by IP) gets one site-key AI question every 5 seconds (`siteKeyTooSoon` in `services/aiService.js`, in memory); asking sooner gets a "wait a moment" reply. Predicted and dialogue replies, and visitors' own keys, aren't limited. `node server/tests/tryLlm.js "message" [--student]` prints the exact request (`buildRequest`) for a sample chat; with `LLM_API_KEY` set it also asks Claude for real. The request and the reply reading (`readReply`) are checked offline in `server/tests/llmReply.test.js`.
- Swearing (`server/profanity.js`, words in `data/profanity.json`; catches disguised spellings like `f*ck`, `sh1t`): swear words are taken out of the message and history before `dialogue.json` and predicted matching, so the question underneath is still found. Outside Student mode Alexander scolds first: the predicted topic's own `rebuke`, a general one from `profanity.json` (`rebukes`) for dialogue replies, or a rebuke on its own (`onlyRebukes`) when nothing else matched. The AI gets the message as written and is told to scold it itself (`PLAY_RULES`); in Student mode it ignores it. Add an innocent word that gets caught to the `INNOCENT` list in `checkData.js` and change the word list, not the code.

## Commands (run from repo root)

- Dev server: `npm --prefix client run dev`
- Build: `npm --prefix client run build`
- Lint: `npm --prefix client run lint`
- Server (serves the last build): `npm --prefix server start`. The Vite dev server forwards `/api` to it. It listens on port 3002, or `PORT` if set.
- End-to-end tests: `npm --prefix client run test:e2e` (builds, then Playwright). First time only: `npx --prefix client playwright install chromium`.
- CI: `.github/workflows/ci.yml` runs all of the above (lint, unit tests, build, server tests, and end-to-end tests as their own job) on every push and pull request; a failed end-to-end run uploads `playwright-report` as an artifact.
- Tests: `npm --prefix client test` (Vitest + jsdom + React Testing Library) and `npm --prefix server test` (`checkData.js`, then Node's built-in runner on `server/tests/*.test.js`). Both must pass before a pull request. New features and bug fixes get a test next to the code they touch.

## Tests

- Client: `*.test.js(x)` next to the file they test; `src/test/setup.js` fills in what jsdom lacks (`matchMedia`, `animate`, scrolling, `ResizeObserver`) and clears `sessionStorage` and the `<html>` classes after each test. `App.test.jsx` drives the whole app like a visitor, with `getReply` mocked, so no server is needed.
- `a11y.test.jsx` runs axe-core (WCAG 2.2 A/AA) on Welcome, a Student mode chat and Settings. jsdom has no colours, so check contrast in a browser (axe in the dev tools, both themes and High contrast). Blue **text** uses `--color-blue-text`, not `--color-blue` (a fill colour, too dark for text in dark mode).
- Server: `server.js` exports `app` (helpers are exported from their `services/` file) and only listens when run directly, so `chatRoute.test.js` can start it on a spare port. It swaps `llmReply.js` for a stand-in through `require.cache`, so the AI path runs without a key. Settings read at load (`USE_PREDICTED_REPLIES`, `LLM_API_KEY`) need their own test file (`chatRouteDefaults.test.js`): each file runs in its own process.
- `checkData.js` checks the reply data against the real matcher; `matching.test.js` tests each matcher step on its own.
- End-to-end: `client/e2e/*.e2e.js` (not `.test`/`.spec`, so Vitest skips them). `playwright.config.js` starts the real server (`node ../server/server.js`, not `npm start`, so `server/.env` and its AI keys are never loaded) on port 3102 with `USE_PREDICTED_REPLIES=true`, against the built `client/dist`; Chromium only. Replies come from the written data, so pick questions with a known predicted answer. Add a flow there when a feature changes what a visitor sees end to end.

## How the client fits together

- All routing is in React: `main.jsx` wraps `App` in `BrowserRouter`, and `App` routes `/` → Welcome and `/chat` → Chat (anything else → `/`). The chat and settings are kept in `sessionStorage` so a reload doesn't lose them.
- `App.jsx` owns all state: `messages`, `isTyping`, `showSettings`, `animateFrom`, `reduceMotion`, `darkMode`, `lowDetail`, `readableFont`, `highContrast`, `textSize`, `studentMode`, `debateMode`, `plainWords`, `moment`, `showTimestamps` (sent time under each bubble; on to start), `showPronunciations` (the hard-name notes; on to start), `autoRead` (Settings → Accessibility "Read replies aloud", off to start: the newest reply starts reading with the browser's own voice as it arrives, via `ReplyActions` `autoListen`; replies already shown before Settings or a reload are never read again; hidden where `canSpeak()` in `speech.js` says the browser has no voice; while reading, each word is highlighted in the reply's bubbles by `speechHighlight.js`: the voice's word boundaries are matched to the `.chat-message__text` of every bubble with the same `data-reply`, and marked with the CSS Custom Highlight API (`::highlight(spoken-word)`, `--color-spoken`), so nothing re-renders; voices that report no boundaries just read without it), `aiModel`, `apiKey` and `aiLite` (the visitor's own AI choice; changing them mid-reply re-asks, like Student mode), `draft` (a question taken back to edit), `debugMode` and `debugLog`. Settings is a full-page sub-menu (`showSettings`) inside either page, with no URL of its own. Its settings sit in titled cards (`SettingsGroup`: Appearance, Accessibility, Chat, AI, Debug); put a new setting in the group it belongs to.
- Asking on Welcome (`startChat`) starts a fresh chat and navigates to `/chat`; a chat ending in a user message means a reply is pending, and one effect in `App` fetches it. `/chat` with no chat redirects to `/`.
- Every page is wrapped in `TempleLayout` (roof, pillars, steps, bust). It shows the gear only when given `onSettings`.
- `client/src/services/chatApi.js` `getReply(messages)` is the single place that calls the backend. It waits at least 1 second so replies don't feel instant, gives up after 35 s (`REPLY_TIMEOUT_MS`: "took too long"; without it a phone can wait minutes on a server that's down), and never throws (errors become a reply). Keep `REPLY_TIMEOUT_MS` above the server's AI limit (`TIMEOUT_MS` in `llmReply.js`, 30 s, no retry), or slow AI replies get cut off.
- Student mode (Settings switch) is sent to `/api/chat` as `learnerMode`. The server then answers only from the ancient sources and returns `sources` (`{ title }`), shown under the bubble (`ChatMessage` `sources`). Its `factStatus` shows as a label above them (Recorded by the ancient writers / Disputed or uncertain / Not in the ancient sources; none for small talk or a reply that didn't understand). Outside Student mode the server's factStatus isn't checked, so `getReply` drops it. Flipping it mid-reply re-asks; the old answer is dropped.
- Side-by-side accounts: `server/data/accounts.json` holds, by predicted reply id, what each ancient writer says about a disputed event (`{ event, accounts: [{ source, says }] }`). The server sends it with that topic's Student mode reply, and `AccountsPanel` ("Compare the ancient accounts") shows them side by side. Only write what the source actually says; `chatRoute.test.js` checks every id is a predicted topic with a Student mode answer.
- Sources are named **only** in Student mode: citations on old messages hide when it is off (`ChatPage`), the line under the message box changes (`Disclaimer.jsx`), and `checkData.js` fails if a playful answer names an ancient writer.
- Bot text may use `**bold**` and `*italic*` (`RichText.jsx`: React elements, never raw HTML; no nesting). User text is shown as typed. Citations use it too, for work titles (`Arrian, *Anabasis* 2.3`).
- A reply may carry `embed`, played by `ChatEmbed.jsx` under the bubble. Never sent in Student mode.
  - `{ kind: 'audio' | 'video', src, title, credit, page }`: only `upload.wikimedia.org` files play (freely licensed, no tracking); `credit` + `page` are the licence attribution, so keep them.
  - `{ kind: 'spotify', id, title }`: a Spotify track id only; the client builds the `open.spotify.com/embed/track/` URL. Check a new id with `https://open.spotify.com/oembed?url=https://open.spotify.com/track/<id>` first. The Spotify player sets Spotify's own cookies.
- Topic suggestions: `client/src/data/topics.json` is the one list of topic questions. Welcome shows 3 at random (picked once per page load), and after every 3 replies in a row that didn't understand (the server's fallback sends `understood: false`), the reply carries 3 random ones as buttons inside it (`suggestTopics.js`, `ChatMessage` `topics`). AI replies count as misses only when the AI says it didn't recognise the topic. A predicted reply with `offerTopics: true` (the `acknowledge` reply to "I see", "got it", "interesting"…) also gets topic buttons. After `IDLE_MS` (3 minutes) with nothing sent, `ChatPage` offers one random topic as a button above the box; it is never sent by itself and hides once the chat moves on. `checkData.js` checks every topic gets an answer in both modes, so only add questions with a Student mode version.
- **Debug mode** (Settings → Debug, off to start): only offered on a server whose `server/.env` has the right `DEBUG_KEY` (ask the team; its SHA-256 is `DEBUG_KEY_HASH` in `services/debugService.js`, checked by `isDebugKey`, so the key itself is never committed; to change it, put a new key in `.env` and its hash in the code). `GET /api/ai` says so (`debug: true`, read by `getSiteFeatures`); without it the Debug group is hidden, the server ignores `debug: true`, and `/api/health` only says it's up. Nothing is logged, timed or polled until it's on. Then `getReply` sends `debug: true` and the server adds `debug: { origin, detail, steps, serverMs }` to the reply (`origin`: `dialogue`, `predicted`, `ai`, `notice` or `fallback`; `note()` / `reply()` in the `/api/chat` route, so new reply paths should use them). `debugLog.js` keeps the log (questions, server steps, replies, setting changes, pages; never the API key; last 300, memory only) and labels each reply "AI · …" or "Written · …"; that label also shows under the bubble. `DebugPanel` (inside Settings, mounted only while on) checks `GET /api/health` every 5 s for the status lights (online, predicted replies, server AI key, site keys, uptime). New on-screen state worth debugging goes in `debugRows` in `App`.
- Museum objects: `client/src/data/objects.json` (`museumObjects.js`) lists objects with a Wikimedia Commons picture (`upload.wikimedia.org`, 500px thumbnails; `credit` + `page` are the licence attribution, so keep them) and a question to ask. Welcome has "Start from a museum object", and `/?object=<id>` opens Welcome on one (for museum labels and QR codes); "Ask about this" starts the chat with the object pictured in the question. `chatRoute.test.js` checks each question gets a written answer in both modes.
- Hard names: `client/src/data/pronunciations.json` lists names with how to say them and who they were; the first time Alexander uses one in a chat, a note under that reply explains it (`firstMentions` in `pronunciations.js`; Settings → Accessibility **Pronunciation notes**, `showPronunciations` in `App`, on to start, turns them off). Add new hard names there.
- Edit: the visitor's last question has an Edit button (`editLastQuestion` in `App`). It removes that question and anything after it (a reply still coming is dropped by the reply effect's cleanup) and puts its text back in the box (`draft`, passed to `MessageInput` as `initialText` with a new `key`).
- Sending is locked while `isTyping`. Back from the chat is also blocked then, so a late reply can't land in a new chat.

## Conventions (asked for by the team)

- Images, icons and other assets go in `client/src/assets/` as their own files and are imported. No inline SVG path data or base64 in components.
- Logic goes above the JSX `return`: named handlers, named booleans, and class names worked out first. Only `flag && <El />` and one-line per-item `onClick={() => fn(item)}` stay inline.
- Values shown on screen change only through `useState`. `useRef` is only for values never displayed (measurements, flags, DOM elements).
- Controlled components: e.g. `Switch` gets `checked` and reports `onChange`, `Dropdown` gets `value` and reports `onChange`; the value lives in `App`. Use `Dropdown` rather than a native `<select>`, whose open list can't be styled to match.
- JSDoc on every function, component and module-level constant, client and server, including code you add later.
  Components document each prop as `@param {type} props.name`; inner handlers get a one-line `/** ... */` (plus `@param` if they take arguments).
  Say what it does and why, not how. Shared shapes get one `@typedef` (e.g. `Message` in `chatApi.js`) and are referenced with `import('./chatApi.js').Message`.
- Colours: all in `client/src/styles/theme.css` (light in `:root`, dark in `[data-theme='dark']`). Never hard-code a colour elsewhere; add a token there. `App` sets `data-theme` on `<html>` from the Dark mode switch.
- Strokes: never write `border-bottom`/`border-top` with a colour. Add the element to the Strokes rule at the top of `components.css`, give it `border-width: Npx 0` and (if not stone) `--edge: <colour token>`. The theme decides which side shows (bottom in light, top in dark). Exceptions: the roof. `.temple__beam` only has a bottom stroke, and the roof's dark-mode top stroke is drawn along the triangle's slopes (`.temple__pediment`).
- Styles: `client/src/styles/components.css`, font/size tokens at the top, then one section per component, BEM-style names (`block__element--modifier`). `pillar.css` holds only the pillar gradient.

## Gotchas

- Page transitions (Welcome ↔ Chat, and opening/closing Settings): `withPageTransition` in `App` wraps the change in `document.startViewTransition` + `flushSync`. It needs `<BrowserRouter useTransitions={false}>` in `main.jsx`, or the router renders the new page too late and nothing animates. Elements named with `view-transition-name` (message box, settings button, bust, settings panel) are carried across; the rest of `.temple__content` blurs out. The settings panel slides in from / out through the top, clipped to the content area. Names must be unique on screen.
- Split replies: the server splits long replies into bubbles (`messages`, shorter on phones: `getReply` sends `device`). The page keeps one `Message` per reply with the whole `text` (the server's repeat check compares whole replies in the history) plus its `parts`; `ChatPage` draws one bubble per part, and only the last gets the extras (sources, media, buttons, time). While the first grows out of the typing dots it keeps the list's last bubble in view.
- Typing bubble → reply morph: the typing bubble is rendered in the same list, at the index the reply will take, so React reuses the element and `ChatMessage` animates its size. Don't render it outside the `bubbles` list.
- Chat and Settings edge fades are gradient overlays (`.chat__viewport` / `.settings__viewport` `::before/::after`, shown while `useOverflow` says the area overflows), not `mask-image`. Scroll inside the page (like `.welcome`, `.chat__messages`, `.settings__groups`), never `.temple__content` (it has `overflow: clip`), or the bust scrolls away. A mask on or around the scrolling list made fast scrolling lag and text drift out of its bubbles in Chrome. Don't put masks or filters on the list or its wrappers.
- `.chat-message` has `overflow: hidden` (for the grow) **and** `flex-shrink: 0`. Without the latter, bubbles squash instead of the list scrolling.
- Reduce animations: `App` puts `reduce-motion` on `<html>`, and one CSS rule kills all CSS animations/transitions. JS animations (`el.animate`, smooth scrolling) must check `reduceMotion()` from `utils/motion.js`. The setting lasts for the browser tab (`sessionStorage`).
- Reading-friendly font: `App` puts `readable-font` on `<html>`, which points every font token at `--font-readable` (Atkinson Hyperlegible, loaded in `index.html`) and turns off italics and all capitals (italic emphasis shows as bold). Use the font tokens, never a font name, so new text follows it.
- High contrast (Settings → Accessibility; starts from the device's "more contrast" setting): `App` puts `high-contrast` on `<html>`; the High contrast blocks at the end of `theme.css` override the colour tokens (every text colour ≥ 7:1). New colour tokens need a high-contrast value there too.
- Text size (Settings → Accessibility: Normal / Large / Larger): `App` puts `text-large` or `text-larger` on `<html>`, and the Text size section of `components.css` zooms the content (messages, box, Welcome, Settings), not the temple. A new area people read should be added to that list. The chat's first scroll waits a frame so it sees the final size.
- Low detail: `App` puts `low-detail` on `<html>`; the Low detail section of `components.css` turns off page-transition blurs, hides the masked bust and stops the theme fade. New expensive effects (big blurs, masks, page-wide transitions) should get an off-switch there.
- `animateFrom`: messages already shown before opening Settings get `still` so they don't replay their entry animation on return.
- The temple sun is a separate image from the roof so the roof can stretch without distorting it. It's capped at 8% of the roof width to stay inside the blue triangle.
- Breakpoints in `components.css`: phone ≤ 699px (no temple, no margin), tablet ≤ 1475px (one pillar per side). 1476 = 700 chat + 2 × 372 colonnade + 2 × 16 `--temple-margin`. Update it by hand if the pillar, chat or margin sizes change.
- Height breakpoint: ≤ 899px tall hides the roof and steps and the top margin (pillars stay and start at the very top). 900 = 636 Welcome content + 200 roof + 48 steps + 16 margin. Update it by hand if any of those heights change.

## Predicted replies (question → written answer)

Owner: Daniel. Ask them before changing how matching works.

**What it does.** It answers common everyday questions ("hello", "favourite music?", "what do you think of phones?") with pre-written replies in Alexander's voice.

**Tone:**
- Proud but wise, describing modern things in ancient terms (planes are "iron birds", phones are "glowing tablets").
- Modern topics (cars, music, phones, social media, films, sport, games) are played for laughs.
- Personal topics (regrets, love, friends, fear) stay serious.

Keep new replies to 1–3 sentences, and give each new question 3 versions. Questions it doesn't recognise fall through to the normal fallback (later, the AI).

**Files**
- `data/predictedQuestions.json`: one entry per question.
  - `id`
  - `topicWords`: at least one must appear in the question
  - `examples`: 3–5 ways people ask it
  - Examples go through the same short-answer step, so an example `I see` means `acknowledge`.
  - `followUpOf` (optional): this entry only matches after one of these ids (straight after, or with up to `KEEP_TOPIC_FOR` unrecognised messages in between)
- `data/predictedResponses.json`: `id` → `{ reply, variants, followUps, mood, student?, embed?, offerTopics?, more?, rebuke? }`. `offerTopics: true` makes the page add random topic buttons (`client/src/data/topics.json`) inside the reply, in both modes.
  - `more` (optional): one extra-detail reply given when the visitor says "tell me more" (or "go on", "elaborate"…, the `more` phrases in `shortReplies.json`) right after this topic. Playful mode only, same rules as `reply` (no ancient writers named). Don't add it to an entry whose `followUps` already tell a story ("Shall I tell you how?"): that follow-up wins.
  - `rebuke` (optional): one sentence, put in front of the reply when the visitor swears (playful mode only), tied to the topic ("Bucephalus has heard gentler words from Persian arrows; mind your tongue."). Must end with `.`, `!` or `?`. Without it a general rebuke is used.
  - `variants`: other ways to give the same answer. One of `reply` + `variants` is picked at random, skipping ones already said in this chat. Every reply needs at least 3 versions in total, and every version must suit the same `followUps` (if `reply` teases a follow-up story, so must each variant). Student mode has one sourced version, no variants.
  - Formatting: `**bold**` for the key answer or punchline, `*italic*` for titles (*Iliad*), ancient terms and spoken emphasis; one or two per reply. Never put `.`, `!` or `?` inside a mark: `services/bubbleService.js` splits bubbles at sentence ends.
  - `student` (Student mode): `{ reply, sources, factStatus?, followUps?, mood? }`. The reply may only say what `sources` record (e.g. `"Arrian, Anabasis 2.3"`); where sources disagree, say so and set `factStatus: "uncertain_or_disputed"`. `"conversation"` (greetings) may have no sources. No `student` block means the sources say nothing on it (phones, cars, advice), and Student mode declines with `NOT_RECORDED` in `matching/studentMode.js`. Never invent a student reply to fill a gap.
  - `mood` is only `composed` or `thoughtful`; these are the values the frontend portrait supports.
  - Every `followUps` item must itself match a predicted question.
- `data/synonyms.json`, `data/stopWords.json`: word lists used by the matcher.
- `data/abbreviations.json`: text-speak spelled out before anything else (`wyd` → `what are you doing`, `idk` → `unsure`); `""` drops a filler like `tbh`. Single words only.
- `data/shortReplies.json`: short answers and what they mean (`please do` → `yes`, `nah I'm good` → `no`, `no idea` → `unsure`, `i see` → `acknowledge`, `go on` → `more`). They count only when they are the **whole** message, and then they are checked first, before any word matching (the biggest match wins). Inside a longer message they mean nothing, so `tell me about your horse` is still the horse question. Put phrases made only of filler words here.
- `matching/predictedReply.js`: **main file**. It only lists the steps; each step is one function in its own file:
  - `conversation.js`: user questions from `message` + `history`
  - `topic.js`: remembers the last recognised question through up to `KEEP_TOPIC_FOR` unrecognised messages, so a follow-up still works after a miss
  - `shortReplies.js`: a whole message that is a short answer becomes its meaning, before word matching
  - `textTools.js`: sentence → important words (lower case, spell out abbreviations, drop filler words, cut endings, synonyms)
  - `typoTools.js`: word comparison that allows small typos
  - `predictedList.js`: loads the questions file once
  - `candidates.js`: topic check (topic word, OR exactly one of the examples, OR a follow-up in the right place)
  - `scoring.js`: 0–1 similarity score; topic words count double
  - `decision.js`: accept only if score ≥ 0.5 AND clearly ahead of the second best; otherwise return null
  - `responses.js`: looks up the reply
  - `studentMode.js`: swaps in the `student` version, or the decline
  - `variety.js`: picks one version at random, avoiding repeats
  - `moreAbout.js`: "tell me more" with no topic words gives the last topic's `more`. If there is none, it was already said, or Student mode is on, it says that's all for now and offers topic buttons (`NOTHING_MORE`); that one has `preferAi`, so `controllers/chatController.js` lets the AI answer instead when it's on
  - `settings.js`: all tunable numbers
- `tests/checkData.js`: automatic checks. `tests/tryMatcher.js "question"` shows every step for one question.

**How it plugs into `controllers/chatController.js`** (`services/predictedService.js` loads it)
- In `POST /api/chat` it runs **after** `findDialogueMatch` (so `dialogue.json` wins) and **before** the fallback.
- Its reply uses the same response shape as the other replies (`messages` via `buildBubbles`, `portraitMood`, `suggestedReplies`…).
- The switch is `USE_PREDICTED_REPLIES` (env var).
- It's loaded and called inside `try/catch`, so if it breaks, the chat falls back instead of crashing.

**Rules when working on it**
- Run `node tests/checkData.js` after ANY change to `data/` or `matching/`. It must print "All good ✓". It also checks marks, embeds and student-mode sourcing.
- Adding a question means adding the entry to `predictedQuestions.json` AND the same `id` to `predictedResponses.json`, then running the checks.
- If a question is ambiguous, make it return null, not a wrong answer. Don't lower `MIN_SCORE` or `MIN_GAP` to force a match; add topic words, examples or synonyms instead.
- Keep `predictedReply.js` as a list of steps. New logic goes in its own helper file.
- No npm packages in `matching/`.
- Don't edit `dialogue.json` or `sources.json` for this feature.

**Integration status** (update this as each pull request is merged)
- [x] Step 1: data files
- [x] Step 2: helper tools (`textTools`, `typoTools`, `settings`)
- [x] Step 3: matching logic + tests
- [x] Step 4: connected in `index.js` (now `controllers/chatController.js`), switch OFF by default
- [ ] Step 5: switch ON by default (`USE_PREDICTED_REPLIES=false` turns it off)

Full step-by-step plan: `docs/predicted-replies-integration.md`.
