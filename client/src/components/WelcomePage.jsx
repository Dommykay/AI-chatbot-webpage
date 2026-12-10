import TempleLayout from './TempleLayout.jsx';
import MessageInput from './MessageInput.jsx';
import SuggestionButton from './SuggestionButton.jsx';
import Disclaimer from './Disclaimer.jsx';
import { pickTopics } from '../suggestTopics.js';
import './components.css';

/** Starter questions offered as buttons: picked at random once per page load, so they stay put while you move around the site. @type {string[]} */
const SUGGESTIONS = pickTopics();

/** One plain line saying what to do, and that it's free and safe, for visitors unsure what the page is. */
const HELP = 'Free, no sign-up, nothing to break. Type a question and press Send.';

/** A few sentences on who Alexander was, for visitors who arrive knowing nothing about him. */
const BIO =
  'Alexander III of Macedon (356–323 BC) became king at 20 after his father, Philip II, was murdered. ' +
  'He led his army into Asia, defeated the Persian king Darius III and marched as far as India. ' +
  'He died in Babylon at 32, ruling one of the largest empires the world had seen.';

/**
 * Landing screen: title, a plain line on what to do, message box, starter questions and a short bio.
 * @param {object} props
 * @param {(question: string) => void} props.onAsk Called by the message box and by each starter question.
 * @param {() => void} props.onSettings Called by the gear button.
 * @param {boolean} [props.studentMode=false] Whether Student mode is on (changes the disclaimer).
 * @param {{ text: string, version: number }} [props.draft] A question taken back to edit, put back in the box.
 * @returns {JSX.Element}
 */
export default function WelcomePage({ onAsk, onSettings, studentMode = false, draft = { text: '', version: 0 } }) {
  return (
    <TempleLayout onSettings={onSettings}>
      <section className="welcome">
        <p className="welcome__eyebrow">Alexander III of Macedon</p>
        <h1 className="welcome__title">
          The oracle called him <span className="accent">invincible.</span>
        </h1>
        <p className="welcome__subtitle">Bring a question and see whether she was right.</p>

        <p className="welcome__help">{HELP}</p>
        <MessageInput key={draft.version} onSend={onAsk} initialText={draft.text} />

        <div className="welcome__suggestions">
          {SUGGESTIONS.map((question, i) => (
            <SuggestionButton key={question} number={i + 1} onClick={() => onAsk(question)}>
              {question}
            </SuggestionButton>
          ))}
        </div>

        <details className="welcome__bio">
          <summary>Who was Alexander?</summary>
          <p>{BIO}</p>
        </details>

        <Disclaimer studentMode={studentMode} />
      </section>
    </TempleLayout>
  );
}
