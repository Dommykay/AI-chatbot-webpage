import '../styles/components.css';

/**
 * Temple-themed on/off switch. Controlled: the value lives with the caller.
 * @param {object} props
 * @param {string} props.label Text shown beside the switch.
 * @param {boolean} props.checked Whether the switch is on.
 * @param {(value: boolean) => void} props.onChange Called with the new value when clicked.
 * @param {boolean} [props.disabled=false] Greys the switch out and stops it changing, for a setting another one forces.
 * @param {string} [props.hint] What the setting does, shown on hover (and read out by screen readers) when the label alone isn't clear.
 * @returns {JSX.Element}
 */
export default function Switch({ label, checked, onChange, disabled = false, hint }) {
  /** Reports the opposite of the current value. */
  function toggle() {
    onChange(!checked);
  }

  return (
    <label className="switch" title={hint}>
      <span className="switch__label">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-description={hint}
        className="switch__track"
        disabled={disabled}
        onClick={toggle}
      >
        <span className="switch__knob" />
      </button>
    </label>
  );
}
