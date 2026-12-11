import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Navigate, Route, Routes, useNavigate } from 'react-router';
import { ChatPage, SettingsPage, WelcomePage } from './pages';
import { getReply, getSiteFeatures } from './services/chatApi.js';
import { SITE_KEY_AI, findAiModel } from './utils/aiModels.js';
import { describeOrigin, withEntry } from './services/debugLog.js';
import { reduceMotion } from './utils/motion.js';
import { MISSES_BEFORE_TOPICS, missStreak, pickTopics } from './utils/suggestTopics.js';

// Saved in sessionStorage (this tab only) so reloading keeps the chat and settings.
const CHAT_KEY = 'chat';
const MOTION_KEY = 'reduceMotion';
const DARK_KEY = 'darkMode';
const LOW_DETAIL_KEY = 'lowDetail';
const STUDENT_KEY = 'studentMode';
const DEBATE_KEY = 'debateMode';
/** sessionStorage key for Plain words. */
const PLAIN_KEY = 'plainWords';
const MOMENT_KEY = 'moment';
const READABLE_FONT_KEY = 'readableFont';
const TEXT_SIZE_KEY = 'textSize';
const HIGH_CONTRAST_KEY = 'highContrast';
const TIMESTAMPS_KEY = 'showTimestamps';
/** sessionStorage key for Pronunciation notes. */
const PRONUNCIATIONS_KEY = 'showPronunciations';
/** sessionStorage key for Read replies aloud. */
const AUTO_READ_KEY = 'autoRead';
const AI_MODEL_KEY = 'aiModel';
// The visitor's own API key: kept for this tab only, like everything else here, and gone when it closes.
const API_KEY_KEY = 'apiKey';
const AI_LITE_KEY = 'aiLite';
const SITE_KEY_KEY = 'useSiteKey';
const DEBUG_KEY = 'debugMode';

/**
 * Reads the chat saved for this tab.
 * @returns {import('./services/chatApi.js').Message[]} The saved chat, or an empty one.
 */
function loadMessages() {
  return JSON.parse(sessionStorage.getItem(CHAT_KEY) || '[]');
}

/**
 * Reads an on/off setting saved for this tab, falling back to the device's own setting.
 * @param {string} key sessionStorage key.
 * @param {string} [deviceQuery] Media query for the device's setting, used until the user picks one.
 *   Without one, the setting starts off.
 * @returns {boolean}
 */
function loadSetting(key, deviceQuery) {
  const saved = sessionStorage.getItem(key);
  if (saved !== null) return saved === 'true';
  return deviceQuery ? window.matchMedia(deviceQuery).matches : false;
}

/**
 * Runs a page change inside a view transition (styles in the Page transition section of components.css).
 * Welcome ↔ Chat: the message box glides to its new place and the rest blurs out.
 * Opening/closing Settings: the settings panel slides in from / out through the top and the rest blurs.
 * Without browser support, or with Reduce animations on, the change just happens.
 * @param {() => void} update State changes and navigation for the new page.
 */
function withPageTransition(update) {
  if (!document.startViewTransition || reduceMotion()) {
    update();
    return;
  }
  const start = () => document.startViewTransition(() => flushSync(update));
  // A phone keyboard sliding away mid-transition leaves a white strip that the new page fades in over, so close it
  // first and start once it's gone.
  if (!onScreenKeyboardOpen()) {
    start();
    return;
  }
  document.activeElement?.blur();
  waitForKeyboardToClose(start);
}

/** How long to wait for a phone keyboard to finish closing before changing page anyway. */
const KEYBOARD_CLOSE_MS = 400;

/** How much shorter than the window the visible area must be to count as a keyboard covering it (CSS pixels). */
const KEYBOARD_MIN_PX = 100;

/**
 * Whether a touch-screen keyboard is probably open: a text field has focus on a touch device (pressing Enter), or the
 * visible area is much shorter than the window (Chrome on Android; tapping Send moves focus off the field first).
 * @returns {boolean}
 */
function onScreenKeyboardOpen() {
  const viewport = window.visualViewport;
  const covered = viewport ? window.innerHeight - viewport.height * viewport.scale : 0; // scale: not fooled by zoom
  const typing = document.activeElement?.matches('input, textarea') && window.matchMedia('(pointer: coarse)').matches;
  return Boolean(typing) || covered > KEYBOARD_MIN_PX;
}

/**
 * Runs `then` once the screen has stopped changing size after the keyboard was told to close (or after
 * KEYBOARD_CLOSE_MS, if the screen never changes, e.g. no keyboard was really showing).
 * @param {() => void} then What to do next.
 */
function waitForKeyboardToClose(then) {
  const viewport = window.visualViewport;
  let settle = setTimeout(done, KEYBOARD_CLOSE_MS);
  /** Waits a little longer each time the screen resizes, so the keyboard's slide has fully finished. */
  function resized() {
    clearTimeout(settle);
    settle = setTimeout(done, 100);
  }
  /** Stops listening and moves on. */
  function done() {
    viewport?.removeEventListener('resize', resized);
    then();
  }
  viewport?.addEventListener('resize', resized);
}

/**
 * Owns all state and routes between the pages: Welcome (/) and Chat (/chat), with Settings shown over either.
 * @returns {JSX.Element}
 */
export default function App() {
  const navigate = useNavigate();
  const [messages, setMessages] = useState(loadMessages);
  // A saved chat ending in a question is still waiting for its reply (reloaded mid-reply).
  const [isTyping, setIsTyping] = useState(() => loadMessages().at(-1)?.from === 'user');
  // Settings is a sub-page shown over the current page; it has no URL of its own, so reloading just returns to that page.
  const [showSettings, setShowSettings] = useState(false);
  // Messages before this index were already on screen, so they don't replay their entry animation.
  const [animateFrom, setAnimateFrom] = useState(0);
  // Starts from the device's "reduce motion" setting; the class switches off every animation.
  const [reduceMotion, setReduceMotion] = useState(() =>
    loadSetting(MOTION_KEY, '(prefers-reduced-motion: reduce)'),
  );
  // Starts from the device's dark mode; switches the colours in theme.css.
  const [darkMode, setDarkMode] = useState(() => loadSetting(DARK_KEY, '(prefers-color-scheme: dark)'));
  // Off to start; the class drops expensive effects (blurs, the masked bust, the theme fade) for slow devices.
  const [lowDetail, setLowDetail] = useState(() => loadSetting(LOW_DETAIL_KEY));
  // Off to start; replies then stick to what the ancient sources record, with citations.
  const [studentMode, setStudentMode] = useState(() => loadSetting(STUDENT_KEY));
  // Off to start; with an AI, Alexander challenges the visitor's arguments instead of agreeing.
  const [debateMode, setDebateMode] = useState(() => loadSetting(DEBATE_KEY));
  // Plain words (Settings → Chat): every answer in short, simple words from the start. Needs an AI.
  const [plainWords, setPlainWords] = useState(() => loadSetting(PLAIN_KEY));
  // Which moment in his life Alexander speaks from (moments.json); 'any' (looking back on it all) to start. Needs an AI.
  const [moment, setMoment] = useState(() => sessionStorage.getItem(MOMENT_KEY) || 'any');
  // Off to start; the class swaps the decorative fonts for one that is easier to read (e.g. for dyslexia or low vision).
  const [readableFont, setReadableFont] = useState(() => loadSetting(READABLE_FONT_KEY));
  // Starts from the device's "more contrast" setting; the class swaps in stronger colours (theme.css).
  const [highContrast, setHighContrast] = useState(() => loadSetting(HIGH_CONTRAST_KEY, '(prefers-contrast: more)'));
  // How big the page's text is (TEXT_SIZES in SettingsPage): 'normal' to start; the class on <html> scales the content.
  const [textSize, setTextSize] = useState(() => sessionStorage.getItem(TEXT_SIZE_KEY) || 'normal');
  // On to start (unlike the others); hides the sent time under each bubble when off.
  const [showTimestamps, setShowTimestamps] = useState(() => sessionStorage.getItem(TIMESTAMPS_KEY) !== 'false');
  // A note under a reply on how to say a hard name and who it was (Settings → Accessibility). On to start.
  const [showPronunciations, setShowPronunciations] = useState(() => sessionStorage.getItem(PRONUNCIATIONS_KEY) === 'true');
  // Read each new reply aloud as it arrives (Settings → Accessibility). Off to start.
  const [autoRead, setAutoRead] = useState(() => sessionStorage.getItem(AUTO_READ_KEY) === 'true');
  // Which AI answers what the written replies don't cover (aiModels.js); only used with the visitor's own key.
  const [aiModel, setAiModel] = useState(() => sessionStorage.getItem(AI_MODEL_KEY) || SITE_KEY_AI); // the site key's AI, since that's used by default
  // The visitor's own key for that AI; empty means the site's own AI (if the server has one).
  const [apiKey, setApiKey] = useState(() => sessionStorage.getItem(API_KEY_KEY) || '');
  // Off to start; asks the AI's smaller, cheaper model and sends less of the chat, to use fewer tokens.
  const [aiLite, setAiLite] = useState(() => loadSetting(AI_LITE_KEY));
  // Which AIs the server has its own key for (asked once on load), and whether to use that key instead of the visitor's.
  const [builtInAis, setBuiltInAis] = useState([]);
  // Whether the server has its own AI key (asked once on load), so AI-only buttons work without the visitor's key.
  const [serverAi, setServerAi] = useState(false);
  // On to start, so visitors get the AI without a key of their own (it only applies when the site has a key for that AI).
  const [useSiteKey, setUseSiteKey] = useState(() => sessionStorage.getItem(SITE_KEY_KEY) !== 'false');
  // A question taken back to fix (Edit on the last question): its text goes back in the message box. `version` changes
  // each time so the box starts afresh with it.
  const [draft, setDraft] = useState({ text: '', version: 0 });
  // Off to start; logs what the page and server do, and shows status lights in Settings. Nothing is recorded while off.
  const [debugMode, setDebugMode] = useState(() => loadSetting(DEBUG_KEY));
  // Whether the server allows Debug mode (only with a key in server/.env); until it says so, Debug mode stays hidden and off.
  const [debugAllowed, setDebugAllowed] = useState(false);
  const debugOn = debugMode && debugAllowed;
  // Debug mode's log (debugLog.js), kept in memory only, so a reload starts it fresh.
  const [debugLog, setDebugLog] = useState([]);
  // The settings as last logged, so Debug mode can say which one changed. Never shown.
  const loggedSettings = useRef(null);

  /**
   * Adds a line to the debug log. Callers check Debug mode first.
   * @param {import('./services/debugLog.js').LogEntry['kind']} kind What sort of event.
   * @param {string} text What happened.
   */
  const addLog = useCallback((kind, text) => setDebugLog((log) => withEntry(log, kind, text)), []);

  // Who answers what the written replies don't cover, for the debug log and panel (mirrors the reply effect below).
  const siteKeyInUse = useSiteKey && builtInAis.includes(aiModel);
  const aiLabel = findAiModel(aiModel).label;
  const aiInUse = siteKeyInUse
    ? `${aiLabel}, site's key, lite`
    : apiKey.trim()
      ? `${aiLabel}, own key${aiLite ? ', lite' : ''}`
      : `Server's own Claude, if it has a key${aiLite ? ', lite' : ''}`;
  // Every setting, as text, so one effect can log whichever changed. The key itself is never logged.
  const settingsText = JSON.stringify({
    darkMode, lowDetail, reduceMotion, readableFont, highContrast, textSize, studentMode, debateMode, plainWords, moment, showTimestamps, showPronunciations, autoRead,
    aiModel, apiKey: apiKey ? 'set' : 'empty', aiLite, useSiteKey,
  });

  const hasChat = messages.length > 0;
  // Whether any AI can answer: the server's own, the site's key, or the visitor's. Plain words, Debate mode and moments need one.
  const aiAvailable = serverAi || siteKeyInUse || Boolean(apiKey.trim());

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
    sessionStorage.setItem(MOTION_KEY, reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    sessionStorage.setItem(DARK_KEY, darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.classList.toggle('low-detail', lowDetail);
    sessionStorage.setItem(LOW_DETAIL_KEY, lowDetail);
  }, [lowDetail]);

  useEffect(() => {
    document.documentElement.classList.toggle('readable-font', readableFont);
    sessionStorage.setItem(READABLE_FONT_KEY, readableFont);
  }, [readableFont]);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    sessionStorage.setItem(HIGH_CONTRAST_KEY, highContrast);
  }, [highContrast]);

  useEffect(() => {
    const root = document.documentElement.classList;
    root.toggle('text-large', textSize === 'large');
    root.toggle('text-larger', textSize === 'larger');
    sessionStorage.setItem(TEXT_SIZE_KEY, textSize);
  }, [textSize]);

  useEffect(() => {
    sessionStorage.setItem(STUDENT_KEY, studentMode);
  }, [studentMode]);

  useEffect(() => {
    sessionStorage.setItem(DEBATE_KEY, debateMode);
  }, [debateMode]);

  useEffect(() => {
    sessionStorage.setItem(PLAIN_KEY, plainWords);
  }, [plainWords]);

  useEffect(() => {
    sessionStorage.setItem(MOMENT_KEY, moment);
  }, [moment]);

  useEffect(() => {
    sessionStorage.setItem(TIMESTAMPS_KEY, showTimestamps);
  }, [showTimestamps]);

  useEffect(() => {
    sessionStorage.setItem(PRONUNCIATIONS_KEY, showPronunciations);
  }, [showPronunciations]);

  useEffect(() => {
    sessionStorage.setItem(AUTO_READ_KEY, autoRead);
  }, [autoRead]);

  useEffect(() => {
    sessionStorage.setItem(AI_MODEL_KEY, aiModel);
  }, [aiModel]);

  useEffect(() => {
    sessionStorage.setItem(API_KEY_KEY, apiKey);
  }, [apiKey]);

  useEffect(() => {
    sessionStorage.setItem(AI_LITE_KEY, aiLite);
  }, [aiLite]);

  useEffect(() => {
    sessionStorage.setItem(SITE_KEY_KEY, useSiteKey);
  }, [useSiteKey]);

  useEffect(() => {
    sessionStorage.setItem(DEBUG_KEY, debugMode);
  }, [debugMode]);

  // Debug mode: logs each setting that changes, as "name: old → new".
  useEffect(() => {
    const now = JSON.parse(settingsText);
    const before = loggedSettings.current;
    loggedSettings.current = now;
    if (!debugOn || !before) return;
    for (const name of Object.keys(now)) {
      if (now[name] !== before[name]) addLog('setting', `${name}: ${before[name]} → ${now[name]}`);
    }
  }, [settingsText, debugOn, addLog]);

  useEffect(() => {
    getSiteFeatures().then((features) => {
      setBuiltInAis(features.builtIn);
      setServerAi(features.serverAi);
      setDebugAllowed(features.debug);
    });
  }, []);

  useEffect(() => {
    sessionStorage.setItem(CHAT_KEY, JSON.stringify(messages));
  }, [messages]);

  /**
   * Turns "Use the site's key" on or off; on, it switches the AI to the one the site has a key for.
   * @param {boolean} on The new value.
   */
  function changeUseSiteKey(on) {
    setUseSiteKey(on);
    if (on) setAiModel(SITE_KEY_AI);
  }

  /**
   * Picks the AI; any other AI than the site key's turns the site's key off, since it can't answer on it.
   * @param {string} model An AiModel value (aiModels.js).
   */
  function changeAiModel(model) {
    setAiModel(model);
    if (model !== SITE_KEY_AI) setUseSiteKey(false);
  }

  // The only place a reply is fetched: runs whenever a question is waiting.
  // Flipping Student mode (or changing the AI) while waiting re-asks; the cancelled answer is dropped, so only one lands.
  useEffect(() => {
    if (!isTyping) return;
    let cancelled = false;
    // The site's key when chosen and the site has one for this AI; otherwise the visitor's own key, if any.
    const siteKeyOn = useSiteKey && builtInAis.includes(aiModel);
    const ownKey = apiKey.trim();
    const ownAi = ownKey ? { provider: aiModel, apiKey: ownKey } : null;
    const ai = siteKeyOn ? { provider: aiModel, builtIn: true } : ownAi;
    // The site's key always uses Lite mode, to keep its cost down.
    getReply(messages, studentMode, ai, aiLite || siteKeyOn, debugOn, { debate: debateMode, plain: plainWords, moment }).then((reply) => {
      if (cancelled) return;
      const { offerTopics: replyAsksForTopics, debug, ...botReply } = reply;
      // Debug mode: where the reply came from goes in the log and under the bubble.
      const origin = debug && describeOrigin(debug);
      if (debug) {
        const serverTime = debug.serverMs === undefined ? '' : `, server ${debug.serverMs} ms`;
        debug.steps.forEach((step) => addLog('server', step));
        addLog(debug.origin === 'error' ? 'error' : 'reply', `${origin} (${debug.totalMs} ms${serverTime})`);
      }
      setMessages((prev) => {
        const botMessage = { from: 'bot', ...botReply, ...(origin && { origin }), sentAt: Date.now() };
        // Random topics as buttons: when the reply asks for them ("Anything else?"), or after every few misses in a row.
        const misses = missStreak([...prev, botMessage]);
        const lostTheThread = misses > 0 && misses % MISSES_BEFORE_TOPICS === 0;
        const offerTopics = replyAsksForTopics || lostTheThread;
        return [...prev, offerTopics ? { ...botMessage, topics: pickTopics() } : botMessage];
      });
      setIsTyping(false);
    });
    return () => {
      cancelled = true;
    };
  }, [isTyping, messages, studentMode, debateMode, plainWords, moment, aiModel, apiKey, aiLite, useSiteKey, builtInAis, debugOn, addLog]);

  /**
   * Debug mode: logs a question as it is sent, with the mode and the AI that answers if no written reply fits.
   * @param {string} text The question.
   */
  function logQuestion(text) {
    if (debugOn) addLog('you', `Asked "${text}" (${studentMode ? 'Student mode' : 'playful'}; AI if needed: ${aiInUse})`);
  }

  /**
   * Asks a question from the chat page; the reply effect above fetches the answer.
   * @param {string} text The question.
   */
  function ask(text) {
    if (isTyping) return; // one question at a time
    logQuestion(text);
    setMessages([...messages, { from: 'user', text, sentAt: Date.now() }]);
    setIsTyping(true);
  }

  /**
   * Asks a question from Welcome: always starts a fresh chat, then goes to /chat.
   * @param {string} text The question.
   * @param {string} [objectId] The museum object it's about (objects.json), shown with the question.
   */
  function startChat(text, objectId) {
    if (isTyping) return; // a late reply from an old chat would land in this one
    logQuestion(text);
    withPageTransition(() => {
      setMessages([{ from: 'user', text, ...(objectId && { object: objectId }), sentAt: Date.now() }]);
      setAnimateFrom(0);
      setIsTyping(true);
      navigate('/chat');
    });
  }

  /**
   * Takes the last question back so it can be fixed: it and any reply after it leave the chat (a reply still coming is
   * dropped), and its text goes back in the message box. Taking back the only question returns to Welcome.
   */
  function editLastQuestion() {
    const lastQuestion = messages.findLastIndex((message) => message.from === 'user');
    if (lastQuestion < 0) return;
    const { text } = messages[lastQuestion];
    if (debugOn) addLog('page', `Took back "${text}" to edit it`);
    setMessages(messages.slice(0, lastQuestion));
    setIsTyping(false); // the reply effect's cleanup drops the pending answer
    setAnimateFrom(lastQuestion);
    setDraft((before) => ({ text, version: before.version + 1 }));
  }

  /**
   * Turns Debug mode on or off; the log is kept, but nothing is added while it's off.
   * @param {boolean} on The new value.
   */
  function changeDebugMode(on) {
    setDebugMode(on);
    if (on) addLog('page', 'Debug mode on');
  }

  /** Empties the debug log. */
  function clearDebugLog() {
    setDebugLog([]);
  }

  /** Shows Settings over this page. */
  function openSettings() {
    if (debugOn) addLog('page', 'Opened Settings');
    withPageTransition(() => setShowSettings(true));
  }

  /** Hides Settings. Messages live here, so the chat is kept, and those already shown don't animate again. */
  function closeSettings() {
    if (debugOn) addLog('page', 'Closed Settings');
    withPageTransition(() => {
      setAnimateFrom(messages.length);
      setShowSettings(false);
    });
  }

  /**
   * Switches dark mode, fading the colours across (theme-fade in theme.css) rather than snapping.
   * @param {boolean} value Whether dark mode is on.
   */
  function handleDarkModeChange(value) {
    document.documentElement.classList.add('theme-fade');
    setDarkMode(value);
  }

  /** Clears the chat and goes back to Welcome. Blocked while a reply is coming. */
  function startNewChat() {
    if (isTyping) return; // a late reply would land in the new chat
    if (debugOn) addLog('page', 'Started a new chat');
    withPageTransition(() => {
      setMessages([]);
      setAnimateFrom(0);
      navigate('/');
    });
  }

  // The page's own state, for the debug panel's status rows.
  const debugRows = [
    ['AI if needed', aiInUse],
    ['Student mode', studentMode ? 'On' : 'Off'],
    ['Debate mode', debateMode ? (aiAvailable ? 'On' : 'On, but no AI') : 'Off'],
    ['Plain words', plainWords ? (aiAvailable ? 'On' : 'On, but no AI') : 'Off'],
    ['Messages in this chat', String(messages.length)],
    ['Waiting for a reply', isTyping ? 'Yes' : 'No'],
    ['Read replies aloud', autoRead ? 'On' : 'Off'],
    ['Pronunciation notes', showPronunciations ? 'On' : 'Off'],
  ];

  if (showSettings) {
    return (
      <SettingsPage
        reduceMotion={reduceMotion}
        onReduceMotionChange={setReduceMotion}
        darkMode={darkMode}
        onDarkModeChange={handleDarkModeChange}
        lowDetail={lowDetail}
        onLowDetailChange={setLowDetail}
        readableFont={readableFont}
        onReadableFontChange={setReadableFont}
        highContrast={highContrast}
        onHighContrastChange={setHighContrast}
        textSize={textSize}
        onTextSizeChange={setTextSize}
        studentMode={studentMode}
        onStudentModeChange={setStudentMode}
        debateMode={debateMode}
        onDebateModeChange={setDebateMode}
        plainWords={plainWords}
        onPlainWordsChange={setPlainWords}
        aiAvailable={aiAvailable}
        moment={moment}
        onMomentChange={setMoment}
        autoRead={autoRead}
        onAutoReadChange={setAutoRead}
        showTimestamps={showTimestamps}
        onShowTimestampsChange={setShowTimestamps}
        showPronunciations={showPronunciations}
        onShowPronunciationsChange={setShowPronunciations}
        aiModel={aiModel}
        onAiModelChange={changeAiModel}
        apiKey={apiKey}
        onApiKeyChange={setApiKey}
        aiLite={aiLite}
        onAiLiteChange={setAiLite}
        builtInAis={builtInAis}
        useSiteKey={useSiteKey}
        onUseSiteKeyChange={changeUseSiteKey}
        debugAllowed={debugAllowed}
        debugMode={debugMode}
        onDebugModeChange={changeDebugMode}
        debugLog={debugLog}
        onClearDebugLog={clearDebugLog}
        onDebugLog={addLog}
        debugRows={debugRows}
        onBack={closeSettings}
      />
    );
  }

  const welcomePage = <WelcomePage onAsk={startChat} onSettings={openSettings} studentMode={studentMode} draft={draft} />;
  // Nothing to show on the chat page without a chat, so it sends you to Welcome.
  const chatPage = hasChat ? (
    <ChatPage
      messages={messages}
      isTyping={isTyping}
      animateFrom={animateFrom}
      onSend={ask}
      onEdit={editLastQuestion}
      draft={draft}
      onBack={startNewChat}
      onSettings={openSettings}
      studentMode={studentMode}
      moment={aiAvailable ? moment : 'any'}
      showTimestamps={showTimestamps}
      showPronunciations={showPronunciations}
      autoRead={autoRead}
      debugMode={debugOn}
    />
  ) : (
    <Navigate to="/" replace />
  );

  return (
    <Routes>
      <Route path="/" element={welcomePage} />
      <Route path="/chat" element={chatPage} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
