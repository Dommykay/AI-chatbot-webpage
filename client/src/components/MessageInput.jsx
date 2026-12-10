import { useState } from 'react';
import pigeonImg from '../assets/send-pigeon.png';
import './components.css';

/**
 * Text box with the Send button (the pigeon plus the word, so it's clear without the picture). Clears itself after sending.
 * @param {object} props
 * @param {(text: string) => void} [props.onSend] Called with the trimmed message; never with an empty one.
 * @param {boolean} [props.disabled=false] The user can keep typing but cannot send.
 * @param {string} [props.placeholder='Ask your questions…'] Hint shown in the empty box.
 * @returns {JSX.Element}
 */
export default function MessageInput({ onSend, disabled = false, placeholder = 'Ask your questions…' }) {
  const [text, setText] = useState('');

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
      />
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
