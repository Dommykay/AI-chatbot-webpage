import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { plainText } from './plainText.js';
import { canSpeak } from './speech.js';
import ToolButton from './ToolButton.jsx';
import speakerIcon from '../assets/speaker.svg';
import stopIcon from '../assets/stop.svg';
import copyIcon from '../assets/copy.svg';
import checkIcon from '../assets/check.svg';
import './components.css';

/** How long "Copied" shows before the button says "Copy" again. */
const COPIED_FOR_MS = 2000;

/**
 * Icon buttons in the footer of one of Alexander's replies, beside the time: Listen reads it aloud with the browser's
 * own voice, Copy copies it, so a reply can be heard or reused without reading or selecting it.
 * @param {object} props
 * @param {string} props.text The reply, which may use **bold** and *italic*; the marks are left out when copied.
 * @param {boolean} [props.autoListen=false] Start reading it aloud as soon as it appears (Settings → Read replies aloud).
 * @returns {JSX.Element}
 */
export default function ReplyActions({ text, autoListen = false }) {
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
    read();
  }

  /** Starts reading the reply aloud with the browser's voice; the Listen button turns into Stop until it ends. */
  function read() {
    const reading = new window.SpeechSynthesisUtterance(plainText(text));
    reading.onend = reading.onerror = () => {
      utterance.current = null;
      setSpeaking(false);
    };
    utterance.current = reading;
    window.speechSynthesis.speak(reading);
    setSpeaking(true);
  }

  /** Reads a newly arrived reply aloud, stopping any other reading first. */
  const readOnArrival = useEffectEvent(() => {
    window.speechSynthesis.cancel();
    read();
  });

  // Read replies aloud: a new reply starts reading by itself, once, when it appears.
  useEffect(() => {
    if (autoListen && canSpeak()) readOnArrival();
  }, [autoListen]);

  const copyLabel = copied ? 'Copied' : 'Copy';
  const listenLabel = speaking ? 'Stop' : 'Listen';
  const listenHint = speaking ? 'Stop reading this reply aloud' : 'Read this reply aloud';
  const showListen = canSpeak();

  const listenIcon = speaking ? stopIcon : speakerIcon;
  const copyIconShown = copied ? checkIcon : copyIcon;

  return (
    <>
      {showListen && (
        <ToolButton icon={listenIcon} label={listenLabel} hint={listenHint} onClick={toggleListen} pressed={speaking} />
      )}
      <ToolButton icon={copyIconShown} label={copyLabel} hint="Copy this reply as plain text" onClick={copy} />
      <span className="visually-hidden" role="status">{copied ? 'Reply copied' : ''}</span>
    </>
  );
}
