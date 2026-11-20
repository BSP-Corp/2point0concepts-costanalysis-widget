import { forwardRef, useLayoutEffect, useRef } from 'react';

// Text field that wraps long values onto more lines (the box grows to fit) instead of hiding them like an <input>.
// Single-line fields keep input behaviour: Enter adds no line break and submits the surrounding form, if any.
const AutoText = forwardRef(function AutoText({ multiline, onKeyDown, className, ...props }, ref) {
  const own = useRef(null);
  const setRef = (node) => { own.current = node; if (typeof ref === 'function') ref(node); else if (ref) ref.current = node; };
  useLayoutEffect(() => { const t = own.current; if (t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; } });
  const keyDown = (e) => {
    if (onKeyDown) onKeyDown(e);
    if (!multiline && e.key === 'Enter' && !e.defaultPrevented) {
      e.preventDefault();
      if (e.currentTarget.form) e.currentTarget.form.requestSubmit();
    }
  };
  return <textarea rows={multiline ? 2 : 1} {...props} ref={setRef} onKeyDown={keyDown} className={(className || '') + ' auto-text'} />;
});
export default AutoText;
