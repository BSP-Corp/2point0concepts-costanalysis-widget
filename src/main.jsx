/* 2Point0 Concepts — widget « Cost Analysis » — v0.1 (static) — 2026-10-01
   Layout follows the client sample (2point0-ops prototype, Cost Analysis page).
   Data: src/api/source.js. Static now; Creator Custom APIs per docs/FUNCTIONS.md. */
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { installDatePickerOpen } from './lib/datePicker.js';
import './styles/app.css';

window.Core.configure({ tag: '[cost-analysis]', apiNames: {}, mock: null });
installDatePickerOpen();
createRoot(document.getElementById('root')).render(<App />);
