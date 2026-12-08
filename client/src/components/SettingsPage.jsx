import TempleLayout from './TempleLayout.jsx';
import BackButton from './BackButton.jsx';
import Switch from './Switch.jsx';
import './components.css';

// Hover text for the settings whose names don't explain themselves. Dark mode and Reduce animations need none.
/** What Low detail turns off, so people know it's a speed option, not a picture-quality one. */
const LOW_DETAIL_HINT = 'Turns off background effects (blurs, the bust picture and colour fades) so the page runs faster on older devices';
/** Which font Reading-friendly font switches to. */
const READABLE_FONT_HINT = 'Uses a plain font designed to be easy to read, instead of the decorative ones';
/** What changes in Student mode. */
const STUDENT_MODE_HINT = 'Alexander only says what the ancient writers recorded, with the sources listed under each reply';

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
  onBack,
}) {
  return (
    <TempleLayout>
      <section className="settings">
        <BackButton onClick={onBack} />
        <h1 className="settings__title">Settings</h1>
        <div className="settings__list">
          <Switch label="Dark mode" checked={darkMode} onChange={onDarkModeChange} />
          <Switch label="Reduce animations" checked={reduceMotion} onChange={onReduceMotionChange} />
          <Switch label="Low detail" checked={lowDetail} onChange={onLowDetailChange} hint={LOW_DETAIL_HINT} />
          <Switch
            label="Reading-friendly font"
            checked={readableFont}
            onChange={onReadableFontChange}
            hint={READABLE_FONT_HINT}
          />
          <Switch label="Student mode" checked={studentMode} onChange={onStudentModeChange} hint={STUDENT_MODE_HINT} />
        </div>
      </section>
    </TempleLayout>
  );
}
