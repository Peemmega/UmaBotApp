import { useEffect, useRef, useState } from "react";

// Animates a number toward `target`; skipped when the user prefers reduced motion.
export default function useCountUp(target, duration = 600) {
  const end = Number(target) || 0;
  const [value, setValue] = useState(end);
  const fromRef = useRef(0);
  const firstRun = useRef(true);

  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(end);
      return undefined;
    }
    const from = firstRun.current ? 0 : fromRef.current;
    firstRun.current = false;
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(from + (end - from) * eased);
      fromRef.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [end, duration]);

  return value;
}
