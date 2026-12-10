import { useRef } from 'react';
import TempleLayout from '../components/TempleLayout.jsx';
import BackButton from '../components/BackButton.jsx';
import Switch from '../components/Switch.jsx';
import Dropdown from '../components/Dropdown.jsx';
import { canSpeak } from '../utils/speech.js';
import SettingsGroup from '../components/SettingsGroup.jsx';
import DebugPanel from '../components/DebugPanel.jsx';
import useOverflow from '../hooks/useOverflow.js';
import { AI_MODELS, SITE_KEY_AI, findAiModel } from '../utils/aiModels.js';
import MOMENTS from '../data/moments.json';
import '../styles/components.css';

// Hover text for the settings whose names don't explain themselves. Dark mode and Reduce animations need none.
/** What Low detail turns off, so people know it's a speed option, not a picture-quality one. */
const LOW_DETAIL_HINT = 'Turns off background effects (blurs, the bust picture and colour fades) so the page runs faster on older devices';
/** Which font Reading-friendly font switches to. */
const READABLE_FONT_HINT = 'Uses a plain font designed to be easy to read, instead of the decorative ones';
/** What Debug mode shows, and that it costs nothing while off. */
const DEBUG_HINT = 'Shows whether the server is online, where each reply came from (written or AI), and a log of everything the page does. Nothing is recorded while it is off';
/** What Read replies aloud does. */
const READ_ALOUD_HINT = "Alexander's new replies are read out with your device's own voice as they arrive; press the stop button on a reply to stop it";
/** What Pronunciation notes are. */
const PRONUNCIATIONS_HINT = 'The first time Alexander uses a hard name, a note under his reply says how to say it and who it was';
/** What High contrast changes. */
const HIGH_CONTRAST_HINT = 'Darker text and stronger edges (lighter in dark mode), so everything stands out more from the background';

/** The text sizes offered; 'large' and 'larger' put a class on <html> (App) that scales the content (components.css). */
const TEXT_SIZES = [
  { value: 'normal', label: 'Normal' },
  { value: 'large', label: 'Large' },
  { value: 'larger', label: 'Larger' },
];

/** What Plain words does. */
const PLAIN_HINT = 'Alexander answers in short, simple words from the start, easy to follow for younger visitors';

/** What Debate mode does. */
const DEBATE_HINT = 'Alexander tests your arguments and holds his ground instead of agreeing, and only gives way when you prove him wrong';

/** What changes in Student mode. */
const STUDENT_MODE_HINT = 'Alexander only says what the ancient writers recorded, with the sources listed under each reply';

/**
 * Settings screen, shown as a full page over Welcome or Chat, in titled groups: Appearance, Accessibility, Chat, AI and Debug.
 * Setting values live in App.
 * @param {object} props
 * @param {boolean} props.reduceMotion Whether animations are switched off.
 * @param {(value: boolean) => void} props.onReduceMotionChange Called with the new value when the switch is flipped.
 * @param {boolean} props.darkMode Whether the dark colour scheme is on.
 * @param {(value: boolean) => void} props.onDarkModeChange Called with the new value when the switch is flipped.
 * @param {boolean} props.lowDetail Whether expensive effects (blurs, masks, colour fades) are switched off.
 * @param {(value: boolean) => void} props.onLowDetailChange Called with the new value when the switch is flipped.
 * @param {boolean} props.readableFont Whether text uses an easy-to-read font instead of the decorative ones.
 * @param {(value: boolean) => void} props.onReadableFontChange Called with the new value when the switch is flipped.
 * @param {boolean} [props.highContrast=false] Whether stronger colours are on.
 * @param {(value: boolean) => void} [props.onHighContrastChange] Called with the new value when the switch is flipped.
 * @param {string} [props.textSize='normal'] How big the text is: 'normal', 'large' or 'larger'.
 * @param {(value: string) => void} [props.onTextSizeChange] Called with the chosen size.
 * @param {boolean} props.studentMode Whether replies stick to the ancient sources and show citations.
 * @param {(value: boolean) => void} props.onStudentModeChange Called with the new value when the switch is flipped.
 * @param {boolean} [props.plainWords=false] Whether Alexander answers in short, simple words (needs an AI).
 * @param {(value: boolean) => void} [props.onPlainWordsChange] Called with the new value when the switch is flipped.
 * @param {boolean} [props.debateMode=false] Whether Alexander challenges the visitor's arguments (needs an AI).
 * @param {(value: boolean) => void} [props.onDebateModeChange] Called with the new value when the switch is flipped.
 * @param {boolean} [props.aiAvailable=false] Whether any AI can answer; Debate mode says it needs one when not.
 * @param {string} [props.moment='any'] Which moment in his life Alexander speaks from (an id in moments.json).
 * @param {(value: string) => void} [props.onMomentChange] Called with the chosen moment.
 * @param {boolean} props.autoRead Whether new replies are read aloud as they arrive.
 * @param {(value: boolean) => void} props.onAutoReadChange Called with the new value when the switch is flipped.
 * @param {boolean} props.showTimestamps Whether chat bubbles show when they were sent.
 * @param {(value: boolean) => void} props.onShowTimestampsChange Called with the new value when the switch is flipped.
 * @param {boolean} props.showPronunciations Whether hard names get a note on how to say them and who they were.
 * @param {(value: boolean) => void} props.onShowPronunciationsChange Called with the new value when the switch is flipped.
 * @param {string} props.aiModel Which AI answers questions the written replies don't cover (an AI_MODELS value).
 * @param {(value: string) => void} props.onAiModelChange Called with the chosen AI.
 * @param {string} props.apiKey The visitor's own key for that AI; empty uses the site's own AI.
 * @param {(value: string) => void} props.onApiKeyChange Called with the key as it is typed.
 * @param {boolean} props.aiLite Lite mode: a smaller, cheaper model and less of the chat sent, to use fewer tokens.
 * @param {(value: boolean) => void} props.onAiLiteChange Called with the new value when the switch is flipped.
 * @param {string[]} [props.builtInAis=[]] AIs the site has its own key for (GET /api/ai); "Use the site's key" shows when SITE_KEY_AI is one.
 * @param {boolean} [props.useSiteKey=false] Whether to use the site's key for the chosen AI instead of the visitor's.
 * @param {(value: boolean) => void} [props.onUseSiteKeyChange] Called with the new value when the switch is flipped.
 * @param {boolean} [props.debugAllowed=false] Whether the server allows Debug mode (a key in server/.env); without it the Debug group is hidden.
 * @param {boolean} [props.debugMode=false] Whether Debug mode is on (shows the debug panel).
 * @param {(value: boolean) => void} [props.onDebugModeChange] Called with the new value when the switch is flipped.
 * @param {import('../services/debugLog.js').LogEntry[]} [props.debugLog=[]] Debug mode's log.
 * @param {() => void} [props.onClearDebugLog] Empties the log.
 * @param {(kind: string, text: string) => void} [props.onDebugLog] Adds to the log.
 * @param {[string, string][]} [props.debugRows=[]] The page's own state for the debug panel, as [label, value] pairs.
 * @param {() => void} props.onBack Returns to whichever page opened settings.
 * @returns {JSX.Element}
 */
export default function SettingsPage({
  reduceMotion,
  onReduceMotionChange,
  darkMode,
  onDarkModeChange,
  lowDetail,
  onLowDetailChange,
  readableFont,
  onReadableFontChange,
  highContrast = false,
  onHighContrastChange,
  textSize = 'normal',
  onTextSizeChange,
  studentMode,
  onStudentModeChange,
  plainWords = false,
  onPlainWordsChange,
  debateMode = false,
  onDebateModeChange,
  aiAvailable = false,
  moment = 'any',
  onMomentChange,
  autoRead,
  onAutoReadChange,
  showTimestamps,
  onShowTimestampsChange,
  showPronunciations,
  onShowPronunciationsChange,
  aiModel,
  onAiModelChange,
  apiKey,
  onApiKeyChange,
  aiLite,
  onAiLiteChange,
  builtInAis = [],
  useSiteKey = false,
  onUseSiteKeyChange,
  debugAllowed = false,
  debugMode = false,
  onDebugModeChange,
  debugLog = [],
  onClearDebugLog,
  onDebugLog,
  debugRows = [],
  onBack,
}) {
  const groupsRef = useRef(null);
  // Only the groups scroll, under the title, so the bust behind them stays put; both edges fade while they overflow.
  const [overflows, updateOverflow] = useOverflow(groupsRef);
  const viewportClass = overflows ? 'settings__viewport settings__viewport--overflowing' : 'settings__viewport';
  const chosenAi = findAiModel(aiModel);
  // Written replies can't argue back, so Debate mode says so when no AI can answer.
  // Read replies aloud is only offered where the browser has a voice of its own.
  const speechAvailable = canSpeak();
  const plainNeedsAi = plainWords && !aiAvailable;
  const debateNeedsAi = debateMode && !aiAvailable;
  const momentNeedsAi = moment !== 'any' && !aiAvailable;
  const momentOptions = MOMENTS.map(({ id, label }) => ({ value: id, label }));
  const keyHelp = apiKey
    ? `Your key stays in this tab and is only passed on to ${chosenAi.label} through our server.`
    : 'Optional. Without a key, the site’s own AI answers, if it has one.';
  // Offered whatever AI is picked; turning it on switches to the site key's AI (App).
  const siteHasKey = builtInAis.includes(SITE_KEY_AI);
  const siteAi = findAiModel(SITE_KEY_AI);
  const usingSiteKey = siteHasKey && useSiteKey;
  const siteKeyHelp = usingSiteKey
    ? `Answers come from ${siteAi.liteLabel} on the site's own key, so you don't need one.`
    : `Use the site's own ${siteAi.label} key instead of yours (Lite mode only).`;
  // The site's key always runs in Lite mode, so the switch shows on and can't be turned off.
  const liteOn = aiLite || usingSiteKey;
  // Without any key the site's own AI (Claude) answers, whatever the dropdown says.
  const answeringAi = usingSiteKey || apiKey.trim() ? chosenAi : AI_MODELS[0];
  const liteHelp = usingSiteKey
    ? "Always on with the site's key, to keep its cost down."
    : liteOn
    ? `Uses ${answeringAi.liteLabel} and only the last few messages: fewer tokens, shorter memory, simpler answers.`
    : `Switch on to use ${answeringAi.liteLabel}, a smaller and cheaper model, and send less of the chat.`;

  /**
   * Reports the key as it is typed.
   * @param {React.ChangeEvent<HTMLInputElement>} event
   */
  function handleKeyChange(event) {
    onApiKeyChange(event.target.value);
  }

  return (
    <TempleLayout>
      <section className="settings">
        <BackButton onClick={onBack} />
        <h1 className="settings__title">Settings</h1>
        <div className={viewportClass}>
          <div className="settings__groups" ref={groupsRef} onScroll={updateOverflow}>
            <SettingsGroup title="Appearance">
              <Switch label="Dark mode" checked={darkMode} onChange={onDarkModeChange} />
              <Switch label="Low detail" checked={lowDetail} onChange={onLowDetailChange} hint={LOW_DETAIL_HINT} />
            </SettingsGroup>
            <SettingsGroup title="Accessibility">
              <Switch label="Reduce animations" checked={reduceMotion} onChange={onReduceMotionChange} />
              <Switch
                label="Reading-friendly font"
                checked={readableFont}
                onChange={onReadableFontChange}
                hint={READABLE_FONT_HINT}
              />
              <Switch label="High contrast" checked={highContrast} onChange={onHighContrastChange} hint={HIGH_CONTRAST_HINT} />
              <Dropdown label="Text size" value={textSize} options={TEXT_SIZES} onChange={onTextSizeChange} />
              <Switch
                label="Pronunciation notes"
                checked={showPronunciations}
                onChange={onShowPronunciationsChange}
                hint={PRONUNCIATIONS_HINT}
              />
              {speechAvailable && (
                <Switch label="Read replies aloud" checked={autoRead} onChange={onAutoReadChange} hint={READ_ALOUD_HINT} />
              )}
            </SettingsGroup>
            <SettingsGroup title="Chat">
              <Switch label="Student mode" checked={studentMode} onChange={onStudentModeChange} hint={STUDENT_MODE_HINT} />
              <Switch label="Plain words" checked={plainWords} onChange={onPlainWordsChange} hint={PLAIN_HINT} />
              {plainNeedsAi && <p className="key-field__help">Plain words needs an AI: add a key under AI below.</p>}
              <Switch label="Debate mode" checked={debateMode} onChange={onDebateModeChange} hint={DEBATE_HINT} />
              {debateNeedsAi && <p className="key-field__help">Debate mode needs an AI: add a key under AI below.</p>}
              <Dropdown label="Moment in his life" value={moment} options={momentOptions} onChange={onMomentChange} />
              {momentNeedsAi && <p className="key-field__help">Speaking from a moment needs an AI: add a key under AI below.</p>}
              <Switch label="Show message times" checked={showTimestamps} onChange={onShowTimestampsChange} />
            </SettingsGroup>
            <SettingsGroup title="AI">
              <Dropdown label="AI model" value={chosenAi.value} options={AI_MODELS} onChange={onAiModelChange} />
              {siteHasKey && <Switch label="Use the site's key" checked={useSiteKey} onChange={onUseSiteKeyChange} />}
              {siteHasKey && <p className="key-field__help">{siteKeyHelp}</p>}
              {!usingSiteKey && (
                <>
                  <label className="key-field">
                    <span className="key-field__label">API key</span>
                    <input
                      className="key-field__input"
                      type="password"
                      value={apiKey}
                      placeholder={chosenAi.keyHint}
                      autoComplete="off"
                      spellCheck={false}
                      aria-describedby="api-key-help"
                      onChange={handleKeyChange}
                    />
                  </label>
                  <p className="key-field__help" id="api-key-help">{keyHelp}</p>
                </>
              )}
              <Switch label="Lite mode" checked={liteOn} disabled={usingSiteKey} onChange={onAiLiteChange} />
              <p className="key-field__help">{liteHelp}</p>
            </SettingsGroup>
            {debugAllowed && (
              <SettingsGroup title="Debug">
                <Switch label="Debug mode" checked={debugMode} onChange={onDebugModeChange} hint={DEBUG_HINT} />
                {debugMode && <DebugPanel log={debugLog} onClear={onClearDebugLog} onLog={onDebugLog} rows={debugRows} />}
              </SettingsGroup>
            )}
          </div>
        </div>
      </section>
    </TempleLayout>
  );
}
