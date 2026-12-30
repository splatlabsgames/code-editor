"use client";

import { useCallback, useEffect, useState } from "react";

function writeNote(key: string, page: string | null) {
  try {
    if (page === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, page);
  } catch {
    // A browser that keeps nothing can't say what happened last time.
  }
}

// twin-guard-ignore -- a public package can't import from an app.
function readNote(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // The same.
    return null;
  }
}

const BEAT = 500;
/** This long with no beat, and the tab was frozen. */
const FROZEN = 2_000;
/** For this long after that, a tab that closes does so because of it. */
const THAWED = 5_000;

/**
 * A note in this browser that a page's scripts are running. In some browsers
 * a script that never ends freezes the whole tab, and all a child can do is
 * close it. The note stays, and the next visit finds it. A page that is left
 * or put away in any other way takes its note with it.
 */
export function useRunNote(key: string, running: string | null) {
  /** The page whose script didn't finish last time. */
  const [stuck, setStuck] = useState<string | null>(null);

  useEffect(() => {
    const found = readNote(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (found !== null) setStuck(found);
    writeNote(key, null);
  }, [key]);

  useEffect(() => {
    if (running === null) return;
    let beatAt = Date.now();
    let frozeAt = 0;
    const beat = () => {
      const now = Date.now();
      if (now - beatAt > FROZEN) frozeAt = now;
      beatAt = now;
    };
    const timer = setInterval(beat, BEAT);
    // Firefox ends the loop when its tab is closed. Then all goes on for a
    // moment, and the page is left as if nothing was wrong.
    const leave = () => {
      beat();
      if (beatAt - frozeAt > THAWED) writeNote(key, null);
    };
    const turn = () => {
      if (document.visibilityState === "hidden") return leave();
      beatAt = Date.now();
      writeNote(key, running);
    };
    turn();
    document.addEventListener("visibilitychange", turn);
    window.addEventListener("pagehide", leave);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", turn);
      window.removeEventListener("pagehide", leave);
      writeNote(key, null);
    };
  }, [key, running]);

  /** Writes the note before the scripts start. */
  const begin = useCallback(
    (page: string) => {
      setStuck(null);
      writeNote(key, page);
    },
    [key],
  );
  return { stuck, begin };
}
