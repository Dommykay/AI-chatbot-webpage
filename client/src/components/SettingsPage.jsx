import TempleLayout from './TempleLayout.jsx';
import BackButton from './BackButton.jsx';
import Switch from './Switch.jsx';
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
          <Switch label="Low detail" checked={lowDetail} onChange={onLowDetailChange} />
        </div>
      </section>
    </TempleLayout>
  );
}
