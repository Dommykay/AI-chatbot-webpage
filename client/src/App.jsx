import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router';
import { ChatPage, SettingsPage, WelcomePage } from './components';
import { getReply } from './chatApi.js';

// Saved in sessionStorage (this tab only) so reloading keeps the chat and settings.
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

  const hasChat = messages.length > 0;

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

  /**
   * Asks a question from the chat page; the reply effect above fetches the answer.
   * @param {string} text The question.
   */
  function ask(text) {
    if (isTyping) return; // one question at a time
    setMessages([...messages, { from: 'user', text }]);
    setIsTyping(true);
  }

  /**
   * Asks a question from Welcome: always starts a fresh chat, then goes to /chat.
   * @param {string} text The question.
   */
  function startChat(text) {
    if (isTyping) return; // a late reply from an old chat would land in this one
    setMessages([{ from: 'user', text }]);
    setAnimateFrom(0);
    setIsTyping(true);
    navigate('/chat');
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
    setMessages([]);
    setAnimateFrom(0);
    navigate('/');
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

  const welcomePage = <WelcomePage onAsk={startChat} onSettings={openSettings} />;
  // Nothing to show on the chat page without a chat, so it sends you to Welcome.
  const chatPage = hasChat ? (
    <ChatPage
      messages={messages}
      isTyping={isTyping}
      animateFrom={animateFrom}
      onSend={ask}
      onBack={startNewChat}
      onSettings={openSettings}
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
