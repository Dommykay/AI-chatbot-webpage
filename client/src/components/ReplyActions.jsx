import { useEffect, useRef, useState } from 'react';
import { plainText } from './plainText.js';
import './components.css';

/** How long "Copied" shows before the button says "Copy" again. */
const COPIED_FOR_MS = 2000;

/**
 * Whether this browser can read text aloud by itself (no outside service), so Listen is only offered where it works.
 * @returns {boolean}
 */
function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/**
 * Labelled buttons under one of Alexander's replies: Listen reads it aloud with the browser's own voice, Copy copies it,
 * so a reply can be heard or reused without reading or selecting it.
 * @param {object} props
 * @param {string} props.text The reply, which may use **bold** and *italic*; the marks are left out when copied.
 * @param {() => void} [props.onSimpler] Asks for this reply again in plain, short words; without it, no Simpler button.
 * @returns {JSX.Element}
 */
export default function ReplyActions({ text, onSimpler }) {
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  // The reading in progress, so leaving the page can stop it. Never shown.
  const utterance = useRef(null);

  // Stop reading if the reply leaves the screen (new chat, Settings opened).
  useEffect(() => () => {
    if (utterance.current) window.speechSynthesis.cancel();
  }, []);

  // "Copied" goes back to "Copy" after a moment, so the button can be used again.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FOR_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  /** Copies the reply as plain text and says so. */
  async function copy() {
    try {
      await navigator.clipboard.writeText(plainText(text));
      setCopied(true);
    } catch {
      // The browser refused (no permission, or not a secure page); the text can still be selected by hand.
    }
  }

  /** Reads the reply aloud, or stops if it is already reading. Starting one reply stops any other. */
  function toggleListen() {
    window.speechSynthesis.cancel();
    if (speaking) return; // cancel() ends it, and onend resets the button
    const reading = new window.SpeechSynthesisUtterance(plainText(text));
    reading.onend = reading.onerror = () => {
      utterance.current = null;
      setSpeaking(false);
    };
    utterance.current = reading;
    window.speechSynthesis.speak(reading);
    setSpeaking(true);
  }

  const copyLabel = copied ? 'Copied' : 'Copy';
  const listenLabel = speaking ? 'Stop' : 'Listen';
  const listenHint = speaking ? 'Stop reading this reply aloud' : 'Read this reply aloud';
  const showListen = canSpeak();

  return (
    <div className="reply-actions">
      {showListen && (
        <button type="button" className="reply-actions__button" onClick={toggleListen} title={listenHint} aria-pressed={speaking}>
          {listenLabel}
        </button>
      )}
      {onSimpler && (
        <button type="button" className="reply-actions__button" onClick={onSimpler} title="Ask Alexander to say this again in plain, short words">
          Simpler
        </button>
      )}
      <button type="button" className="reply-actions__button" onClick={copy} title="Copy this reply as plain text">
        {copyLabel}
      </button>
      <span className="visually-hidden" role="status">{copied ? 'Reply copied' : ''}</span>
    </div>
  );
}
