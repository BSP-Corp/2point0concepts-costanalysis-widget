/* Line Item samples: the real widget (App, data, calculations, validation, Update Changes) with only the
   Work Packages section swapped for one of five layouts. Switching keeps the same unsaved state, so samples can be compared. */
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import App from '../App.jsx';
import { SAMPLES, SampleContext } from './SampleWorkPackages.jsx';
import '../styles/app.css';
import './samples.css';

const initial = () => { const h = (location.hash.match(/sample=(\d)/) || [])[1]; return SAMPLES.some((s) => s.id === h) ? h : '1'; };

// Opens the Work Packages tab once the widget has loaded.
function openWorkPackages() {
  let tries = 0;
  const t = setInterval(() => {
    const tab = document.querySelector('.view-tab.tab-wps');
    if (tab || ++tries > 100) { clearInterval(t); if (tab && tab.getAttribute('aria-selected') !== 'true') tab.click(); }
  }, 60);
}

function Samples() {
  const [id, setId] = useState(initial);
  const cur = SAMPLES.find((s) => s.id === id);
  useEffect(() => { history.replaceState(null, '', '#sample=' + id); document.documentElement.dataset.sample = id; }, [id]);
  useEffect(openWorkPackages, []);
  return (
    <>
      <div className="sample-bar" role="toolbar" aria-label="Line item sample">
        <span className="sample-bar-title">Line Item samples</span>
        <div className="sample-bar-opts">
          {SAMPLES.map((s) => (
            <button key={s.id} type="button" className={'sample-opt' + (s.id === id ? ' is-on' : '')} aria-pressed={s.id === id} onClick={() => setId(s.id)} title={s.note}>
              <b>{s.id}</b>{s.name}
            </button>
          ))}
        </div>
        <span className="sample-bar-note">{cur.note}</span>
      </div>
      <SampleContext.Provider value={id}><App /></SampleContext.Provider>
    </>
  );
}

window.Core.configure({ tag: '[cost-analysis]', apiNames: {}, mock: null });
createRoot(document.getElementById('root')).render(<Samples />);
