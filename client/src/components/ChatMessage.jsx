import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { reduceMotion } from './motion.js';
import RichText from './RichText.jsx';
import ChatEmbed from './ChatEmbed.jsx';
import SuggestionButton from './SuggestionButton.jsx';
import './components.css';

/**
 * One chat bubble. When `typing` flips to false on the same element, the bubble grows
 * from the dots' size to the message's size.
 * @param {object} props
 * @param {'user' | 'bot'} props.from "user" is blue on the right; "bot" is a card on the left with the author's name.
 * @param {string} [props.author='Alexander'] Name shown above bot bubbles and read out while typing.
 * @param {boolean} [props.typing=false] Show three bouncing dots instead of the text.
 * @param {boolean} [props.still=false] Skip the entry animation (the bubble was already on screen before).
 * @param {string[]} [props.sources=[]] Citations shown under a bot reply (Student mode).
 * @param {import('../chatApi.js').Embed | null} [props.embed=null] Audio or video shown under a bot reply.
 * @param {string[]} [props.topics=[]] Topic questions offered as buttons inside a bot reply.
 * @param {(question: string) => void} [props.onTopic] Called with the topic question the user picks.
 * @param {string} [props.origin] Where a reply came from (Debug mode), shown small under it.
 * @param {number} [props.sentAt] When the message was sent (ms since 1970), shown as a time at the bottom; none if missing.
 * @param {string} [props.children] The message text; bot text may use **bold** and *italic*.
 * @returns {JSX.Element}
 */
export default function ChatMessage({
  from,
  author = 'Alexander',
  typing = false,
  still = false,
  sources = [],
  embed = null,
  topics = [],
  onTopic,
  sentAt,
  origin,
  children,
}) {
  const ref = useRef(null);
  const lastSize = useRef(null);
  const [copyStatus, setCopyStatus] = useState('');
  const copyStatusTimer = useRef(null);

  useEffect(() => () => clearTimeout(copyStatusTimer.current), []);

  useLayoutEffect(() => {
    const el = ref.current;
    const before = lastSize.current;
    const after = { width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px` };
    lastSize.current = after;
    if (!before || typing || reduceMotion()) return;

    const grow = el.animate(
      { width: [before.width, after.width], height: [before.height, after.height] },
      { duration: 300, easing: 'ease-out' },
    );
    // Keep the growing bubble's bottom in view every frame so the scroll moves with the grow.
    let frame;
    const follow = () => {
      el.scrollIntoView({ block: 'nearest' });
      frame = requestAnimationFrame(follow);
    };
    follow();
    grow.onfinish = grow.oncancel = () => cancelAnimationFrame(frame);
    return () => cancelAnimationFrame(frame);
  }, [typing]);

  const baseClass = `chat-message chat-message--${from}`;

  if (typing) {
    const typingClass = `${baseClass} chat-message--typing`;
    const typingLabel = `${author} is typing`;
    return (
      <div ref={ref} className={typingClass} role="status" aria-label={typingLabel}>
        <span className="typing-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </div>
    );
  }

  const className = still ? `${baseClass} chat-message--still` : baseClass;
  const showAuthor = from === 'bot';
  const hasSources = sources.length > 0;
  const hasTopics = topics.length > 0 && Boolean(onTopic);
  const canCopy = from === 'bot' && typeof children === 'string';
  const sourcesText = `Sources: ${sources.join('; ')}`;
  const sentDate = sentAt ? new Date(sentAt) : null;
  // The visitor's own clock and format (e.g. 14:05 or 2:05 PM).
  const sentTime = sentDate && sentDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  // Only Alexander's replies are formatted; what the user typed is shown exactly as typed.
  const body = from === 'bot' ? <RichText text={children} /> : children;

  /** Copies the reply without its presentation-only formatting markers. */
  async function copyReply() {
    let status = 'Copied';
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard API is unavailable');
      const plainText = children.replace(/\*\*([^*]+)\*\*|\*([^*]+)\*/g, '$1$2');
      await navigator.clipboard.writeText(plainText);
    } catch (error) {
      console.error('Failed to copy chat reply.', error);
      status = 'Copy failed';
    }

    setCopyStatus(status);
    clearTimeout(copyStatusTimer.current);
    copyStatusTimer.current = setTimeout(() => setCopyStatus(''), 2000);
  }

  return (
    <div ref={ref} className={className}>
      {showAuthor && <span className="chat-message__author">{author}</span>}
      <p>{body}</p>
      {canCopy && (
        <div className="chat-message__actions">
          <button type="button" className="chat-message__copy" aria-label="Copy reply" onClick={copyReply}>
            Copy
          </button>
          <span className="chat-message__copy-status" role="status" aria-live="polite" aria-atomic="true">
            {copyStatus}
          </span>
        </div>
      )}
      {embed && <ChatEmbed embed={embed} />}
      {hasTopics && (
        <div className="chat-message__topics">
          {topics.map((topic, i) => (
            <SuggestionButton key={topic} number={i + 1} onClick={() => onTopic(topic)}>
              {topic}
            </SuggestionButton>
          ))}
        </div>
      )}
      {hasSources && (
        <p className="chat-message__sources">
          <RichText text={sourcesText} />
        </p>
      )}
      {origin && <span className="chat-message__origin">{origin}</span>}
      {sentDate && (
        <time className="chat-message__time" dateTime={sentDate.toISOString()}>
          {sentTime}
        </time>
      )}
    </div>
  );
}
