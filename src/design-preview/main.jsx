/* UI prototypes — five different layouts of the SAME widget. Each renders the real App (all state, data, API calls,
   lookups, saves, PDF) through App's optional `Layout` prop; "Current" renders the production layout unchanged. */
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import App from '../App.jsx';
import P1Sidebar from './layouts/P1Sidebar.jsx';
import P2MasterDetail from './layouts/P2MasterDetail.jsx';
import P3Wizard from './layouts/P3Wizard.jsx';
import P4Dashboard from './layouts/P4Dashboard.jsx';
import P5Document from './layouts/P5Document.jsx';
import '../styles/app.css';
import './prototypes.css';

const PROTOS = [
  { id: '0', name: 'Current UI', note: 'Production layout (unchanged)', Layout: null },
  { id: '1', name: 'UI Concept 1', note: 'Workspace — sidebar navigation, one page at a time', Layout: P1Sidebar },
  { id: '2', name: 'UI Concept 2', note: 'Master–Detail — package list + package editor', Layout: P2MasterDetail },
  { id: '3', name: 'UI Concept 3', note: 'Guided Quote — step-by-step wizard', Layout: P3Wizard },
  { id: '4', name: 'UI Concept 4', note: 'Command Center — workspace + live summary rail', Layout: P4Dashboard },
  { id: '5', name: 'UI Concept 5', note: 'Quote Document — edit the quote like a document', Layout: P5Document }
];
const initial = () => { const h = (location.hash.match(/concept=(\d)/) || [])[1]; return PROTOS.some((c) => c.id === h) ? h : '1'; };

function Preview() {
  const [id, setId] = useState(initial);
  const cur = PROTOS.find((c) => c.id === id);
  useEffect(() => {
    if (id === '0') delete document.documentElement.dataset.proto; else document.documentElement.dataset.proto = id;
    history.replaceState(null, '', '#concept=' + id);
    window.scrollTo(0, 0);
  }, [id]);
  return (
    <>
      <div className="concept-bar" role="toolbar" aria-label="UI prototype">
        <span className="concept-bar-title">UI prototypes</span>
        <div className="concept-bar-opts">
          {PROTOS.map((c) => (
            <button key={c.id} type="button" className={'concept-opt' + (c.id === id ? ' is-on' : '')} onClick={() => setId(c.id)} title={c.note}>{c.id === '0' ? 'Current' : 'Concept ' + c.id}</button>
          ))}
        </div>
        <span className="concept-bar-name"><b>{cur.name}</b> · {cur.note}</span>
      </div>
      <App key={id} Layout={cur.Layout || undefined} />
    </>
  );
}

window.Core.configure({ tag: '[cost-analysis]', apiNames: {}, mock: null });
createRoot(document.getElementById('root')).render(<Preview />);
