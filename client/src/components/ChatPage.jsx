import { useEffect, useRef, useState } from 'react';
import TempleLayout from './TempleLayout.jsx';
import BackButton from './BackButton.jsx';
import ChatMessage from './ChatMessage.jsx';
import MessageInput from './MessageInput.jsx';
import Disclaimer from './Disclaimer.jsx';
import { reduceMotion } from './motion.js';
import useOverflow from './useOverflow.js';
import { plainText } from './plainText.js';
import { firstMentions } from '../pronunciations.js';
import MOMENTS from '../moments.json';
import { pickTopics } from '../suggestTopics.js';
import { findObject } from '../museumObjects.js';
import SuggestionButton from './SuggestionButton.jsx';
import './components.css';

/** How long the chat must sit quiet before a topic button is offered by the message box. */
export const IDLE_MS = 3 * 60 * 1000;

/**
 * Conversation screen: back button, scrolling message list and message box.
 * @param {object} props
 * @param {import('../chatApi.js').Message[]} props.messages The conversation, oldest first.
 * @param {boolean} props.isTyping True while waiting for the bot; shows the typing dots and blocks sending.
 * @param {number} [props.animateFrom=0] Messages before this index were already shown, so they appear without animating.
 * @param {(text: string) => void} props.onSend Called with the user's trimmed message.
 * @param {() => void} [props.onSimpler] Called by Simpler on Alexander's latest reply; without it (no AI), no Simpler button.
 * @param {() => void} [props.onEdit] Called by Edit on the last question, to take it back and fix it.
 * @param {{ text: string, version: number }} [props.draft] A question taken back to edit, put back in the box.
 * @param {() => void} props.onBack Called by the back button (starts a new chat).
 * @param {() => void} props.onSettings Called by the gear button.
 * @param {boolean} [props.studentMode=false] Whether Student mode is on. Citations only show while it is.
 * @param {string} [props.moment='any'] The moment in his life Alexander speaks from (moments.json), named above the chat.
 * @param {boolean} [props.showTimestamps=true] Whether each bubble shows when it was sent.
 * @param {boolean} [props.autoRead=false] Read each new reply aloud as it arrives (not ones already shown).
 * @param {boolean} [props.debugMode=false] Whether Alexander's bubbles say where they came from (recorded in Debug mode).
 * @returns {JSX.Element}
 */
export default function ChatPage({
  messages,
  isTyping,
  animateFrom = 0,
  onSend,
  onEdit,
  onSimpler,
  draft = { text: '', version: 0 },
  onBack,
  onSettings,
  studentMode = false,
  moment = 'any',
  showTimestamps = true,
  autoRead = false,
  debugMode = false,
}) {
  const listRef = useRef(null);
  // A topic offered after the chat sits quiet, and how many messages there were then: it hides once the chat moves on.
  const [idleTopic, setIdleTopic] = useState(null);
  const hasScrolled = useRef(false);
  // Whether the chat is too long to fit, so the list scrolls; both edges then fade, and stay faded
  // while scrolling (switching each edge on and off as you scroll flickered on small screens).
  const [overflows, updateOverflow] = useOverflow(listRef);
  // The typing bubble sits in the same list at the index the reply will take, so React
  // reuses that element for the reply and it can grow from the dots into the message.
  const shown = isTyping ? [...messages, { from: 'bot', typing: true }] : messages;
  /**
   * One message as its bubbles: a split reply becomes one bubble per part, and only the last carries the extras
   * (citations, media, buttons, time). The author's name shows only on the first.
   * @param {object} message The message, with its display settings already applied.
   * @returns {object[]} Its bubbles, in order.
   */
  function toBubbles(message) {
    const parts = message.parts?.length > 1 ? message.parts : [message.text];
    return parts.map((part, p) => {
      const isLast = p === parts.length - 1;
      const bubble = isLast ? { ...message } : { from: message.from, still: message.still, names: [] };
      const actions = isLast && message.from === 'bot';
      return { ...bubble, text: part, fullText: message.text, continued: p > 0, part: p, actions };
    });
  }

  // Replies answered in Student mode keep their citations and fact label, but they only show while Student mode is on.
  // "I didn't understand" gets no fact label: there's no claim to back.
  // How to say each hard name, the first time Alexander uses it.
  const names = firstMentions(messages);
  // Only the last question can be taken back: anything earlier already shaped the replies after it.
  const lastQuestion = messages.findLastIndex((message) => message.from === 'user');
  // Simpler is offered on the newest reply only, and not while the next one is coming.
  const lastReply = isTyping ? -1 : messages.findLastIndex((message) => message.from === 'bot');
  const messageBubbles = shown.map((message, i) => ({
    ...message,
    editable: i === lastQuestion && Boolean(onEdit),
    simplifiable: i === lastReply && Boolean(onSimpler),
    // Only the newest reply, and only if it just arrived: not ones already shown before Settings or a reload.
    readAloud: autoRead && message.from === 'bot' && !message.typing && i === messages.length - 1 && i >= animateFrom,
    names: names[i] || [],
    museumObject: findObject(message.object),
    still: i < animateFrom,
    sources: studentMode ? message.sources : [],
    factStatus: studentMode && message.understood !== false ? message.factStatus : undefined,
    accounts: studentMode ? message.accounts : undefined,
    sentAt: showTimestamps ? message.sentAt : undefined,
    origin: debugMode ? message.origin : undefined,
  }));
  const bubbles = messageBubbles.flatMap(toBubbles);

  // Glide to the newest message whenever one is added or the typing bubble appears.
  // The first scroll is instant so returning from settings doesn't glide down the whole chat. It also waits a frame:
  // App sets the text size and font on <html> after this page's effects run, which can make the chat taller.
  useEffect(() => {
    const list = listRef.current;
    const glide = hasScrolled.current && !reduceMotion();
    /** Scrolls the list to its end. */
    const toEnd = () => list.scrollTo({ top: list.scrollHeight, behavior: glide ? 'smooth' : 'instant' });
    if (hasScrolled.current) {
      toEnd();
      return undefined;
    }
    const frame = requestAnimationFrame(() => {
      toEnd();
      hasScrolled.current = true;
    });
    return () => cancelAnimationFrame(frame);
  }, [messages.length, isTyping]);

  // After a quiet spell, offer one topic by the box. Never sent by itself, and nothing moves or makes a sound.
  useEffect(() => {
    if (isTyping) return undefined;
    const timer = setTimeout(() => setIdleTopic({ topic: pickTopics(1)[0], at: messages.length }), IDLE_MS);
    return () => clearTimeout(timer);
  }, [messages.length, isTyping]);

  // useOverflow re-checks when the list changes size (window resized, settings closed). A chat growing long
  // enough to scroll is caught through onScroll, since the glide to the new message scrolls it.

  // Screen readers hear each new reply once, as it lands. Replies already shown (before opening Settings) aren't repeated.
  const latest = messages.at(-1);
  const newReply = latest?.from === 'bot' && messages.length > animateFrom;
  const announcement = newReply ? `Alexander says: ${plainText(latest.text)}` : '';

  const showIdleTopic = idleTopic && idleTopic.at === messages.length && !isTyping;

  // Which moment Alexander is speaking from, if not his whole life.
  const momentLabel = moment === 'any' ? '' : MOMENTS.find((entry) => entry.id === moment)?.label;

  const viewportClass = overflows ? 'chat__viewport chat__viewport--overflowing' : 'chat__viewport';
  // "Back" here throws the chat away, and does nothing while a reply is coming, so hovering it says which.
  const backHint = isTyping
    ? 'Wait for Alexander to finish replying before starting a new chat'
    : 'Start a new chat (this conversation will be cleared)';

  return (
    <TempleLayout onSettings={onSettings}>
      <section className="chat">
        <BackButton onClick={onBack} hint={backHint} />
        {momentLabel && <p className="chat__moment">Speaking to Alexander at: {momentLabel}</p>}

        <div className={viewportClass}>
          <div className="chat__messages" ref={listRef} onScroll={updateOverflow}>
            {bubbles.map((bubble, i) => (
              <ChatMessage
                key={i}
                from={bubble.from}
                typing={bubble.typing}
                still={bubble.still}
                sources={bubble.sources}
                factStatus={bubble.factStatus}
                accounts={bubble.accounts}
                names={bubble.names}
                museumObject={bubble.museumObject}
                embed={bubble.embed}
                topics={bubble.topics}
                sentAt={bubble.sentAt}
                origin={bubble.origin}
                actions={bubble.actions}
                readAloud={bubble.readAloud}
                replyText={bubble.fullText}
                onEdit={bubble.editable ? onEdit : undefined}
                onSimpler={bubble.simplifiable ? onSimpler : undefined}
                continued={bubble.continued}
                part={bubble.part}
                onTopic={onSend}
              >
                {bubble.text}
              </ChatMessage>
            ))}
          </div>
        </div>

        <p className="visually-hidden" aria-live="polite">{announcement}</p>

        {showIdleTopic && (
          <div className="chat__nudge">
            <SuggestionButton number="?" onClick={() => onSend(idleTopic.topic)}>
              {idleTopic.topic}
            </SuggestionButton>
          </div>
        )}

        <MessageInput key={draft.version} onSend={onSend} disabled={isTyping} initialText={draft.text} />
        <Disclaimer studentMode={studentMode} />
      </section>
    </TempleLayout>
  );
}
