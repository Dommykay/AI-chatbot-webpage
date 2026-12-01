import gearIcon from '../assets/gear.svg';
import './components.css';

/** Gear button that opens the settings page. */
export default function SettingsButton({ onClick }) {
  return (
    <button type="button" className="settings-button" aria-label="Settings" onClick={onClick}>
      <img src={gearIcon} alt="" width="22" height="22" />
    </button>
  );
}
