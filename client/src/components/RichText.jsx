/**
 * Splits text into plain runs and `**bold**` / `*italic*` runs. The capture group keeps the marked runs in the result.
 * shortcut: no nesting (bold inside italic) and no escaping a literal asterisk; switch to a markdown library if replies need more.
 */
const MARKS = /(\*\*[^*]+\*\*|\*[^*]+\*)/;

/**
 * Turns one run of text into what to render, so the markers themselves never show.
 * @param {string} run Plain text, or text wrapped in ** or *.
 * @param {number} i Position, used as the React key.
 * @returns {import('react').ReactNode}
 */
function renderRun(run, i) {
  if (run.startsWith('**') && run.endsWith('**') && run.length > 4) return <strong key={i}>{run.slice(2, -2)}</strong>;
  if (run.startsWith('*') && run.endsWith('*') && run.length > 2) return <em key={i}>{run.slice(1, -1)}</em>;
  return run;
}

/**
 * Text with **bold** and *italic*, built as React elements (never raw HTML), so replies can't inject markup.
 * @param {object} props
 * @param {string} props.text The text, using ** for bold and * for italic.
 * @returns {JSX.Element}
 */
export default function RichText({ text }) {
  const runs = text.split(MARKS).filter(Boolean).map(renderRun);
  return <>{runs}</>;
}
