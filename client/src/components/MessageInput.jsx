import { useEffect, useRef, useState } from 'react';
import pigeonImg from '../assets/send-pigeon.png';
import micIcon from '../assets/microphone.svg';
import '../styles/components.css';

/**
 * The browser's own speech-to-text, if it has one (Chrome and Safari call it webkitSpeechRecognition).
 * @returns {(new () => any) | undefined}
 */
function speechRecognition() {
  return window.SpeechRecognition || window.webkitSpeechRecognition;
}

/**
 * Text box with the Send button (the pigeon plus the word, so it's clear without the picture). Clears itself after sending.
 * @param {object} props
 * @param {(text: string) => void} [props.onSend] Called with the trimmed message; never with an empty one.
 * @param {boolean} [props.disabled=false] The user can keep typing but cannot send.
 * @param {string} [props.placeholder='Ask your questions…'] Hint shown in the empty box.
 * @param {string} [props.initialText=''] Text the box starts with (a question taken back to edit). Give the box a new `key`
 *   to start it again with new text.
 * Where the browser can turn speech into text, a Speak button fills the box from the microphone (hidden on touch
 * screens, whose keyboards dictate already; components.css); the visitor still
 * presses Send, so nothing is sent by mistake.
 * @returns {JSX.Element}
 */
export default function MessageInput({ onSend, disabled = false, placeholder = 'Ask your questions…', initialText = '' }) {
  const [text, setText] = useState(initialText);
  const [listening, setListening] = useState(false);
  // The speech-to-text session while listening, so Stop and leaving the page can end it. Never shown.
  const recognition = useRef(null);
  const canListen = Boolean(speechRecognition());

  // Stop listening if the box leaves the screen.
  useEffect(() => () => recognition.current?.abort(), []);

  /**
   * Keeps the typed text in state.
   * @param {import('react').ChangeEvent<HTMLInputElement>} event
   */
  function handleChange(event) {
    setText(event.target.value);
  }

  /**
   * Sends the message unless it's empty or sending is locked.
   * @param {import('react').FormEvent<HTMLFormElement>} event
   */
  function handleSubmit(event) {
    event.preventDefault();
    const message = text.trim();
    if (!message || disabled) return;
    onSend?.(message);
    setText('');
  }

  /** Starts filling the box from the microphone, or stops if already listening. */
  function toggleListening() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Recognition = speechRecognition();
    const session = new Recognition();
    session.lang = navigator.language || 'en-GB';
    session.interimResults = true;
    // Whatever was typed stays; the words heard go after it, updating as the browser hears more.
    const typed = text.trim();
    session.onresult = (event) => {
      const heard = Array.from(event.results, (result) => result[0].transcript).join('');
      setText(typed ? `${typed} ${heard}` : heard);
    };
    session.onend = session.onerror = () => {
      recognition.current = null;
      setListening(false);
    };
    recognition.current = session;
    session.start();
    setListening(true);
  }

  const speakLabel = listening ? 'Stop' : 'Speak';
  const speakHint = listening ? 'Stop listening' : 'Say your question instead of typing it (you still press Send)';

  // Hovering the button says why it's locked while Alexander replies.
  const sendHint = disabled ? 'Wait for Alexander to finish replying' : 'Send message';

  return (
    <form className="message-input" onSubmit={handleSubmit}>
      <input
        className="message-input__field"
        value={text}
        onChange={handleChange}
        placeholder={placeholder}
        aria-label="Message"
        autoFocus={Boolean(initialText)}
      />
      {canListen && (
        <button
          type="button"
          className="message-input__speak"
          onClick={toggleListening}
          title={speakHint}
          aria-pressed={listening}
          aria-label={speakLabel}
        >
          <img src={micIcon} alt="" />
        </button>
      )}
      <button
        type="submit"
        className="message-input__send"
        aria-label="Send message"
        title={sendHint}
        disabled={disabled}
      >
        <img src={pigeonImg} alt="" />
        <span className="message-input__send-label">Send</span>
      </button>
    </form>
  );
}
