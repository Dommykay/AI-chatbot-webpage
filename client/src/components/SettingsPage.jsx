import TempleLayout from './TempleLayout.jsx';
import BackButton from './BackButton.jsx';
import Switch from './Switch.jsx';
import Dropdown from './Dropdown.jsx';
import { AI_MODELS, findAiModel } from '../aiModels.js';
import './components.css';

/**
 * Settings screen, shown as a full page over Welcome or Chat. Setting values live in App.
 * @param {object} props
 * @param {boolean} props.reduceMotion Whether animations are switched off.
 * @param {(value: boolean) => void} props.onReduceMotionChange Called with the new value when the switch is flipped.
 * @param {boolean} props.darkMode Whether the dark colour scheme is on.
 * @param {(value: boolean) => void} props.onDarkModeChange Called with the new value when the switch is flipped.
 * @param {boolean} props.lowDetail Whether expensive effects (blurs, masks, colour fades) are switched off.
 * @param {(value: boolean) => void} props.onLowDetailChange Called with the new value when the switch is flipped.
 * @param {boolean} props.readableFont Whether text uses an easy-to-read font instead of the decorative ones.
 * @param {(value: boolean) => void} props.onReadableFontChange Called with the new value when the switch is flipped.
 * @param {boolean} props.studentMode Whether replies stick to the ancient sources and show citations.
 * @param {(value: boolean) => void} props.onStudentModeChange Called with the new value when the switch is flipped.
 * @param {boolean} props.showTimestamps Whether chat bubbles show when they were sent.
 * @param {(value: boolean) => void} props.onShowTimestampsChange Called with the new value when the switch is flipped.
 * @param {string} props.aiModel Which AI answers questions the written replies don't cover (an AI_MODELS value).
 * @param {(value: string) => void} props.onAiModelChange Called with the chosen AI.
 * @param {string} props.apiKey The visitor's own key for that AI; empty uses the site's own AI.
 * @param {(value: string) => void} props.onApiKeyChange Called with the key as it is typed.
 * @param {boolean} props.aiLite Lite mode: a smaller, cheaper model and less of the chat sent, to use fewer tokens.
 * @param {(value: boolean) => void} props.onAiLiteChange Called with the new value when the switch is flipped.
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
  studentMode,
  onStudentModeChange,
  showTimestamps,
  onShowTimestampsChange,
  aiModel,
  onAiModelChange,
  apiKey,
  onApiKeyChange,
  aiLite,
  onAiLiteChange,
  onBack,
}) {
  const chosenAi = findAiModel(aiModel);
  const keyHelp = apiKey
    ? `Your key stays in this tab and is only passed on to ${chosenAi.label} through our server.`
    : 'Optional. Without a key, the site’s own AI answers, if it has one.';
  // Without a key the site's own AI (Claude) answers, whatever the dropdown says.
  const answeringAi = apiKey.trim() ? chosenAi : AI_MODELS[0];
  const liteHelp = aiLite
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
        <div className="settings__list">
          <Switch label="Dark mode" checked={darkMode} onChange={onDarkModeChange} />
          <Switch label="Reduce animations" checked={reduceMotion} onChange={onReduceMotionChange} />
          <Switch label="Low detail" checked={lowDetail} onChange={onLowDetailChange} />
          <Switch label="Reading-friendly font" checked={readableFont} onChange={onReadableFontChange} />
          <Switch label="Student mode" checked={studentMode} onChange={onStudentModeChange} />
          <Switch label="Show message times" checked={showTimestamps} onChange={onShowTimestampsChange} />
        </div>
        <h2 className="settings__heading">AI</h2>
        <div className="settings__list">
          <Dropdown label="AI model" value={chosenAi.value} options={AI_MODELS} onChange={onAiModelChange} />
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
          <Switch label="Lite mode" checked={aiLite} onChange={onAiLiteChange} />
          <p className="key-field__help">{liteHelp}</p>
        </div>
      </section>
    </TempleLayout>
  );
}
