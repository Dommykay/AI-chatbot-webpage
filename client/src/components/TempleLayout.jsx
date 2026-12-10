import sunImg from '../assets/temple-sun.png';
import SettingsButton from './SettingsButton.jsx';
import '../styles/components.css';
import '../styles/pillar.css';

/**
 * One column: capital, fluted shaft and base.
 * @returns {JSX.Element}
 */
function Pillar() {
  return (
    <div className="pillar">
      <div className="pillar__cap" />
      <div className="pillar__shaft" />
      <div className="pillar__base" />
    </div>
  );
}

/**
 * Three pillars on desktop; CSS hides the outer two on tablet and all on phone.
 * @returns {JSX.Element}
 */
function Colonnade() {
  return (
    <div className="colonnade" aria-hidden="true">
      <Pillar />
      <Pillar />
      <Pillar />
    </div>
  );
}

/**
 * Page frame: temple roof, pillars either side, steps below, bust behind the content.
 * @param {object} props
 * @param {() => void} [props.onSettings] Pass to show the gear button in the top-right corner.
 * @param {import('react').ReactNode} props.children The page content.
 * @returns {JSX.Element}
 */
export default function TempleLayout({ onSettings, children }) {
  return (
    <div className="temple">
      <header className="temple__roof" aria-hidden="true">
        <div className="temple__pediment" />
        <img className="temple__sun" src={sunImg} alt="" />
        <div className="temple__beam" />
        <div className="temple__frieze" />
      </header>

      <div className="temple__body">
        <Colonnade />
        <main className="temple__content">
          <div className="temple__bust" aria-hidden="true" />
          {onSettings && <SettingsButton onClick={onSettings} />}
          {children}
        </main>
        <Colonnade />
      </div>

      <footer className="temple__steps" aria-hidden="true">
        <div className="temple__step temple__step--top" />
        <div className="temple__step temple__step--middle" />
        <div className="temple__step temple__step--bottom" />
      </footer>
    </div>
  );
}
