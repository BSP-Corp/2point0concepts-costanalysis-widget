/* Technical Proposal PDF — every item per AV package with its Spec Sheet and Certifications.
   The documents themselves travel in the same ZIP (folders "Spec Sheets" / "Certifications"); the PDF names each file. */
import { makeDoc, writePdf, wrap } from './quotePdf.js';
import { avCode } from './format.js';

const PW = 595, M = 48, CW = PW - 2 * M;
const K = { ink: '#111827', text: '#374151', muted: '#6b7280', brand: '#3940a6', black: '#1a1a1a', white: '#ffffff', line: '#e3e8f0', head: '#f1f3f6', pkg: '#eef0fb' };
const S = 8, LH = 11;
// # · Model · SKU · Description · Qty · Documents
const COLS = [['#', 34], ['Model', 78], ['SKU', 72], ['Description', 146], ['Qty', 30, 'right'], ['Documents', CW - 34 - 78 - 72 - 146 - 30]];

export function buildTechnicalPdf({ title, client, versionLabel, packages, docs }) {
  const { d, pages } = makeDoc(() => {});
  const head = () => {
    d.fill(M, d.y, CW, 18, K.head);
    let x = M;
    COLS.forEach(([label, w, align]) => { d.text(label, x + 4, d.y + 12, { size: 7.5, bold: true, color: K.ink, align: align || 'left', width: w - 8 }); x += w; });
    d.y += 18;
  };
  d.page(); d.y = 50;
  // Logo (same mark as the quotation PDF)
  d.round(M, d.y, 16, 16, 8, K.black); d.text('2', M, d.y + 11.5, { size: 9, bold: true, color: K.white, align: 'center', width: 16 });
  d.round(M + 6.5, d.y + 17.5, 3, 3, 1.5, K.black);
  d.round(M, d.y + 22, 16, 16, 8, K.black); d.text('0', M, d.y + 33.5, { size: 9, bold: true, color: K.white, align: 'center', width: 16 });
  d.text('2.0 Concepts', M + 24, d.y + 18, { size: 8, bold: true, color: K.black });
  d.text('Audio Visual Architects', M + 24, d.y + 27, { size: 6.5, color: K.muted });
  d.y += 64;
  d.text('Technical Proposal', M, d.y, { size: 16, bold: true, color: K.ink }); d.y += 18;
  wrap([title, client].filter(Boolean).join(' · '), CW, 9.5, false).forEach((ln) => { d.text(ln, M, d.y, { size: 9.5, color: K.text }); d.y += 13; });
  d.text(versionLabel + ' · ' + new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }), M, d.y, { size: 8.5, color: K.muted }); d.y += 14;
  wrap('Each item\'s Spec Sheet and Certifications are included with this proposal in the folders "Spec Sheets" and "Certifications".', CW, 8, false)
    .forEach((ln) => { d.text(ln, M, d.y, { size: 8, color: K.muted }); d.y += 11; });
  d.y += 8;
  packages.forEach((p, pi) => {
    d.ensure(60);
    d.fill(M, d.y, CW, 20, K.pkg);
    d.text(avCode(p.code || 'AV' + String(pi + 1).padStart(2, '0')) + '  ' + (p.name || 'AV Package'), M + 6, d.y + 13.5, { size: 9.5, bold: true, color: K.brand });
    d.y += 20; head();
    p.lines.forEach((l, li) => {
      const doc = docs(l) || [];
      const cells = [
        [String(li + 1)], wrap(l.model || '—', COLS[1][1] - 8, S, false), wrap(l.sku || '—', COLS[2][1] - 8, S, false),
        wrap(l.description || l.skuName || '—', COLS[3][1] - 8, S, false), [String(Number(l.quantity) || 0)],
        doc.length ? doc.flatMap((x) => wrap(x.label + ': ' + x.name, COLS[5][1] - 8, S, false)) : ['—']
      ];
      const h = Math.max(...cells.map((c) => c.length)) * LH + 8;
      if (d.ensure(h)) head();
      let x = M;
      cells.forEach((c, ci) => {
        const [, w, align] = COLS[ci];
        c.forEach((ln, k) => d.text(ln, x + 4, d.y + 11 + k * LH, { size: S, color: ci === 5 && doc.length ? K.brand : K.text, align: align || 'left', width: w - 8 }));
        x += w;
      });
      d.y += h; d.hline(M, M + CW, d.y, K.line);
    });
    d.y += 14;
  });
  pages.forEach((ops, i) => {
    ops.push('0.89 0.91 0.94 RG 0.6 w ' + M + ' 40 m ' + (PW - M) + ' 40 l S');
    ops.push('BT /F1 7.5 Tf 0 Tc 0.6 0.6 0.6 rg ' + M + ' 28 Td (' + ('www.2point0concepts.com      ' + versionLabel + ' - Technical Proposal      Page ' + (i + 1) + ' of ' + pages.length).replace(/[()\\]/g, '').replace(/[^\x20-\x7E]/g, '-') + ') Tj ET');
  });
  return writePdf(pages);
}
