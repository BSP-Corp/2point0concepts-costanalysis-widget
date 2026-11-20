/* Quotation PDF — client-facing layout. Dependency-free PDF 1.4 writer, A4, Helvetica / Helvetica-Bold.
   Same data as before (deal, quotation, AV packages → lines, package totals, quote total, scopes, payment terms).
   Amounts are converted to the selected display currency before they reach this file. */

// Helvetica / Helvetica-Bold advance widths for ASCII 32–126 (Adobe AFM), used for alignment and wrapping.
const HELV = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const HELV_B = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];

const PW = 595, PH = 842, M = 40, CW = PW - 2 * M, BOTTOM = PH - 58;
const C = {
  ink: '#1e1b4b', text: '#334155', muted: '#64748b', faint: '#94a3b8', line: '#e2e8f0',
  brand: '#3730a3', panel: '#f7f8fa', head: '#f1f3f6', pkg: '#eef0f4', zebra: '#fafbfc', white: '#ffffff'
};

const ascii = (value) => String(value == null ? '' : value)
  .replace(/[‘’‚′]/g, "'").replace(/[“”„″]/g, '"')
  .replace(/[–—−]/g, '-').replace(/[•●▪]/g, '-').replace(/×/g, 'x')
  .replace(/…/g, '...').replace(/[   ]/g, ' ')
  .normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^\x20-\x7E\n]/g, '-');
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const num = (v) => (Math.round(v * 100) / 100).toString();
const money = (value) => (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rgb = (hex) => { const h = hex.replace('#', ''); return [0, 2, 4].map((i) => num(parseInt(h.slice(i, i + 2), 16) / 255)).join(' '); };

export const textWidth = (str, size, bold) => {
  const table = bold ? HELV_B : HELV;
  let w = 0;
  for (const ch of ascii(str)) w += table[ch.charCodeAt(0) - 32] || 556;
  return (w * size) / 1000;
};

// Word wrap by measured width; over-long words are split.
export function wrap(text, maxWidth, size, bold) {
  const out = [];
  ascii(text).split('\n').forEach((para) => {
    let line = '';
    para.split(/\s+/).filter(Boolean).forEach((word) => {
      let w = word;
      while (textWidth(w, size, bold) > maxWidth) {
        let cut = w.length - 1;
        while (cut > 1 && textWidth(w.slice(0, cut), size, bold) > maxWidth) cut -= 1;
        if (line) { out.push(line); line = ''; }
        out.push(w.slice(0, cut));
        w = w.slice(cut);
      }
      const next = line ? line + ' ' + w : w;
      if (textWidth(next, size, bold) > maxWidth && line) { out.push(line); line = w; } else line = next;
    });
    out.push(line);
  });
  while (out.length > 1 && out[out.length - 1] === '') out.pop();
  return out.length ? out : [''];
}

export function makeDoc(onPage) {
  const pages = [];
  let ops = null;
  const d = {
    y: M,
    page() { ops = []; pages.push(ops); d.y = M; onPage(d, pages.length); },
    fill(x, y, w, h, color) { ops.push(rgb(color) + ' rg ' + num(x) + ' ' + num(PH - y - h) + ' ' + num(w) + ' ' + num(h) + ' re f'); },
    round(x, y, w, h, r, color) {
      const k = 0.5523 * r, X = x, Y = PH - y - h;
      ops.push(rgb(color) + ' rg ' + [
        num(X + r) + ' ' + num(Y) + ' m', num(X + w - r) + ' ' + num(Y) + ' l',
        num(X + w - r + k) + ' ' + num(Y) + ' ' + num(X + w) + ' ' + num(Y + r - k) + ' ' + num(X + w) + ' ' + num(Y + r) + ' c',
        num(X + w) + ' ' + num(Y + h - r) + ' l',
        num(X + w) + ' ' + num(Y + h - r + k) + ' ' + num(X + w - r + k) + ' ' + num(Y + h) + ' ' + num(X + w - r) + ' ' + num(Y + h) + ' c',
        num(X + r) + ' ' + num(Y + h) + ' l',
        num(X + r - k) + ' ' + num(Y + h) + ' ' + num(X) + ' ' + num(Y + h - r + k) + ' ' + num(X) + ' ' + num(Y + h - r) + ' c',
        num(X) + ' ' + num(Y + r) + ' l',
        num(X) + ' ' + num(Y + r - k) + ' ' + num(X + r - k) + ' ' + num(Y) + ' ' + num(X + r) + ' ' + num(Y) + ' c'
      ].join(' ') + ' f');
    },
    hline(x1, x2, y, color, width = 0.6) { ops.push(rgb(color) + ' RG ' + width + ' w ' + num(x1) + ' ' + num(PH - y) + ' m ' + num(x2) + ' ' + num(PH - y) + ' l S'); },
    // y = text baseline measured from the top of the page
    text(str, x, y, { size = 9, bold = false, color = C.text, align = 'left', width = 0, spacing = 0 } = {}) {
      const s = ascii(str).replace(/\n/g, ' ');
      if (!s) return;
      const w = textWidth(s, size, bold) + spacing * s.length;
      const tx = align === 'right' ? x + width - w : align === 'center' ? x + (width - w) / 2 : x;
      ops.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + size + ' Tf ' + spacing + ' Tc ' + rgb(color) + ' rg ' + num(tx) + ' ' + num(PH - y) + ' Td (' + esc(s) + ') Tj ET');
    },
    // Start a new page when `h` does not fit; returns true when it did.
    ensure(h, onNew) { if (d.y + h <= BOTTOM) return false; d.page(); if (onNew) onNew(); return true; }
  };
  return { d, pages };
}

export function writePdf(pages) {
  const enc = new TextEncoder();
  const objects = [];
  const pageIds = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  pages.forEach((ops, i) => {
    const pageId = 5 + i * 2, contentId = pageId + 1;
    pageIds.push(pageId);
    const stream = ops.join('\n');
    objects[contentId] = '<< /Length ' + enc.encode(stream).length + ' >>\nstream\n' + stream + '\nendstream';
    objects[pageId] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + contentId + ' 0 R >>';
  });
  objects[2] = '<< /Type /Pages /Kids [' + pageIds.map((id) => id + ' 0 R').join(' ') + '] /Count ' + pageIds.length + ' >>';
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = enc.encode(pdf).length;
    pdf += id + ' 0 obj\n' + objects[id] + '\nendobj\n';
  }
  const xref = enc.encode(pdf).length;
  pdf += 'xref\n0 ' + objects.length + '\n0000000000 65535 f \n';
  for (let id = 1; id < objects.length; id += 1) pdf += String(offsets[id]).padStart(10, '0') + ' 00000 n \n';
  pdf += 'trailer\n<< /Size ' + objects.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  return new Blob([pdf], { type: 'application/pdf' });
}

// Rich text (Creator scopes) → plain paragraphs for the PDF.
export const plain = (html) => {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(String(html).replace(/<li[^>]*>/gi, '\n- ').replace(/<(br|\/p|\/li|\/div)[^>]*>/gi, '\n'), 'text/html');
  return (doc.body.textContent || '').replace(/ /g, ' ').trim();
};

const issued = (value) => {
  const d = new Date(value || Date.now());
  return isNaN(d) ? String(value) : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/* Layout follows the client's Zoho Books quotation (EST002232): logo + "Quotation # …" header, letterhead, Bill To with
   dates on the right, dark table header, rows grouped by AV package, Sub Total / grey Total band, then payment terms,
   scopes and terms. Only the presentation is defined here; all values come from the quote data. */
const K = { ink: '#333333', text: '#3f3f3f', muted: '#6b6b6b', faint: '#9a9a9a', line: '#e3e3e3', head: '#3c3c3c', band: '#f2f2f2', white: '#ffffff' };
const TCOLS = [
  { label: '#', w: 34 },
  { label: 'Items & Description', w: 271 },
  { label: 'Qty', w: 60, align: 'right' },
  { label: 'Rate', w: 75, align: 'right' },
  { label: 'Amount', w: 75, align: 'right' }
];
const CPAD = 8;
const qtyText = (v) => (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const shortDate = (value) => {
  const d = new Date(value || Date.now());
  return isNaN(d) ? String(value || '') : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};
const coverText = (l) => {
  const years = (Number(l.warranty) || 0) + (Number(l.extendedWarranty) || 0);
  return years > 0 ? years + (years === 1 ? ' Year' : ' Years') + ' Warranty' : '';
};

/* q = { deal, costing, quote, versionLabel, currency, workPackages, lines, paymentTerms, scopes, quoteTotal, taxRate, company }
   lines / paymentTerms amounts are already in `currency`. */
export function buildQuotePdf(q) {
  const { deal, costing, quote, currency } = q;
  const co = q.company || {};
  const colX = [];
  TCOLS.reduce((x, c) => { colX.push(x); return x + c.w; }, M);

  const tableHead = (doc) => {
    doc.fill(M, doc.y, CW, 24, K.head);
    TCOLS.forEach((c, i) => doc.text(c.label, colX[i] + CPAD, doc.y + 15.5, { size: 8.5, bold: true, color: K.white, align: c.align || 'left', width: c.w - 2 * CPAD }));
    doc.y += 24;
  };
  const { d, pages } = makeDoc((doc, n) => {
    if (n > 1) doc.y = M + 6;
  });
  d.page();

  // ---- Header: logo (left) · Quotation # (right) ----
  const ly = M + 26;
  d.round(M, ly - 20, 16, 16, 8, '#1a1a1a');
  d.text('2', M, ly - 8.5, { size: 9, bold: true, color: K.white, align: 'center', width: 16 });
  d.round(M + 6.5, ly - 2.5, 3, 3, 1.5, '#1a1a1a');
  d.round(M, ly + 2, 16, 16, 8, '#1a1a1a');
  d.text('0', M, ly + 13.5, { size: 9, bold: true, color: K.white, align: 'center', width: 16 });
  d.text(co.brand || '', M + 24, ly - 1, { size: 8, bold: true, color: '#1a1a1a' });
  d.text(co.tagline || '', M + 24, ly + 8, { size: 6.5, color: K.muted });
  d.text('Quotation', M, M + 22, { size: 28, color: '#1a1a1a', align: 'right', width: CW });
  d.text('# ' + quote.quoteNumber, M, M + 40, { size: 9.5, bold: true, color: K.muted, align: 'right', width: CW });

  // ---- Letterhead ----
  let y = M + 86;
  if (co.legalName) { d.text(co.legalName, M, y, { size: 9, bold: true, color: K.ink }); y += 12.5; }
  (co.address || []).concat(co.taxId ? [co.taxId] : []).forEach((t) => { d.text(t, M, y, { size: 9, color: K.text }); y += 12.5; });

  // ---- Bill To (left) · dates / reference (right) ----
  y += 18;
  const billTop = y;
  d.text('Bill To', M, y, { size: 9.5, color: K.text }); y += 13;
  wrap(deal.accountName || deal.title || '-', 270, 9.5, true).forEach((t) => { d.text(t, M, y, { size: 9.5, bold: true, color: K.ink }); y += 12.5; });
  const billLines = [deal.accountName ? deal.title : ''].filter(Boolean);
  billLines.forEach((t) => wrap(t, 270, 9, false).forEach((x) => { d.text(x, M, y, { size: 9, color: K.text }); y += 12.5; }));
  const meta = [['Estimate Date :', shortDate(quote.createdAt)], ['Version :', q.versionLabel || '-'], ['Currency :', currency]];
  const ref = costing.name || deal.site || '';
  if (ref) meta.push(['Reference# :', ref]);
  let ry = Math.max(billTop + 26, y - meta.length * 18);
  meta.forEach(([k, v]) => {
    const vals = wrap(v, 120, 9, false);
    d.text(k, M + CW - 270, ry, { size: 9.5, color: K.muted, align: 'right', width: 130 });
    vals.forEach((t, i) => d.text(t, M + CW - 125, ry + i * 11, { size: 9, color: K.ink, align: 'right', width: 125 }));
    ry += Math.max(18, vals.length * 11 + 7);
  });
  d.y = Math.max(y, ry) + 14;

  // ---- Items table, grouped by AV package ----
  tableHead(d);
  let no = 0;
  let grand = 0;
  q.workPackages.forEach((wp) => {
    const pkg = q.lines.filter((l) => l.workPackageId === wp.id);
    if (!pkg.length) return;
    if (d.ensure(28 + 40)) tableHead(d);
    d.text(wrap(wp.name, CW - 2 * CPAD, 8.5, true)[0], M + CPAD, d.y + 17, { size: 8.5, bold: true, color: '#1a1a1a' });
    d.y += 26;
    d.hline(M, M + CW, d.y, K.line, 0.7);
    pkg.forEach((l) => {
      no += 1;
      const total = l.unitPrice * l.quantity;
      grand += total;
      const title = [l.brand, l.model].filter(Boolean).join(' ') || l.sku || l.description || '-';
      const titleLines = wrap(title, TCOLS[1].w - 2 * CPAD, 8.5, false);
      const detail = [title === l.description ? '' : l.description, coverText(l)].filter(Boolean).join('  |  ');
      const detailLines = detail ? wrap(detail, TCOLS[1].w - 2 * CPAD, 8, false) : [];
      const h = 16 + titleLines.length * 11 + detailLines.length * 10.5 + 8;
      if (d.ensure(h)) tableHead(d);
      const base = d.y + 17;
      d.text(String(no), colX[0] + CPAD, base, { size: 8.5, color: K.text });
      titleLines.forEach((t, k) => d.text(t, colX[1] + CPAD, base + k * 11, { size: 8.5, color: K.text }));
      detailLines.forEach((t, k) => d.text(t, colX[1] + CPAD, base + titleLines.length * 11 + k * 10.5, { size: 8, color: K.muted }));
      d.text(qtyText(l.quantity), colX[2] + CPAD, base, { size: 8.5, color: K.text, align: 'right', width: TCOLS[2].w - 2 * CPAD });
      d.text(money(l.unitPrice), colX[3] + CPAD, base, { size: 8.5, color: K.text, align: 'right', width: TCOLS[3].w - 2 * CPAD });
      d.text(money(total), colX[4] + CPAD, base, { size: 8.5, color: K.text, align: 'right', width: TCOLS[4].w - 2 * CPAD });
      d.y += h;
      d.hline(M, M + CW, d.y, K.line, 0.7);
    });
  });
  const quoteTotal = q.lines.length ? grand : q.quoteTotal;

  // ---- Totals ----
  d.ensure(80);
  const lx = M + CW - 270, lw = 160, vx = M + CW - 110, vw = 110 - CPAD;
  const taxRate = Number(q.taxRate) || 0;                                  // entity VAT (UAE 5%, Saudi Arabia 15%)
  const taxAmount = Math.round(quoteTotal * taxRate) / 100;
  const grandTotal = Math.round((quoteTotal + taxAmount) * 100) / 100;
  d.text('Sub Total', lx, d.y + 22, { size: 9.5, color: K.text, align: 'right', width: lw });
  d.text(money(quoteTotal), vx, d.y + 22, { size: 9.5, color: K.text, align: 'right', width: vw });
  d.y += 20;
  d.text('VAT (' + taxRate + '%)', lx, d.y + 22, { size: 9.5, color: K.text, align: 'right', width: lw });
  d.text(money(taxAmount), vx, d.y + 22, { size: 9.5, color: K.text, align: 'right', width: vw });
  d.y += 36;
  d.fill(M + CW - 285, d.y, 285, 32, K.band);
  d.text('Total', lx, d.y + 20, { size: 10, bold: true, color: '#1a1a1a', align: 'right', width: lw });
  d.text(currency + ' ' + money(grandTotal), vx - 30, d.y + 20, { size: 10, bold: true, color: '#1a1a1a', align: 'right', width: vw + 30 });
  d.y += 32 + 10;
  d.hline(M - 8, M + CW + 8, d.y, K.line, 0.7);
  d.y += 30;

  // ---- Section heading (Zoho Books style: light grey title) ----
  const heading = (title, keep) => { d.ensure(30 + keep); d.text(title, M, d.y, { size: 12, color: K.muted }); d.y += 14; };

  // ---- Payment terms ----
  if (q.paymentTerms.length) {
    heading('Payment Terms', 24 + 30);
    const pc = [{ label: 'Milestone', w: 150 }, { label: '% of Total', w: 70, align: 'right' }, { label: 'Amount (' + currency + ')', w: 105, align: 'right' }, { label: 'Terms', w: CW - 325 }];
    const px = [];
    pc.reduce((x, c) => { px.push(x); return x + c.w; }, M);
    const head = () => {
      d.fill(M, d.y, CW, 24, K.head);
      pc.forEach((c, i) => d.text(c.label, px[i] + CPAD, d.y + 15.5, { size: 8.5, bold: true, color: K.white, align: c.align || 'left', width: c.w - 2 * CPAD }));
      d.y += 24;
    };
    head();
    q.paymentTerms.forEach((t) => {
      const amt = t.amount > 0 ? t.amount : (grandTotal * t.percentage) / 100;
      const name = wrap(t.name || 'Milestone ' + t.milestone, pc[0].w - 2 * CPAD, 8.5, false);
      const terms = wrap(t.terms || '-', pc[3].w - 2 * CPAD, 8.5, false);
      const h = Math.max(name.length, terms.length) * 11 + 18;
      if (d.ensure(h)) head();
      const base = d.y + 17;
      name.forEach((x, k) => d.text(x, px[0] + CPAD, base + k * 11, { size: 8.5, color: K.text }));
      d.text(t.percentage + '%', px[1] + CPAD, base, { size: 8.5, color: K.text, align: 'right', width: pc[1].w - 2 * CPAD });
      d.text(money(amt), px[2] + CPAD, base, { size: 8.5, color: K.text, align: 'right', width: pc[2].w - 2 * CPAD });
      terms.forEach((x, k) => d.text(x, px[3] + CPAD, base + k * 11, { size: 8.5, color: K.text }));
      d.y += h;
      d.hline(M, M + CW, d.y, K.line, 0.7);
    });
    d.y += 28;
  }

  // ---- Scopes (Terms & Conditions last, as in the sample) ----
  const scopes = (q.scopes || []).slice().sort((a, b) => (a.key === 'terms') - (b.key === 'terms'));
  scopes.forEach((s) => {
    const text = plain(s.html);
    if (!text) return;
    heading(s.title || '', 24);
    d.y += 4;
    text.split('\n').map((p) => p.trim()).filter(Boolean).forEach((p) => {
      const bullet = /^- /.test(p);
      wrap(bullet ? p.slice(2) : p, CW - (bullet ? 14 : 0), 8.5, false).forEach((t, k) => {
        d.ensure(12);
        if (bullet && k === 0) d.text('-', M, d.y, { size: 8.5, color: K.text });
        d.text(t, M + (bullet ? 12 : 0), d.y, { size: 8.5, color: K.text });
        d.y += 12;
      });
      d.y += 2;
    });
    d.y += 22;
  });

  // ---- Page number (bottom right, as in the sample) ----
  pages.forEach((ops, i) => {
    const label = String(i + 1);
    ops.push('BT /F1 7.5 Tf 0 Tc ' + rgb(K.faint) + ' rg ' + num(M + CW - textWidth(label, 7.5, false)) + ' 26 Td (' + label + ') Tj ET');
  });
  return writePdf(pages);
}

export function quoteFileName(quote, deal) {
  return quote.quoteNumber + '-' + String(deal.title || 'quotation').replace(/[^a-z0-9]+/gi, '-') + '.pdf';
}

// Save a blob. The anchor is attached to the document (Firefox), the URL revoked after the browser has taken it.
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
