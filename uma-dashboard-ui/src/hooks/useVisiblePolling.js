import { useEffect, useRef } from "react";

// Runs `callback` every `intervalMs` while the tab is visible.
// Hidden tabs stop polling; when the tab becomes visible again the callback
// runs once immediately so the data catches up.
export default function useVisiblePolling(callback, intervalMs, enabled = true) {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled || !intervalMs) return undefined;

    let intervalId = null;
    const tick = () => callbackRef.current?.();
    const start = () => {
      if (intervalId === null) intervalId = window.setInterval(tick, intervalMs);
    };
    const stop = () => {
      if (intervalId !== null) window.clearInterval(intervalId);
      intervalId = null;
    };
    const handleVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        tick();
        start();
      }
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [enabled, intervalMs]);
}
