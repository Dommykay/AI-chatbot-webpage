import { useLayoutEffect, useRef } from 'react';
import { reduceMotion } from './motion.js';
import './components.css';

/**
 * One chat bubble. When `typing` flips to false on the same element, the bubble grows
 * from the dots' size to the message's size.
 * @param {object} props
 * @param {'user' | 'bot'} props.from "user" is blue on the right; "bot" is a card on the left with the author's name.
 * @param {string} [props.author='Alexander'] Name shown above bot bubbles and read out while typing.
 * @param {boolean} [props.typing=false] Show three bouncing dots instead of the text.
 * @param {boolean} [props.still=false] Skip the entry animation (the bubble was already on screen before).
 * @param {import('react').ReactNode} [props.children] The message text.
 * @returns {JSX.Element}
 */
export default function ChatMessage({ from, author = 'Alexander', typing = false, still = false, children }) {
  const ref = useRef(null);
  const lastSize = useRef(null);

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

  return (
    <div ref={ref} className={className}>
      {showAuthor && <span className="chat-message__author">{author}</span>}
      <p>{children}</p>
    </div>
  );
}
