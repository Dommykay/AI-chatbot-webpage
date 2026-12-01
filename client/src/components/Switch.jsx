import './components.css';

/**
 * Temple-themed on/off switch. Controlled: the value lives with the caller.
 * @param {object} props
 * @param {string} props.label Text shown beside the switch.
 * @param {boolean} props.checked Whether the switch is on.
 * @param {(value: boolean) => void} props.onChange Called with the new value when clicked.
 * @returns {JSX.Element}
 */
export default function Switch({ label, checked, onChange }) {
  /** Reports the opposite of the current value. */
  function toggle() {
    onChange(!checked);
  }

  return (
    <label className="switch">
      <span className="switch__label">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className="switch__track"
        onClick={toggle}
      >
        <span className="switch__knob" />
      </button>
    </label>
  );
}
