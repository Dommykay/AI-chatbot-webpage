import arrowImg from '../assets/back-arrow.png';
import './components.css';

/**
 * "Back" button with the arrow image, shown at the top-left of the chat and settings pages.
 * @param {object} props
 * @param {() => void} props.onClick Called when the button is pressed.
 * @returns {JSX.Element}
 */
export default function BackButton({ onClick }) {
  return (
    <button type="button" className="back-button" onClick={onClick}>
      <img src={arrowImg} alt="" />
      Back
    </button>
  );
}
