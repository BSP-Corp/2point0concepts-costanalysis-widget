/* Master SOW export (PDF and Word) from one document model:
   { title, meta: [lines], toc: [[no, name]], foot, sections: [{ no, name, blocks: [{ p } | { sub } | { html } | { table: { head, rows, right: [col idx] } }] }] } */
import { makeDoc, writePdf, plain, wrap, saveBlob } from './quotePdf.js';

const PW = 595, M = 46, CW = PW - 2 * M;
const K = { ink: '#2b2f36', text: '#3f3f3f', muted: '#6b6b6b', brand: '#3940a6', head: '#3c3f46', band: '#eef0fd', line: '#e3e8f0', white: '#ffffff' };

export function buildSowPdf(m) {
  const { d, pages } = makeDoc(() => {});
  const para = (t, o = {}) => wrap(t, CW - (o.indent || 0), o.size || 9, !!o.bold).forEach((ln) => {
    d.ensure(13); d.text(ln, M + (o.indent || 0), d.y, { size: o.size || 9, bold: !!o.bold, color: o.color || K.text }); d.y += 13;
  });
  // Cover
  d.page(); d.y = 230;
  d.text('2.0 CONCEPTS · AUDIO VISUAL ARCHITECTS', M, d.y, { size: 9, bold: true, color: K.brand, spacing: 0.6 }); d.y += 30;
  d.text('MASTER STATEMENT OF WORK', M, d.y, { size: 10, bold: true, color: K.muted, spacing: 0.8 }); d.y += 30;
  para(m.title, { size: 22, bold: true, color: K.ink }); d.y += 6;
  m.meta.forEach((x) => para(x, { color: K.muted }));
  d.y += 24; d.text('Contents', M, d.y, { size: 11, bold: true, color: K.ink }); d.y += 16;
  m.toc.forEach(([no, name]) => { d.text(no + '.', M, d.y, { size: 9.5, color: K.brand, bold: true }); d.text(name, M + 22, d.y, { size: 9.5 }); d.hline(M, M + CW, d.y + 5, K.line); d.y += 18; });
  // Sections, one per page
  m.sections.forEach((s) => {
    d.page();
    d.fill(M, d.y, CW, 3, K.brand); d.y += 24;
    d.text(s.no + '. ' + s.name, M, d.y, { size: 15, bold: true, color: K.ink }); d.y += 22;
    s.blocks.forEach((b) => {
      if (b.p) { para(b.p); d.y += 4; }
      if (b.sub) { d.ensure(30); d.y += 6; para(b.sub, { size: 11, bold: true, color: K.brand }); d.y += 2; }
      if (b.html) {
        plain(b.html).split('\n').map((x) => x.trim()).filter(Boolean).forEach((x) => (/^- /.test(x) ? (d.ensure(13), d.text('-', M, d.y, { size: 9 }), para(x.slice(2), { indent: 12 })) : para(x)));
        d.y += 4;
      }
      if (b.table) {
        const { head, rows, right = [], widths } = b.table;
        const w = widths || head.map(() => CW / head.length);
        const xs = w.map((_, i) => M + w.slice(0, i).reduce((a, c) => a + c, 0));
        const row = (cells, o) => {
          const lines = cells.map((c, i) => wrap(String(c ?? ''), w[i] - 12, 8.5, o.bold));
          const h = Math.max(...lines.map((l) => l.length)) * 11 + 9;
          if (d.ensure(h) && !o.isHead) row(head, { bold: true, isHead: true, bg: K.head, color: K.white });
          if (o.bg) d.fill(M, d.y, CW, h, o.bg);
          lines.forEach((l, i) => l.forEach((t, k) => d.text(t, xs[i] + 6, d.y + 13 + k * 11, { size: 8.5, bold: o.bold, color: o.color || K.text, align: right.includes(i) ? 'right' : 'left', width: w[i] - 12 })));
          d.y += h; d.hline(M, M + CW, d.y, K.line);
        };
        d.ensure(40); row(head, { bold: true, isHead: true, bg: K.head, color: K.white });
        rows.forEach((r) => row(r.cells || r, { bold: !!r.total, bg: r.total ? K.band : '' }));
        d.y += 12;
      }
    });
  });
  // Footer on every page: site · document · page n of N
  pages.forEach((ops, i) => ops.push('BT /F1 7.5 Tf 0 Tc 0.6 0.6 0.6 rg ' + M + ' 26 Td (' + ('www.2point0concepts.com   ' + m.foot + '   Page ' + (i + 1) + ' of ' + pages.length).replace(/[()\\]/g, '').replace(/[^\x20-\x7E]/g, '-') + ') Tj ET'));
  return writePdf(pages);
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Word: an HTML document Word opens natively (.doc), A4 with page breaks between sections.
export function buildSowWord(m) {
  const tbl = ({ head, rows, right = [] }) => '<table><tr>' + head.map((h, i) => '<th' + (right.includes(i) ? ' class="r"' : '') + '>' + esc(h) + '</th>').join('') + '</tr>'
    + rows.map((r) => '<tr' + (r.total ? ' class="t"' : '') + '>' + (r.cells || r).map((c, i) => '<td' + (right.includes(i) ? ' class="r"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</table>';
  const body = '<p class="k">2.0 CONCEPTS · AUDIO VISUAL ARCHITECTS</p><p class="k2">MASTER STATEMENT OF WORK</p><h1>' + esc(m.title) + '</h1>'
    + m.meta.map((x) => '<p class="mu">' + esc(x) + '</p>').join('')
    + '<h3>Contents</h3>' + m.toc.map(([no, n]) => '<p>' + no + '. ' + esc(n) + '</p>').join('')
    + m.sections.map((s) => '<br style="page-break-before:always" clear="all"><h2>' + s.no + '. ' + esc(s.name) + '</h2>' + s.blocks.map((b) => (b.p ? '<p>' + esc(b.p) + '</p>' : b.sub ? '<h3>' + esc(b.sub) + '</h3>' : b.html ? b.html : b.table ? tbl(b.table) : '')).join('')).join('');
  const html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(m.title) + '</title>'
    + '<style>@page{size:595pt 842pt;margin:56pt 50pt}body{font-family:Lato,Calibri,Arial,sans-serif;font-size:10pt;color:#3f3f3f}h1{font-size:22pt;color:#2b2f36}h2{font-size:15pt;color:#2b2f36;border-top:3pt solid #3940a6;padding-top:8pt}h3{font-size:11pt;color:#3940a6}'
    + '.k{color:#3940a6;font-weight:bold;letter-spacing:1pt;margin-top:160pt}.k2{color:#6b6b6b;font-weight:bold}.mu{color:#6b6b6b}table{border-collapse:collapse;width:100%}th{background:#3c3f46;color:#fff;text-align:left;padding:4pt 6pt;font-size:9pt}td{border-bottom:1px solid #e3e8f0;padding:4pt 6pt;font-size:9pt}.r{text-align:right}tr.t td{background:#eef0fd;font-weight:bold}</style></head><body>'
    + body + '<p class="mu">www.2point0concepts.com · ' + esc(m.foot) + '</p></body></html>';
  return new Blob(['﻿', html], { type: 'application/msword' });
}

export const saveSow = (m, kind, name) => saveBlob(kind === 'pdf' ? buildSowPdf(m) : buildSowWord(m), name + (kind === 'pdf' ? '.pdf' : '.doc'));
