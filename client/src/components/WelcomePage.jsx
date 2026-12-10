import { useState } from 'react';
import { useSearchParams } from 'react-router';
import TempleLayout from './TempleLayout.jsx';
import ObjectCard from './ObjectCard.jsx';
import { MUSEUM_OBJECTS, findObject } from '../museumObjects.js';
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
 * Landing screen: title, a plain line on what to do, message box, starter questions, a short bio, and museum objects to
 * start from. With ?object=<id> in the address (e.g. from a museum QR code), that object replaces the starter questions.
 * @param {object} props
 * @param {(question: string, objectId?: string) => void} props.onAsk Called by the message box and each starter question,
 *   and by "Ask about this" with the object's id.
 * @param {() => void} props.onSettings Called by the gear button.
 * @param {boolean} [props.studentMode=false] Whether Student mode is on (changes the disclaimer).
 * @param {{ text: string, version: number }} [props.draft] A question taken back to edit, put back in the box.
 * @returns {JSX.Element}
 */
export default function WelcomePage({ onAsk, onSettings, studentMode = false, draft = { text: '', version: 0 } }) {
  const [searchParams, setSearchParams] = useSearchParams();
  // Whether the museum objects list is open; its pictures only load once it is.
  const [showObjects, setShowObjects] = useState(false);
  const chosenObject = findObject(searchParams.get('object'));

  /**
   * Keeps the objects list's open state in step with the <details> element.
   * @param {import('react').SyntheticEvent<HTMLDetailsElement>} event
   */
  function handleObjectsToggle(event) {
    setShowObjects(event.currentTarget.open);
  }

  /**
   * Shows one object in place of the starter questions, with its own link (?object=id).
   * @param {string} id The object's id.
   */
  function chooseObject(id) {
    setSearchParams({ object: id });
  }

  /** Goes back to the starter questions. */
  function clearObject() {
    setSearchParams({});
  }

  /** Asks the chosen object's question, starting the chat from it. */
  function askAboutObject() {
    onAsk(chosenObject.question, chosenObject.id);
  }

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

        {chosenObject ? (
          <div className="welcome__object">
            <ObjectCard object={chosenObject} />
            <div className="welcome__object-actions">
              <SuggestionButton number="?" onClick={askAboutObject}>
                Ask about this: {chosenObject.question}
              </SuggestionButton>
              <button type="button" className="reply-actions__button" onClick={clearObject}>
                Back to questions
              </button>
            </div>
          </div>
        ) : (
          <div className="welcome__suggestions">
            {SUGGESTIONS.map((question, i) => (
              <SuggestionButton key={question} number={i + 1} onClick={() => onAsk(question)}>
                {question}
              </SuggestionButton>
            ))}
          </div>
        )}

        <div className="welcome__more">
          <details className="welcome__bio">
            <summary>Who was Alexander?</summary>
            <p>{BIO}</p>
          </details>
          <details className="welcome__bio" onToggle={handleObjectsToggle}>
            <summary>Start from a museum object</summary>
            {showObjects && (
              <div className="welcome__objects">
                {MUSEUM_OBJECTS.map((object) => (
                  <button key={object.id} type="button" className="welcome__object-choice" onClick={() => chooseObject(object.id)}>
                    <img src={object.image} alt="" loading="lazy" />
                    {object.name}
                  </button>
                ))}
              </div>
            )}
          </details>
        </div>

        <Disclaimer studentMode={studentMode} />
      </section>
    </TempleLayout>
  );
}
