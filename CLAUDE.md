# AI chatbot webpage

A chat page where users talk to an AI voice of Alexander the Great, styled as a Greek temple.
Group project: personas and requirements are in `Program guidance/` (read those before adding features).

- `client/` — React 19 + Vite frontend. Built from a Figma design, then rewritten by hand.
- `server/` — planned Express + cors backend. Only `package.json` exists so far.

## Commands (run from repo root)

- Dev server: `npm --prefix client run dev`
- Build: `npm --prefix client run build`
- Lint: `npm --prefix client run lint` (one known error: unused `StrictMode` import in `client/src/main.jsx`)

## How the client fits together

- `App.jsx` owns all state: `messages`, `isTyping`, `showSettings`, `animateFrom`, `reduceMotion`. It picks one page: `WelcomePage` (no messages), `ChatPage`, or `SettingsPage`.
- Every page is wrapped in `TempleLayout` (roof, pillars, steps, bust). It shows the gear only when given `onSettings`.
- `client/src/chatApi.js` `getReply(messages)` is the single place to connect the backend. It currently returns a canned reply after 1 second.
- Sending is locked while `isTyping`. Back from the chat is also blocked then, so a late reply can't land in a new chat.

## Conventions (asked for by the team)

- Images, icons and other assets go in `client/src/assets/` as their own files and are imported. No inline SVG path data or base64 in components.
- Logic goes above the JSX `return`: named handlers, named booleans, and class names worked out first. Only `flag && <El />` and one-line per-item `onClick={() => fn(item)}` stay inline.
- Values shown on screen change only through `useState`. `useRef` is only for values never displayed (measurements, flags, DOM elements).
- Controlled components: e.g. `Switch` gets `checked` and reports `onChange`; the value lives in `App`.
- Styles: `client/src/components/components.css`, design tokens at the top, then one section per component, BEM-style names (`block__element--modifier`). `pillar.css` holds only the pillar gradient.

## Gotchas

- Typing bubble → reply morph: the typing bubble is rendered in the same list, at the index the reply will take, so React reuses the element and `ChatMessage` animates its size. Don't render it outside the `bubbles` list.
- `.chat-message` has `overflow: hidden` (for the grow) **and** `flex-shrink: 0`. Without the latter, bubbles squash instead of the list scrolling.
- Reduce animations: `App` puts `reduce-motion` on `<html>`, and one CSS rule kills all CSS animations/transitions. JS animations (`el.animate`, smooth scrolling) must check `reduceMotion()` from `components/motion.js`. The setting isn't saved between visits.
- `animateFrom`: messages already shown before opening Settings get `still` so they don't replay their entry animation on return.
- The temple sun is a separate image from the roof so the roof can stretch without distorting it. It's capped at 8% of the roof width to stay inside the blue triangle.
- Breakpoints in `components.css`: phone ≤ 699px (no temple), tablet ≤ 1443px (one pillar per side). 1444 = 700 chat + 2 × 372 colonnade. Update it by hand if the pillar or chat sizes change.
