import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import TempleLayout from '../components/TempleLayout.jsx';
import ObjectCard from '../components/ObjectCard.jsx';
import { MUSEUM_OBJECTS, findObject } from '../utils/museumObjects.js';
import MessageInput from '../components/MessageInput.jsx';
import SuggestionButton from '../components/SuggestionButton.jsx';
import Disclaimer from '../components/Disclaimer.jsx';
import { reduceMotion } from '../utils/motion.js';
import { pickTopics } from '../utils/suggestTopics.js';
import '../styles/components.css';

/** How long the questions (or an object) take to fade out before the next appears; it then fades in (components.css). */
const SWAP_FADE_MS = 150;

/** Starter questions offered as buttons: picked at random once per page load, so they stay put while you move around the site. @type {string[]} */
const SUGGESTIONS = pickTopics();

/** A few sentences on who Alexander was, for visitors who arrive knowing nothing about him. */
const BIO =
  'Alexander III of Macedon (356–323 BC) became king at 20 after his father, Philip II, was murdered. ' +
  'He led his army into Asia, defeated the Persian king Darius III and marched as far as India. ' +
  'He died in Babylon at 32, ruling one of the largest empires the world had seen.';

/**
 * Landing screen: title, message box, starter questions, a short bio, and museum objects to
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
  // Which panel is open below the two buttons: 'bio', 'objects' or none. Object pictures only load once theirs is.
  const [openPanel, setOpenPanel] = useState(null);
  // What the panel shows: the open one, or the last one while it closes, so it can slide away instead of vanishing.
  const [shownPanel, setShownPanel] = useState(null);
  const panelId = useId();
  const panelRef = useRef(null);
  // The panel's height just before switching straight from one open panel to the other, to glide from.
  const switchFromHeight = useRef(null);

  // Switching between open panels changes the content, not the open/closed state, so the CSS transition can't
  // run: glide the height from the old content's to the new one's here, and fade the new content in like an opening.
  useLayoutEffect(() => {
    const from = switchFromHeight.current;
    switchFromHeight.current = null;
    if (from === null || reduceMotion()) return;
    const panel = panelRef.current;
    const to = panel.offsetHeight;
    const timing = { duration: 350, easing: 'ease' };
    panel.animate([{ height: `${from}px` }, { height: `${to}px` }], timing);
    panel.firstElementChild.animate(
      [{ opacity: 0, transform: 'translateY(-16px)' }, { opacity: 1, transform: 'none' }],
      timing,
    );
  }, [shownPanel]);
  const chosenObject = findObject(searchParams.get('object'));
  // While the questions or an object fade out, before the next one shows.
  const [swapping, setSwapping] = useState(false);
  // The pending swap, so leaving the page cancels it instead of changing the address afterwards. Never shown.
  const swapTimer = useRef(null);
  const swapClass = swapping ? 'welcome__swap welcome__swap--out' : 'welcome__swap';

  // The area holding the questions or an object, and its height just before they swap, to glide from. Never shown.
  const swapAreaRef = useRef(null);
  const swapFromHeight = useRef(null);
  const swapKey = chosenObject ? chosenObject.id : 'questions';

  // The questions and an object aren't the same height: glide the area to the new one's height (the page around it
  // moves with it, like the panels below), instead of snapping.
  useLayoutEffect(() => {
    const from = swapFromHeight.current;
    swapFromHeight.current = null;
    if (from === null || reduceMotion()) return;
    const to = swapAreaRef.current.offsetHeight;
    swapAreaRef.current.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 350, easing: 'ease' });
  }, [swapKey]);

  /**
   * Number keys send the numbered starter question (1, 2, 3…), as long as the visitor isn't typing somewhere and the
   * questions are showing (not a museum object).
   * @param {KeyboardEvent} event
   */
  const askByNumber = useEffectEvent((event) => {
    if (chosenObject || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    const question = SUGGESTIONS[Number(event.key) - 1];
    if (!/^[1-9]$/.test(event.key) || !question) return;
    event.preventDefault();
    onAsk(question);
  });

  useEffect(() => {
    document.addEventListener('keydown', askByNumber);
    return () => document.removeEventListener('keydown', askByNumber);
  }, []);

  // Leaving Welcome mid-fade: drop the swap.
  useEffect(() => () => clearTimeout(swapTimer.current), []);
  const bioOpen = openPanel === 'bio';
  const objectsOpen = openPanel === 'objects';
  const panelClass = openPanel ? 'welcome__panel welcome__panel--open' : 'welcome__panel';

  /**
   * Opens a panel below the buttons (closing the other), or closes it if it's already open.
   * @param {'bio' | 'objects'} panel Which one.
   */
  function togglePanel(panel) {
    const closing = openPanel === panel;
    if (openPanel && !closing) switchFromHeight.current = panelRef.current.offsetHeight;
    setOpenPanel(closing ? null : panel);
    if (!closing) setShownPanel(panel);
  }

  /**
   * Shows one object in place of the starter questions, with its own link (?object=id).
   * @param {string} id The object's id.
   */
  function chooseObject(id) {
    fadeTo({ object: id });
  }

  /** Goes back to the starter questions. */
  function clearObject() {
    fadeTo({});
  }

  /**
   * Fades out what's under the message box (the questions or an object), then shows the next, which fades in.
   * Straight away when animations are off.
   * @param {Record<string, string>} params The address's new search params.
   */
  function fadeTo(params) {
    clearTimeout(swapTimer.current);
    if (reduceMotion()) {
      setSearchParams(params);
      return;
    }
    setSwapping(true);
    swapTimer.current = setTimeout(() => {
      swapFromHeight.current = swapAreaRef.current?.offsetHeight ?? null;
      setSearchParams(params);
      setSwapping(false);
    }, SWAP_FADE_MS);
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

        <MessageInput key={draft.version} onSend={onAsk} initialText={draft.text} />

        <div className="welcome__swap-area" ref={swapAreaRef}>
          {chosenObject ? (
            <div key={chosenObject.id} className={`welcome__object ${swapClass}`}>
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
            <div key="questions" className={`welcome__suggestions ${swapClass}`}>
              {SUGGESTIONS.map((question, i) => (
                <SuggestionButton key={question} number={i + 1} onClick={() => onAsk(question)}>
                  {question}
                </SuggestionButton>
              ))}
            </div>
          )}
        </div>

        <div className="welcome__more">
          <button
            type="button"
            className="welcome__toggle"
            aria-expanded={bioOpen}
            aria-controls={panelId}
            onClick={() => togglePanel('bio')}
          >
            Who was Alexander?
          </button>
          <button
            type="button"
            className="welcome__toggle"
            aria-expanded={objectsOpen}
            aria-controls={panelId}
            onClick={() => togglePanel('objects')}
          >
            Start from a museum object
          </button>
        </div>
        {/* Always there (empty until first opened) so it can grow and shrink, moving the page around it smoothly.
            Closed, it's inert: nothing inside can be reached or read out. */}
        <div className={panelClass} id={panelId} inert={!openPanel} ref={panelRef}>
          <div className="welcome__panel-inner">
            {shownPanel === 'bio' && <p className="welcome__bio">{BIO}</p>}
            {shownPanel === 'objects' && (
              <div className="welcome__objects">
                {MUSEUM_OBJECTS.map((object) => (
                  <button key={object.id} type="button" className="welcome__object-choice" onClick={() => chooseObject(object.id)}>
                    <img src={object.image} alt="" loading="lazy" style={{ objectPosition: object.focus }} />
                    {object.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <Disclaimer studentMode={studentMode} />
      </section>
    </TempleLayout>
  );
}
