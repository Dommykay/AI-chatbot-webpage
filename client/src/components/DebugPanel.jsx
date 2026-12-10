import { useEffect, useRef, useState } from 'react';
import { getServerStatus } from '../services/chatApi.js';
import '../styles/components.css';

/** How often the server is checked while the panel is open (ms). */
const STATUS_EVERY = 5000;

/**
 * Turns a number of seconds into a short duration like "2 h 5 min" or "40 s".
 * @param {number} seconds
 * @returns {string}
 */
function formatUptime(seconds) {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/**
 * Debug mode's panel in Settings: status lights for the server and the chat, and the log, newest first.
 * Only mounted while Debug mode is on, so the server is checked only then (every 5 seconds).
 * @param {object} props
 * @param {import('../services/debugLog.js').LogEntry[]} props.log What has happened so far.
 * @param {() => void} props.onClear Empties the log.
 * @param {(kind: import('../services/debugLog.js').LogEntry['kind'], text: string) => void} props.onLog Adds to the log
 *   (the server going on or offline).
 * @param {[string, string][]} props.rows The page's own state to show, as [label, value] pairs.
 * @returns {JSX.Element}
 */
export default function DebugPanel({ log, onClear, onLog, rows }) {
  // null until the first check comes back.
  const [status, setStatus] = useState(null);
  // The last online state logged, so only changes are logged, not every check.
  const wasOnline = useRef(null);

  useEffect(() => {
    let stopped = false;
    /** Asks the server how it is, and logs it going on or offline. */
    async function check() {
      const next = await getServerStatus();
      if (stopped) return;
      setStatus({ ...next, checkedAt: Date.now() });
      if (wasOnline.current !== next.online) {
        onLog(next.online ? 'status' : 'error', next.online ? `Server online (${next.ms} ms)` : 'Server offline');
        wasOnline.current = next.online;
      }
    }
    check();
    const timer = setInterval(check, STATUS_EVERY);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [onLog]);

  const checking = status === null;
  const online = Boolean(status?.online);
  const serverState = checking ? 'wait' : online ? 'ok' : 'bad';
  const serverText = checking ? 'Checking…' : online ? `Online · ${status.ms} ms` : 'Offline';
  const checkedTime = status && new Date(status.checkedAt).toLocaleTimeString();
  // What only the server can say; unknown while it's offline.
  const serverRows = online
    ? [
        ['Predicted replies', status.predictedReplies ? 'On' : 'Off', status.predictedReplies ? 'ok' : 'bad'],
        ["Server's own AI (Claude)", status.serverAi ? 'Has a key' : 'No key', status.serverAi ? 'ok' : 'bad'],
        ["Site's keys", status.builtIn?.length ? status.builtIn.join(', ') : 'None'],
        ['Server uptime', formatUptime(status.uptimeSeconds ?? 0)],
      ]
    : [];
  const statusRows = [['Server', serverText, serverState], ...serverRows, ...rows].map(([label, value, state]) => ({
    label,
    value,
    dotClass: state && `debug__dot debug__dot--${state}`,
  }));
  // Newest first; each entry keeps the same key as the log grows, so React doesn't redraw them all.
  const entries = [...log].reverse().map((entry, i) => ({
    ...entry,
    key: log.length - i,
    className: `debug__entry debug__entry--${entry.kind}`,
    iso: new Date(entry.at).toISOString(),
    time: new Date(entry.at).toLocaleTimeString(),
  }));
  const hasLog = log.length > 0;
  const checkedText = checkedTime && ` · checked ${checkedTime}`;

  return (
    <div className="debug">
      <h3 className="debug__heading">
        Status{checkedText && <span className="debug__checked">{checkedText}</span>}
      </h3>
      <dl className="debug__status">
        {statusRows.map((row) => (
          <div className="debug__row" key={row.label}>
            <dt>{row.label}</dt>
            <dd>
              {row.dotClass && <span className={row.dotClass} aria-hidden="true" />}
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="debug__log-head">
        <h3 className="debug__heading">Log</h3>
        <button type="button" className="debug__clear" onClick={onClear} disabled={!hasLog}>
          Clear
        </button>
      </div>
      {hasLog && (
        <ol className="debug__log" aria-label="Debug log, newest first">
          {entries.map((entry) => (
            <li key={entry.key} className={entry.className}>
              <time className="debug__time" dateTime={entry.iso}>
                {entry.time}
              </time>
              <span className="debug__kind">{entry.kind}</span>
              <span className="debug__text">{entry.text}</span>
            </li>
          ))}
        </ol>
      )}
      {!hasLog && <p className="key-field__help">Nothing logged yet. Ask Alexander something, or change a setting.</p>}
    </div>
  );
}
