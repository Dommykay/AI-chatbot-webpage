import gearIcon from '../assets/gear.svg';
import '../styles/components.css';

/**
 * "Settings" text button with a small gear, styled to match the back button.
 * @param {object} props
 * @param {() => void} props.onClick Called when the button is pressed.
 * @returns {JSX.Element}
 */
export default function SettingsButton({ onClick }) {
  return (
    <button type="button" className="settings-button" onClick={onClick}>
      <img src={gearIcon} alt="" />
      Settings
    </button>
  );
}
