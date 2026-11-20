import { memo, useEffect, useMemo, useRef } from 'react';
import Icon from '../common/Icon.jsx';
import { historyTimeline } from '../../lib/history.js';

const tone = (action) => (/new version/i.test(action) ? 'new' : /created|duplicate/i.test(action) ? 'created' : 'updated');

// Right-side overlay with the Quote History of every version of the Deal (History_Notes). Does not move the page.
function HistoryDrawer({ versions, onClose, leaving }) {
  const entries = useMemo(() => historyTimeline(versions), [versions]);
  const panel = useRef(null);
  useEffect(() => {
    const onKey = (ev) => { if (ev.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    if (panel.current) panel.current.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  let lastVersion = null;
  return (
    <div className={'drawer-scrim' + (leaving ? ' is-leaving' : '')} onMouseDown={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="history-title" tabIndex={-1} ref={panel}>
        <div className="drawer-head">
          <div>
            <div className="label">Activity</div>
            <h2 id="history-title">Quote History</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close history"><Icon name="close" /></button>
        </div>
        <div className="drawer-body">
          {!entries.length && <p className="drawer-empty">No changes recorded yet. Each Update Changes, new version or duplicate is added here.</p>}
          <ol className="timeline">
            {entries.map((e, i) => {
              const showVersion = e.version !== lastVersion;
              lastVersion = e.version;
              return (
                <li key={i} className={'tl-item tone-' + tone(e.action)}>
                  {showVersion && <div className="tl-version">{e.version}</div>}
                  <div className="tl-card">
                    <div className="tl-head">
                      <span className="tl-action">{e.action}</span>
                      <span className="tl-time">{e.at ? e.at.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : e.stamp}</span>
                    </div>
                    {e.user && <div className="tl-user"><Icon name="user" size={12} />{e.user}</div>}
                    {e.items.length > 0 && (
                      <ul className="tl-changes">
                        {e.items.map((t, j) => {
                          const arrow = t.split(' → ');
                          return (
                            <li key={j}>
                              {arrow.length === 2
                                ? <>{arrow[0].replace(/:\s*[^:]*$/, '')}: <span className="tl-from">{arrow[0].split(': ').slice(-1)[0]}</span><span className="tl-arrow">→</span><span className="tl-to">{arrow[1]}</span></>
                                : t}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </aside>
    </div>
  );
}
export default memo(HistoryDrawer);
