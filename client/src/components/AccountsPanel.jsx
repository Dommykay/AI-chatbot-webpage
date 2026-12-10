import { useId, useState } from 'react';
import RichText from './RichText.jsx';
import './components.css';

/**
 * "Compare the ancient accounts": under a Student mode reply on a disputed event, opens each ancient writer's version
 * side by side (stacked on phones), like two translations open on a desk, so the reader can see where they disagree.
 * @param {object} props
 * @param {import('../chatApi.js').Accounts} props.accounts The event and what each source says.
 * @returns {JSX.Element}
 */
export default function AccountsPanel({ accounts }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  /** Opens or closes the side-by-side view. */
  function toggle() {
    setOpen(!open);
  }

  const buttonLabel = open ? 'Hide the ancient accounts' : 'Compare the ancient accounts';

  return (
    <div className="accounts">
      <button type="button" className="reply-actions__button" onClick={toggle} aria-expanded={open} aria-controls={panelId}>
        {buttonLabel}
      </button>
      {open && (
        <section className="accounts__panel" id={panelId} aria-label={`How the ancient writers tell it: ${accounts.event}`}>
          {accounts.accounts.map((account) => (
            <article key={account.source} className="accounts__card">
              <h3 className="accounts__source">
                <RichText text={account.source} />
              </h3>
              <p className="accounts__says">{account.says}</p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
