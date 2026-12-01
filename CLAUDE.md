# AI chatbot webpage

A chat page where users talk to an AI voice of Alexander the Great, styled as a Greek temple.
Group project: personas and requirements are in `Program guidance/` (read those before adding features).

- `client/` — React 19 + Vite frontend. Built from a Figma design, then rewritten by hand.
- `server/` — Express backend (`index.js`, port 3002): `POST /api/chat`, and it serves the built client. It does no page routing: every non-API GET gets `client/dist/index.html`.

## Commands (run from repo root)

- Dev server: `npm --prefix client run dev`
- Build: `npm --prefix client run build`
- Lint: `npm --prefix client run lint`
- Server (serves the last build): `npm --prefix server start`. The Vite dev server forwards `/api` to it.

## How the client fits together

- All routing is in React: `main.jsx` wraps `App` in `BrowserRouter`, and `App` routes `/` → Welcome and `/chat` → Chat (anything else → `/`). The chat and settings are kept in `sessionStorage` so a reload doesn't lose them.
- `App.jsx` owns all state: `messages`, `isTyping`, `showSettings`, `animateFrom`, `reduceMotion`, `darkMode`, `lowDetail`. Settings is a full-page sub-menu (`showSettings`) inside either page, with no URL of its own.
- Asking on Welcome (`startChat`) starts a fresh chat and navigates to `/chat`; a chat ending in a user message means a reply is pending, and one effect in `App` fetches it. `/chat` with no chat redirects to `/`.
- Every page is wrapped in `TempleLayout` (roof, pillars, steps, bust). It shows the gear only when given `onSettings`.
- `client/src/chatApi.js` `getReply(messages)` is the single place that calls the backend. It waits at least 1 second so replies don't feel instant, and never throws (errors become a reply).
- Sending is locked while `isTyping`. Back from the chat is also blocked then, so a late reply can't land in a new chat.

## Conventions (asked for by the team)

- Images, icons and other assets go in `client/src/assets/` as their own files and are imported. No inline SVG path data or base64 in components.
- Logic goes above the JSX `return`: named handlers, named booleans, and class names worked out first. Only `flag && <El />` and one-line per-item `onClick={() => fn(item)}` stay inline.
- Values shown on screen change only through `useState`. `useRef` is only for values never displayed (measurements, flags, DOM elements).
- Controlled components: e.g. `Switch` gets `checked` and reports `onChange`; the value lives in `App`.
- JSDoc on every function, component and module-level constant, client and server, including code you add later.
  Components document each prop as `@param {type} props.name`; inner handlers get a one-line `/** ... */` (plus `@param` if they take arguments).
  Say what it does and why, not how. Shared shapes get one `@typedef` (e.g. `Message` in `chatApi.js`) and are referenced with `import('./chatApi.js').Message`.
- Colours: all in `client/src/theme.css` (light in `:root`, dark in `[data-theme='dark']`). Never hard-code a colour elsewhere; add a token there. `App` sets `data-theme` on `<html>` from the Dark mode switch.
- Strokes: never write `border-bottom`/`border-top` with a colour. Add the element to the Strokes rule at the top of `components.css`, give it `border-width: Npx 0` and (if not stone) `--edge: <colour token>`. The theme decides which side shows (bottom in light, top in dark). Exceptions: the roof. `.temple__beam` only has a bottom stroke, and the roof's dark-mode top stroke is drawn along the triangle's slopes (`.temple__pediment`).
- Styles: `client/src/components/components.css`, font/size tokens at the top, then one section per component, BEM-style names (`block__element--modifier`). `pillar.css` holds only the pillar gradient.

## Gotchas

- Page transitions (Welcome ↔ Chat, and opening/closing Settings): `withPageTransition` in `App` wraps the change in `document.startViewTransition` + `flushSync`. It needs `<BrowserRouter useTransitions={false}>` in `main.jsx`, or the router renders the new page too late and nothing animates. Elements named with `view-transition-name` (message box, settings button, bust, settings panel) are carried across; the rest of `.temple__content` blurs out. The settings panel slides in from / out through the top, clipped to the content area. Names must be unique on screen.
- Typing bubble → reply morph: the typing bubble is rendered in the same list, at the index the reply will take, so React reuses the element and `ChatMessage` animates its size. Don't render it outside the `bubbles` list.
- Chat edge fades are gradient overlays (`.chat__viewport::before/::after`), not `mask-image`. A mask on or around the scrolling list made fast scrolling lag and text drift out of its bubbles in Chrome. Don't put masks or filters on the list or its wrappers.
- `.chat-message` has `overflow: hidden` (for the grow) **and** `flex-shrink: 0`. Without the latter, bubbles squash instead of the list scrolling.
- Reduce animations: `App` puts `reduce-motion` on `<html>`, and one CSS rule kills all CSS animations/transitions. JS animations (`el.animate`, smooth scrolling) must check `reduceMotion()` from `components/motion.js`. The setting lasts for the browser tab (`sessionStorage`).
- Low detail: `App` puts `low-detail` on `<html>`; the Low detail section of `components.css` turns off page-transition blurs, hides the masked bust and stops the theme fade. New expensive effects (big blurs, masks, page-wide transitions) should get an off-switch there.
- `animateFrom`: messages already shown before opening Settings get `still` so they don't replay their entry animation on return.
- The temple sun is a separate image from the roof so the roof can stretch without distorting it. It's capped at 8% of the roof width to stay inside the blue triangle.
- Breakpoints in `components.css`: phone ≤ 699px (no temple, no margin), tablet ≤ 1475px (one pillar per side). 1476 = 700 chat + 2 × 372 colonnade + 2 × 16 `--temple-margin`. Update it by hand if the pillar, chat or margin sizes change.
- Height breakpoint: ≤ 850px tall hides the roof and steps and the top margin (pillars stay and start at the very top). 851 = 587 Welcome content + 200 roof + 48 steps + 16 margin. Update it by hand if any of those heights change.
