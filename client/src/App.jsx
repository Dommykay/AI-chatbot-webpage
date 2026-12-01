import { useEffect, useState } from 'react';
import { ChatPage, SettingsPage, WelcomePage } from './components';
import { getReply } from './chatApi.js';

// Welcome and Chat are separate pages served by Express, so anything shared between them lives in sessionStorage (this tab only).
const CHAT_KEY = 'chat';
const MOTION_KEY = 'reduceMotion';
const DARK_KEY = 'darkMode';

/**
 * Reads the chat saved for this tab.
 * @returns {import('./chatApi.js').Message[]} The saved chat, or an empty one.
 */
function loadMessages() {
  return JSON.parse(sessionStorage.getItem(CHAT_KEY) || '[]');
}

/**
 * Reads an on/off setting saved for this tab, falling back to the device's own setting.
 * @param {string} key sessionStorage key.
 * @param {string} deviceQuery Media query for the device's setting, used until the user picks one.
 * @returns {boolean}
 */
function loadSetting(key, deviceQuery) {
  const saved = sessionStorage.getItem(key);
  if (saved !== null) return saved === 'true';
  return window.matchMedia(deviceQuery).matches;
}

/**
 * Owns all state and picks what to show: the given page, or Settings over it.
 * @param {object} props
 * @param {'welcome' | 'chat'} props.page Which HTML page this is (index.html or chat.html).
 * @returns {JSX.Element | null}
 */
export default function App({ page }) {
  const [messages, setMessages] = useState(loadMessages);
  // A chat ending in a question is still waiting for its reply: we just came from Welcome, or reloaded mid-reply.
  const [isTyping, setIsTyping] = useState(() => page === 'chat' && loadMessages().at(-1)?.from === 'user');
  // Settings is a sub-page shown over this page; it has no URL of its own, so reloading just returns to this page.
  const [showSettings, setShowSettings] = useState(false);
  // Messages before this index were already on screen, so they don't replay their entry animation.
  const [animateFrom, setAnimateFrom] = useState(0);
  // Starts from the device's "reduce motion" setting; the class switches off every animation.
  const [reduceMotion, setReduceMotion] = useState(() =>
    loadSetting(MOTION_KEY, '(prefers-reduced-motion: reduce)'),
  );
  // Starts from the device's dark mode; switches the colours in theme.css.
  const [darkMode, setDarkMode] = useState(() => loadSetting(DARK_KEY, '(prefers-color-scheme: dark)'));

  const hasChat = messages.length > 0;
  const shouldLeaveChat = page === 'chat' && !hasChat;

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
    sessionStorage.setItem(MOTION_KEY, reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    sessionStorage.setItem(DARK_KEY, darkMode);
  }, [darkMode]);

  useEffect(() => {
    sessionStorage.setItem(CHAT_KEY, JSON.stringify(messages));
  }, [messages]);

  // The only place a reply is fetched: runs whenever a question is waiting.
  useEffect(() => {
    if (!isTyping) return;
    getReply(messages).then((reply) => {
      setMessages((prev) => [...prev, { from: 'bot', text: reply }]);
      setIsTyping(false);
    });
  }, [isTyping, messages]);

  // Nothing to show on the chat page without a chat.
  useEffect(() => {
    if (shouldLeaveChat) window.location.replace('/');
  }, [shouldLeaveChat]);

  /**
   * Asks a question. On Welcome it starts a new chat and loads /chat; on Chat it waits for the reply.
   * @param {string} text The question.
   */
  function ask(text) {
    if (isTyping) return; // one question at a time
    if (page === 'welcome') {
      // Welcome always starts a fresh chat; the chat page picks up the question and fetches the reply.
      sessionStorage.setItem(CHAT_KEY, JSON.stringify([{ from: 'user', text }]));
      window.location.assign('/chat');
      return;
    }
    setMessages([...messages, { from: 'user', text }]);
    setIsTyping(true);
  }

  /** Shows Settings over this page. */
  function openSettings() {
    setShowSettings(true);
  }

  /** Hides Settings. Messages live here, so the chat is kept, and those already shown don't animate again. */
  function closeSettings() {
    setAnimateFrom(messages.length);
    setShowSettings(false);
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
    sessionStorage.removeItem(CHAT_KEY);
    window.location.assign('/');
  }

  if (showSettings) {
    return (
      <SettingsPage
        reduceMotion={reduceMotion}
        onReduceMotionChange={setReduceMotion}
        darkMode={darkMode}
        onDarkModeChange={handleDarkModeChange}
        onBack={closeSettings}
      />
    );
  }
  if (page === 'welcome') return <WelcomePage onAsk={ask} onSettings={openSettings} />;
  if (shouldLeaveChat) return null;
  return (
    <ChatPage
      messages={messages}
      isTyping={isTyping}
      animateFrom={animateFrom}
      onSend={ask}
      onBack={startNewChat}
      onSettings={openSettings}
    />
  );
}
