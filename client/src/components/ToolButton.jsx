import '../styles/components.css';

/**
 * A small icon button in a message's footer, next to the time (Listen, Copy, Edit). The icon takes the text colour of
 * the bubble it sits in, so it reads on Alexander's stone bubbles and the visitor's blue ones, in every theme.
 * @param {object} props
 * @param {string} props.icon The icon file (imported from assets/); only its shape is used.
 * @param {string} props.label What screen readers call it, e.g. "Copy".
 * @param {string} props.hint What it does, shown on hover.
 * @param {() => void} props.onClick Called when pressed.
 * @param {boolean} [props.pressed] For an on/off button (Listen/Stop): whether it's on.
 * @returns {JSX.Element}
 */
export default function ToolButton({ icon, label, hint, onClick, pressed }) {
  // Quoted: Vite inlines small SVGs as data URLs containing single quotes, which break an unquoted url().
  const iconStyle = { '--icon': `url("${icon}")` };
  return (
    <button type="button" className="tool-button" onClick={onClick} title={hint} aria-label={label} aria-pressed={pressed}>
      <span className="tool-button__icon" style={iconStyle} aria-hidden="true" />
    </button>
  );
}
