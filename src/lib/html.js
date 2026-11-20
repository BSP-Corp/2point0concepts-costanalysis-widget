/* Creator rich-text fields (scopes, terms) arrive as HTML. Keep formatting, drop anything executable. */
const DROP = 'script,style,iframe,object,embed,link,meta,form,input,button,textarea,select';

export function safeHtml(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  doc.querySelectorAll(DROP).forEach((n) => n.remove());
  doc.body.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((a) => {
      const name = a.name.toLowerCase();
      if (name.startsWith('on') || (/^(href|src|xlink:href)$/.test(name) && /^\s*(javascript|data):/i.test(a.value))) el.removeAttribute(a.name);
    });
    if (el.tagName === 'A') { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
  });
  return doc.body.innerHTML;
}

// True when a rich-text value has visible text (Creator stores an empty editor as "<br>" or "<p></p>").
export function hasText(html) {
  return !!html && String(html).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() !== '';
}
