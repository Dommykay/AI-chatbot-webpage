import { useLayoutEffect, useRef } from 'react';
import { reduceMotion } from './motion.js';
import RichText from './RichText.jsx';
import ChatEmbed from './ChatEmbed.jsx';
import SuggestionButton from './SuggestionButton.jsx';
import ReplyActions from './ReplyActions.jsx';
import ToolButton from './ToolButton.jsx';
import editIcon from '../assets/edit.svg';
import AccountsPanel from './AccountsPanel.jsx';
import ObjectCard from './ObjectCard.jsx';
import './components.css';

/**
 * What each fact status says under a Student mode reply, and the longer hover text. Small talk ('conversation') gets none.
 * @type {Record<string, { label: string, hint: string }>}
 */
const FACT_LABELS = {
  historical_record: { label: 'Recorded by the ancient writers', hint: 'The sources listed below record this' },
  uncertain_or_disputed: { label: 'Disputed or uncertain', hint: 'The ancient writers disagree, or say very little, about this' },
  not_recorded: { label: 'Not in the ancient sources', hint: 'Nothing the ancient writers left us covers this' },
};

/**
 * One chat bubble. When `typing` flips to false on the same element, the bubble grows
 * from the dots' size to the message's size.
 * @param {object} props
 * @param {'user' | 'bot'} props.from "user" is blue on the right; "bot" is a card on the left with the author's name.
 * @param {string} [props.author='Alexander'] Name shown above bot bubbles and read out while typing.
 * @param {boolean} [props.typing=false] Show three bouncing dots instead of the text.
 * @param {boolean} [props.still=false] Skip the entry animation (the bubble was already on screen before).
 * @param {string[]} [props.sources=[]] Citations shown under a bot reply (Student mode).
 * @param {import('../chatApi.js').FactStatus} [props.factStatus] How well the sources back a reply (Student mode), shown as a label.
 * @param {import('../chatApi.js').Accounts} [props.accounts] Each ancient writer's version of a disputed event (Student mode),
 *   offered side by side.
 * @param {import('../museumObjects.js').MuseumObject} [props.museumObject] The museum object a question was asked about, pictured with it.
 * @param {import('../pronunciations.js').Pronunciation[]} [props.names=[]] Hard names first used here, with how to say them.
 * @param {import('../chatApi.js').Embed | null} [props.embed=null] Audio or video shown under a bot reply.
 * @param {string[]} [props.topics=[]] Topic questions offered as buttons inside a bot reply.
 * @param {(question: string) => void} [props.onTopic] Called with the topic question the user picks.
 * @param {string} [props.origin] Where a reply came from (Debug mode), shown small under it.
 * @param {boolean} [props.actions=false] On a bot reply: Listen and Copy beside the time (shown on hover).
 * @param {boolean} [props.readAloud=false] With actions: start reading the reply aloud as it appears.
 * @param {string} [props.replyText] The whole reply, when this bubble is only its last part; Copy uses it. Defaults to `children`.
 * @param {() => void} [props.onSimpler] On Alexander's latest reply: shows a Simpler button asking for it in plain words.
 * @param {() => void} [props.onEdit] On the visitor's last question: an Edit button beside the time (shown on hover)
 *   that takes it back to fix.
 * @param {boolean} [props.continued=false] A later part of a split reply: no author name, and it fades in after the one before.
 * @param {number} [props.part=0] Which part of a split reply this is, so each later part appears a moment after the last.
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
  factStatus,
  accounts,
  museumObject,
  names = [],
  embed = null,
  topics = [],
  onTopic,
  sentAt,
  origin,
  actions = false,
  readAloud = false,
  replyText,
  onEdit,
  onSimpler,
  continued = false,
  part = 0,
  children,
}) {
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
    // Keep the end of the chat in view every frame so the scroll moves with the grow. That's the last bubble in the
    // list, not this one: a split reply's later parts sit below it.
    let frame;
    const follow = () => {
      (el.parentElement?.lastElementChild ?? el).scrollIntoView({ block: 'nearest' });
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

  const stillClass = still ? `${baseClass} chat-message--still` : baseClass;
  const className = continued ? `${stillClass} chat-message--continued` : stillClass;
  // Later parts wait their turn: each fades in a moment after the one before (components.css).
  const partStyle = continued ? { '--part': part } : undefined;
  const showAuthor = from === 'bot' && !continued;
  const hasSources = sources.length > 0;
  const hasNames = names.length > 0;
  const fact = from === 'bot' ? FACT_LABELS[factStatus] : undefined;
  const factClass = `chat-message__fact chat-message__fact--${factStatus}`;
  const showActions = actions && from === 'bot';
  const hasTopics = topics.length > 0 && Boolean(onTopic);
  const sourcesText = `Sources: ${sources.join('; ')}`;
  const sentDate = sentAt ? new Date(sentAt) : null;
  const showFooter = showActions || Boolean(onEdit) || Boolean(sentDate);
  const showSimpler = showActions && Boolean(onSimpler);
  // The visitor's own clock and format (e.g. 14:05 or 2:05 PM).
  const sentTime = sentDate && sentDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  // Only Alexander's replies are formatted; what the user typed is shown exactly as typed.
  const body = from === 'bot' ? <RichText text={children} /> : children;

  return (
    <div ref={ref} className={className} style={partStyle}>
      {showAuthor && <span className="chat-message__author">{author}</span>}
      {museumObject && <ObjectCard object={museumObject} compact />}
      <p>{body}</p>
      {hasNames && (
        <ul className="chat-message__names" aria-label="How to say the names">
          {names.map((n) => (
            <li key={n.name}>
              <strong>{n.name}</strong> ({n.say}): {n.who}
            </li>
          ))}
        </ul>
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
      {fact && (
        <p className={factClass} title={fact.hint}>
          {fact.label}
        </p>
      )}
      {hasSources && (
        <p className="chat-message__sources">
          <RichText text={sourcesText} />
        </p>
      )}
      {accounts && <AccountsPanel accounts={accounts} />}
      {showSimpler && (
        <div className="reply-actions">
          <button type="button" className="reply-actions__button" onClick={onSimpler} title="Ask Alexander to say this again in plain, short words">
            Simpler
          </button>
        </div>
      )}
      {origin && <span className="chat-message__origin">{origin}</span>}
      {showFooter && (
        <div className="chat-message__footer">
          <div className="chat-message__tools">
            {showActions && <ReplyActions text={replyText ?? children} autoListen={readAloud} />}
            {onEdit && <ToolButton icon={editIcon} label="Edit" hint="Take this question back and change it" onClick={onEdit} />}
          </div>
          {sentDate && (
            <time className="chat-message__time" dateTime={sentDate.toISOString()}>
              {sentTime}
            </time>
          )}
        </div>
      )}
    </div>
  );
}
