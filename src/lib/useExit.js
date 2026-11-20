import { useEffect, useState } from 'react';

// Keeps a pop-up mounted for `ms` after it closes so it can play its closing animation.
export function useExit(open, ms = 240) {
  const [mounted, setMounted] = useState(open);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (open) { setMounted(true); setLeaving(false); return undefined; }
    if (!mounted) return undefined;
    setLeaving(true);
    const timer = setTimeout(() => { setMounted(false); setLeaving(false); }, ms);
    return () => clearTimeout(timer);
  }, [open]);   // eslint-disable-line react-hooks/exhaustive-deps
  return [mounted, leaving];
}
