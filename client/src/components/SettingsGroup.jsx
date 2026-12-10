import { useId } from 'react';
import '../styles/components.css';

/**
 * One titled group of settings (e.g. "Appearance"), shown as its own card on the Settings page.
 * Screen readers announce it as a region named by its title.
 * @param {object} props
 * @param {string} props.title Short heading shown above the card.
 * @param {React.ReactNode} props.children The settings in this group (switches, dropdowns, fields).
 * @returns {JSX.Element}
 */
export default function SettingsGroup({ title, children }) {
  const headingId = useId();

  return (
    <section className="settings__group" aria-labelledby={headingId}>
      <h2 className="settings__heading" id={headingId}>{title}</h2>
      <div className="settings__list">{children}</div>
    </section>
  );
}
