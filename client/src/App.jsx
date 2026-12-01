import { useEffect, useState } from 'react';
import { ChatPage, SettingsPage, WelcomePage } from './components';
import { getReply } from './chatApi.js';

// Welcome and Chat are separate pages served by Express, so anything shared between them lives in sessionStorage (this tab only).
const CHAT_KEY = 'chat';
const MOTION_KEY = 'reduceMotion';

function loadMessages() {
  return JSON.parse(sessionStorage.getItem(CHAT_KEY) || '[]');
}

function loadReduceMotion() {
  const saved = sessionStorage.getItem(MOTION_KEY);
  if (saved !== null) return saved === 'true';
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// page: 'welcome' or 'chat'.
export default function App({ page }) {
  const [messages, setMessages] = useState(loadMessages);
  // A chat ending in a question is still waiting for its reply: we just came from Welcome, or reloaded mid-reply.
  const [isTyping, setIsTyping] = useState(() => page === 'chat' && loadMessages().at(-1)?.from === 'user');
  // Settings is a sub-page shown over this page; it has no URL of its own, so reloading just returns to this page.
  const [showSettings, setShowSettings] = useState(false);
  // Messages before this index were already on screen, so they don't replay their entry animation.
  const [animateFrom, setAnimateFrom] = useState(0);
  // Starts from the device's "reduce motion" setting; the class switches off every animation.
  const [reduceMotion, setReduceMotion] = useState(loadReduceMotion);

  const hasChat = messages.length > 0;
  const shouldLeaveChat = page === 'chat' && !hasChat;

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
    sessionStorage.setItem(MOTION_KEY, reduceMotion);
  }, [reduceMotion]);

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

  function openSettings() {
    setShowSettings(true);
  }

  // Messages live here, so leaving for settings and coming back keeps the chat.
  function closeSettings() {
    setAnimateFrom(messages.length);
    setShowSettings(false);
  }

  function startNewChat() {
    if (isTyping) return; // a late reply would land in the new chat
    sessionStorage.removeItem(CHAT_KEY);
    window.location.assign('/');
  }

  if (showSettings) {
    return (
      <SettingsPage reduceMotion={reduceMotion} onReduceMotionChange={setReduceMotion} onBack={closeSettings} />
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
