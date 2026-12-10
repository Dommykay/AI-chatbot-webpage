import '../styles/components.css';

/**
 * The line under the message box saying how far to trust the answers. Sources are only named in Student mode,
 * where every factual reply carries its citations.
 * @param {object} props
 * @param {boolean} props.studentMode Whether replies stick to the ancient sources, with citations.
 * @returns {JSX.Element}
 */
export default function Disclaimer({ studentMode }) {
  const text = studentMode
    ? 'Student mode: only what the ancient sources record, cited under each reply.'
    : 'A character voice for fun. Not a historical source; turn on Student mode for cited answers.';
  return <p className="disclaimer">{text}</p>;
}
