import arrowImg from '../assets/back-arrow.png';
import '../styles/components.css';

/**
 * "Back" button with the arrow image, shown at the top-left of the chat and settings pages.
 * @param {object} props
 * @param {() => void} props.onClick Called when the button is pressed.
 * @param {string} [props.hint] Text shown on hover, for when "Back" alone doesn't say what will happen (e.g. the chat is cleared).
 * @returns {JSX.Element}
 */
export default function BackButton({ onClick, hint }) {
  return (
    <button type="button" className="back-button" onClick={onClick} title={hint}>
      <img src={arrowImg} alt="" />
      Back
    </button>
  );
}
