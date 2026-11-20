import { useLayoutEffect, useRef, useState } from 'react';

// Sliding selection pill: measures the selected item inside `ref` and returns its box.
// `ready` turns on after the first placement, so the pill does not slide in on load.
export function useThumb(selector, dep) {
  const ref = useRef(null);
  const [thumb, setThumb] = useState(null);
  useLayoutEffect(() => {
    const place = () => {
      const el = ref.current && ref.current.querySelector(selector);
      if (el) setThumb((t) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, ready: !!t }));
    };
    place();
    const ro = typeof ResizeObserver !== 'undefined' && ref.current ? new ResizeObserver(place) : null;
    if (ro) ro.observe(ref.current);
    window.addEventListener('resize', place);
    return () => { window.removeEventListener('resize', place); if (ro) ro.disconnect(); };
  }, [selector, dep]);
  const style = thumb ? { width: thumb.w, height: thumb.h, transform: 'translate3d(' + thumb.x + 'px,' + thumb.y + 'px,0)' } : null;
  return [ref, thumb, style];
}
