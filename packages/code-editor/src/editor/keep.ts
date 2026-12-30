"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { NO_FILES, readFiles, type FileSet } from "../engine";

/** The files this browser keeps under this name, or null for none. */
function readKept(key: string): FileSet | null {
  try {
    const kept = window.localStorage.getItem(key);
    return kept ? readFiles(JSON.parse(kept)) : null;
  } catch {
    // A browser that keeps nothing, or kept something broken: none.
    return null;
  }
}

function writeKept(key: string, set: FileSet) {
  try {
    window.localStorage.setItem(key, JSON.stringify(set));
  } catch {
    // A browser that keeps nothing starts afresh next time.
  }
}

/** How long after the last key the files are kept. */
const KEEP_AFTER = 400;

/**
 * The child's files: the ones the page around the editor gives, or with
 * `keepAs`, the ones this browser keeps. `change` puts new ones in place.
 */
export function useFiles({
  files = NO_FILES,
  keepAs,
  onChange,
}: {
  files?: FileSet;
  keepAs?: string;
  onChange?: (files: FileSet) => void;
}) {
  const [own, setOwn] = useState<FileSet | null>(null);
  /** Kept files are read once the page is here, so it starts without them. */
  const [looked, setLooked] = useState(false);
  const unsaved = useRef<FileSet | null>(null);

  useEffect(() => {
    if (keepAs === undefined) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOwn(readKept(keepAs));
    setLooked(true);
  }, [keepAs]);

  useEffect(() => {
    if (keepAs === undefined) return;
    const keep = () => {
      if (unsaved.current) writeKept(keepAs, unsaved.current);
      unsaved.current = null;
    };
    const timer = own && setTimeout(keep, KEEP_AFTER);
    // A tab that is closed, or put away on a phone, may not come back.
    window.addEventListener("pagehide", keep);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("pagehide", keep);
    };
  }, [own, keepAs]);

  // Leaving the page keeps what the timer hadn't.
  useEffect(
    () => () => {
      if (keepAs !== undefined && unsaved.current)
        writeKept(keepAs, unsaved.current);
      unsaved.current = null;
    },
    [keepAs],
  );

  const set = keepAs === undefined ? files : (own ?? files);
  /** The newest files, for two changes made before the page draws again. */
  const newest = useRef(set);
  useLayoutEffect(() => {
    newest.current = set;
  }, [set]);

  return {
    /** Keeps what the timer hasn't yet. */
    keepNow() {
      if (keepAs !== undefined && unsaved.current)
        writeKept(keepAs, unsaved.current);
      unsaved.current = null;
    },
    set,
    /** The files are the child's own by now, and not what comes before them. */
    ready: keepAs === undefined || looked,
    newest,
    change(next: FileSet) {
      newest.current = next;
      if (keepAs !== undefined) {
        unsaved.current = next;
        setOwn(next);
      }
      onChange?.(next);
    },
  };
}
