"use client";

import { useCallback, useEffect, useRef } from "react";

import { openFrame, type OpenFrame } from "./open-frame";

/** Pictures that take longer than this to load are too slow to print. */
const READY_IN = 10_000;

/** What came of it: how many pictures are not on the paper, or no paper. */
export type Printed = { missingPictures: number } | "not ready";

/**
 * Prints a page. It goes in a closed frame of its own, out of sight, where
 * only our helper runs: a frame that may open the browser's print window
 * can't have a child's scripts in it.
 */
export function usePaper() {
  const last = useRef<{ close: () => void } | null>(null);
  useEffect(() => () => last.current?.close(), []);

  return useCallback(
    (
      html: string,
      pictures: readonly string[],
      onDone: (printed: Printed) => void,
    ) => {
      // A browser may never say that it has printed. So a paper frame stays
      // until it says so, or until the next one.
      last.current?.close();
      const paper: OpenFrame = openFrame(document.body, html, {
        mode: "printing",
        className: "splat-code-paper",
        pictures,
        onSays(says) {
          if (says.kind === "ready") {
            clearTimeout(timer);
            paper.ask("print");
          } else if (says.kind === "printed") {
            close();
            onDone({ missingPictures: says.missingPictures });
          }
        },
      });
      paper.frame.tabIndex = -1;
      paper.frame.setAttribute("aria-hidden", "true");
      const close = () => {
        clearTimeout(timer);
        paper.close();
      };
      const timer = setTimeout(() => {
        close();
        onDone("not ready");
      }, READY_IN);
      last.current = { close };
    },
    [],
  );
}
