"use client";

import { useEffect } from "react";

/**
 * Keep a view fresh across devices: re-run `fn` on an interval, and immediately
 * when the tab regains focus or becomes visible again. `fn` should be stable
 * (wrap it in useCallback).
 */
export function usePoll(fn: () => void, ms = 15000): void {
  useEffect(() => {
    const id = setInterval(fn, ms);
    const onFocus = () => fn();
    const onVisible = () => {
      if (document.visibilityState === "visible") fn();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fn, ms]);
}
