/* Terms & Conditions PDF — same look as the on-screen output: 2.0 Concepts logo, grey "Notes", "Terms & Conditions" title,
   introduction, "1. SECTION" headings, sub-headings in brand blue, numbered items 1.1 with a bold "Label:" lead. */
import { makeDoc, writePdf, wrap, saveBlob, textWidth } from './quotePdf.js';

const PW = 595, M = 56, CW = PW - 2 * M;
const K = { ink: '#111827', text: '#374151', muted: '#6b7280', brand: '#3940a6', black: '#1a1a1a', white: '#ffffff', line: '#e3e8f0' };
const PARTY = { '2point0': '2point0 Concepts: ', Client: 'Client / Contractor: ' };
const S = 9.5, LH = 15;

export function buildTermsPdf(doc, pay, versionLabel) {
  const { d, pages } = makeDoc(() => {});
  const para = (t, o = {}) => wrap(String(t || ''), CW - (o.indent || 0), o.size || S, !!o.bold).forEach((ln) => {
    d.ensure(LH); d.text(ln, M + (o.indent || 0), d.y, { size: o.size || S, bold: !!o.bold, color: o.color || K.text }); d.y += o.lh || LH;
  });
  // Bold lead + normal text flowing on the same lines (like "<b>Taxes:</b> All prices …").
  const rich = (lead, body, indent) => {
    const words = [...String(lead || '').split(' ').filter(Boolean).map((w) => [w, true]), ...String(body || '').split(/\s+/).filter(Boolean).map((w) => [w, false])];
    const max = CW - indent; let line = []; let w = 0;
    const flush = () => { d.ensure(LH); let x = M + indent; line.forEach(([t, b]) => { d.text(t, x, d.y, { size: S, bold: b, color: b ? K.ink : K.text }); x += textWidth(t + ' ', S, b); }); d.y += LH; line = []; w = 0; };
    words.forEach(([t, b]) => { const tw = textWidth(t + ' ', S, b); if (w + tw > max && line.length) flush(); line.push([t, b]); w += tw; });
    if (line.length) flush();
  };
  d.page(); d.y = 54;
  // Logo (same mark as the quotation PDF)
  d.round(M, d.y, 16, 16, 8, K.black); d.text('2', M, d.y + 11.5, { size: 9, bold: true, color: K.white, align: 'center', width: 16 });
  d.round(M + 6.5, d.y + 17.5, 3, 3, 1.5, K.black);
  d.round(M, d.y + 22, 16, 16, 8, K.black); d.text('0', M, d.y + 33.5, { size: 9, bold: true, color: K.white, align: 'center', width: 16 });
  d.text('2.0 Concepts', M + 24, d.y + 18, { size: 8, bold: true, color: K.black });
  d.text('Audio Visual Architects', M + 24, d.y + 27, { size: 6.5, color: K.muted });
  d.y += 66;
  if (doc.notes) { para('Notes', { size: 11, bold: true, color: K.muted, lh: 17 }); para(doc.notes); d.y += 12; }
  para('Terms & Conditions', { size: 13, bold: true, color: K.ink, lh: 20 });
  if (doc.intro) { para(doc.intro); d.y += 6; }
  doc.secs.forEach((sc, i) => {
    let item = 0;
    d.ensure(40); d.y += 8; para((i + 1) + '. ' + String(sc.title || '').toUpperCase(), { size: 10, bold: true, color: K.ink, lh: 16 });
    sc.rows.filter((r) => r.k === 'pay' || String(r.text || '').trim() || r.label).forEach((r) => {
      if (r.k === 'sub') { d.y += 2; para(r.text, { bold: true, color: K.brand, size: 10, lh: 16 }); return; }
      if (r.k === 'para') { para(r.text); return; }
      const no = (i + 1) + '.' + ++item;
      d.ensure(LH); d.text(no, M, d.y, { size: S, bold: true, color: K.brand });
      if (r.k === 'pay') rich((r.label || 'Payment Terms') + ':', pay, 26);
      else rich((PARTY[r.party] || '') + (r.label ? r.label + ':' : ''), r.text, 26);
      d.y += 3;
    });
  });
  pages.forEach((ops, i) => {
    ops.push('0.89 0.91 0.94 RG 0.6 w ' + M + ' 40 m ' + (PW - M) + ' 40 l S');
    ops.push('BT /F1 7.5 Tf 0 Tc 0.6 0.6 0.6 rg ' + M + ' 28 Td (' + ('www.2point0concepts.com      ' + versionLabel + ' - Terms & Conditions      Page ' + (i + 1) + ' of ' + pages.length).replace(/[()\\]/g, '').replace(/[^\x20-\x7E]/g, '-') + ') Tj ET');
  });
  return writePdf(pages);
}
export const saveTermsPdf = (doc, pay, versionLabel) => saveBlob(buildTermsPdf(doc, pay, versionLabel), ('Terms and Conditions ' + (versionLabel || '')).replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.pdf');
