import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router';
import { ChatPage, SettingsPage, WelcomePage } from './components';
import { getReply } from './chatApi.js';

export default function App() {
  const [messages, setMessages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const navigate = useNavigate();
  // Settings is a sub-page shown over whichever page is open; it has no URL of its own, so reloading just returns to that page.
  const [showSettings, setShowSettings] = useState(false);
  // Messages before this index were already on screen, so they don't replay their entry animation.
  const [animateFrom, setAnimateFrom] = useState(0);
  // Starts from the device's "reduce motion" setting; the class switches off every animation.
  const [reduceMotion, setReduceMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  async function ask(text) {
    if (isTyping) return; // one question at a time
    const withQuestion = [...messages, { from: 'user', text }];
    setMessages(withQuestion);
    navigate('/chat');
    setIsTyping(true);
    try {
      const reply = await getReply(withQuestion);
      setMessages((prev) => [...prev, { from: 'bot', text: reply }]);
    } finally {
      setIsTyping(false); // unlock even if the request fails
    }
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
    setMessages([]);
    setAnimateFrom(0);
    navigate('/');
  }

  const hasChat = messages.length > 0;
  const settingsPage = (
    <SettingsPage reduceMotion={reduceMotion} onReduceMotionChange={setReduceMotion} onBack={closeSettings} />
  );
  const welcomePage = <WelcomePage onAsk={ask} onSettings={openSettings} />;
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
      <Route path="/" element={showSettings ? settingsPage : welcomePage} />
      <Route path="/chat" element={showSettings ? settingsPage : chatPage} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
