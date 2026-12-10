import '../styles/components.css';

/**
 * Numbered starter question shown on the welcome page.
 * @param {object} props
 * @param {number | string} props.number Number (or mark) shown in the circle on the left.
 * @param {import('react').ReactNode} props.children The question text.
 * @param {() => void} props.onClick Called when the question is picked.
 * @returns {JSX.Element}
 */
export default function SuggestionButton({ number, children, onClick }) {
  return (
    <button type="button" className="suggestion-button" onClick={onClick}>
      <span className="suggestion-button__number">{number}</span>
      {children}
    </button>
  );
}
