import { memo, useEffect, useRef, useState } from 'react';
import { useThumb } from '../../lib/useThumb.js';
import { safeHtml, hasText } from '../../lib/html.js';
import { rgba } from '../../lib/colors.js';

// Tab colours follow the client prototype's scope presets (AV violet, Software amber, Digital Signage cyan,
// Maintenance emerald); Terms & Conditions slate-indigo. Unknown keys fall back to slate.
const TAB_COLOR = { av: '#7c3aed', software: '#d97706', signature: '#0891b2', maintenance: '#059669', terms: '#4f46e5' };
const tabVars = (key) => { const c = TAB_COLOR[key] || '#475569'; return { '--tab': c, '--tab-soft': rgba(c, 0.1), '--tab-line': rgba(c, 0.35) }; };
const TEXT_COLORS = ['#0f172a', '#2563eb', '#7c3aed', '#059669', '#d97706', '#dc2626', '#64748b'];

/* Scope of work: one tab per Estimate rich-text field (costing.scopes from Widget.get_cost_analysis).
   Existing text is shown and editable; empty fields start blank. Edits are kept as unsaved changes and saved into
   the same quote with Update Changes (Widget.createupdateestimate, action "update"). */
const TOOLS = [
  { cmd: 'bold', label: 'B', title: 'Bold' },
  { cmd: 'italic', label: 'I', title: 'Italic' },
  { cmd: 'underline', label: 'U', title: 'Underline' },
  { cmd: 'insertUnorderedList', label: '•', title: 'Bulleted list' },
  { cmd: 'insertOrderedList', label: '1.', title: 'Numbered list' }
];

function ScopeEditor({ scopes: allScopes, only, changedKeys, editable, locked, onChange, onSave, saving, pending }) {
  // only: the scope keys this editor shows (Terms & Conditions tab: terms · Master SOW: the discipline scopes)
  const scopes = only ? allScopes.filter((x) => only.includes(x.key)) : allScopes;
  const [active, setActive] = useState((scopes[0] || {}).key);
  const box = useRef(null);
  const current = scopes.find((s) => s.key === active) || scopes[0] || { key: '', html: '' };
  const [tabsRef, thumb, thumbStyle] = useThumb('.scope-tab.is-selected', current.key);

  // The editable area is filled when the tab changes (not on every keystroke, so the caret never jumps).
  useEffect(() => { if (box.current) box.current.innerHTML = safeHtml(current.html || ''); }, [active]);   // eslint-disable-line react-hooks/exhaustive-deps

  const emit = () => { if (box.current) onChange(current.key, box.current.innerHTML); };
  const [paletteOpen, setPaletteOpen] = useState(false);
  const savedRange = useRef(null);   // text selection kept while the colour palette is open
  const keepSelection = () => {
    const sel = window.getSelection();
    savedRange.current = sel && sel.rangeCount && box.current && box.current.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
  };
  const run = (cmd, value) => {
    if (!editable || !box.current) return;
    box.current.focus();
    if (savedRange.current) { const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(savedRange.current); savedRange.current = null; }
    document.execCommand('styleWithCSS', false, cmd === 'foreColor');
    document.execCommand(cmd, false, value || null);
    emit();
  };
  const onPaste = (ev) => {   // plain text paste keeps the field clean
    ev.preventDefault();
    document.execCommand('insertText', false, (ev.clipboardData || window.clipboardData).getData('text/plain'));
    emit();
  };

  return (
    <div className="scope-editor">
      {scopes.length > 1 && <div className="scope-tabs" role="tablist" aria-label="Scope fields" ref={tabsRef}>
        {thumb && <span className={'scope-thumb' + (thumb.ready ? ' is-ready' : '')} style={{ ...thumbStyle, ...tabVars(current.key) }} aria-hidden="true" />}
        {scopes.map((s) => (
          <button key={s.key} type="button" role="tab" aria-selected={s.key === current.key} style={tabVars(s.key)}
            className={'scope-tab' + (s.key === current.key ? ' is-selected' : '') + (hasText(s.html) ? ' has-text' : '')} onClick={() => setActive(s.key)}>
            <span className="scope-dot" aria-hidden="true" />{s.title}{changedKeys.includes(s.key) && <span className="scope-edited" title="Unsaved changes">•</span>}
          </button>
        ))}
      </div>}
      <div className={'scope-box' + (editable ? '' : ' is-readonly')} style={tabVars(current.key)}>
        {editable && (
          <div className="scope-tools" role="toolbar" aria-label="Formatting">
            {TOOLS.map((t) => (
              <button key={t.cmd} type="button" className={'scope-tool tool-' + t.cmd} title={t.title} aria-label={t.title} onMouseDown={(ev) => { ev.preventDefault(); run(t.cmd); }}>{t.label}</button>
            ))}
            <span className="scope-sep" aria-hidden="true" />
            <span className="scope-color">
              <button type="button" className="scope-tool tool-color" title="Text colour" aria-label="Text colour" aria-expanded={paletteOpen}
                onMouseDown={(ev) => { ev.preventDefault(); keepSelection(); setPaletteOpen((o) => !o); }}>A<span className="tool-color-bar" /></button>
              {paletteOpen && (
                <span className="scope-palette" role="menu">
                  {TEXT_COLORS.map((c) => (
                    <button key={c} type="button" className="scope-swatch" style={{ background: c }} title={c} aria-label={'Text colour ' + c}
                      onMouseDown={(ev) => { ev.preventDefault(); run('foreColor', c); setPaletteOpen(false); }} />
                  ))}
                </span>
              )}
            </span>
            <span className="scope-hint">{hasText(current.html) ? 'Edit the text below' : 'Empty — type the ' + current.title.toLowerCase()}</span>
          </div>
        )}
        <div ref={box} className="rich scope-input" contentEditable={editable} suppressContentEditableWarning role="textbox" aria-multiline="true"
          aria-label={current.title} data-placeholder={'Enter the ' + current.title.toLowerCase() + '…'} onInput={emit} onPaste={onPaste} />
      </div>
      <div className="scope-foot">
        <span className="muted small">
          {!editable ? (locked ? 'This version is approved: its scopes are read-only.' : 'Scopes belong to the opened quote — select it in Version to edit.')
            : changedKeys.length ? changedKeys.length + ' scope field' + (changedKeys.length > 1 ? 's' : '') + ' changed — saved into this quote.'
              : 'Saved with the quote. Changes are kept until you save.'}
        </span>
        {editable && pending > 0 && onSave && (
          <button type="button" className="btn primary sm" onClick={onSave} disabled={!!saving}>
            {saving ? <><span className="spinner" aria-hidden="true" />Saving…</> : 'Update Changes'}
          </button>
        )}
      </div>
    </div>
  );
}
export default memo(ScopeEditor);
