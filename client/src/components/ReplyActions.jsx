import { useEffect, useState } from 'react';
import { plainText } from './plainText.js';
import './components.css';

/** How long "Copied" shows before the button says "Copy" again. */
const COPIED_FOR_MS = 2000;

/**
 * Labelled buttons under one of Alexander's replies (e.g. Copy), so a line can be reused without selecting text.
 * @param {object} props
 * @param {string} props.text The reply, which may use **bold** and *italic*; the marks are left out when copied.
 * @returns {JSX.Element}
 */
export default function ReplyActions({ text }) {
  const [copied, setCopied] = useState(false);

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

  const copyLabel = copied ? 'Copied' : 'Copy';

  return (
    <div className="reply-actions">
      <button type="button" className="reply-actions__button" onClick={copy} title="Copy this reply as plain text">
        {copyLabel}
      </button>
      <span className="visually-hidden" role="status">{copied ? 'Reply copied' : ''}</span>
    </div>
  );
}
