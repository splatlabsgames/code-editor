"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@splatlabsgames/ui";

import type { SaidLine } from "../engine";

/** The most lines that are held. The oldest go first. */
const MOST_LINES = 200;

/** The lines so far, with these after them. */
export function addLines(
  lines: readonly SaidLine[],
  more: readonly SaidLine[],
) {
  const cleared = more.map((one) => one.how).lastIndexOf("clear");
  return cleared < 0
    ? [...lines, ...more].slice(-MOST_LINES)
    : more.slice(cleared + 1);
}

/** Where a mistake is: "script.js, line 4: ". */
function placeOf({ file, line }: SaidLine) {
  if (file === null) return "";
  const name = file.split("/").at(-1);
  return line === null ? `${name}: ` : `${name}, line ${line}: `;
}

/** What each kind of line is called, for who can't see its color. */
const KINDS = {
  log: "",
  clear: "",
  warn: "Warning",
  error: "Error",
  mistake: "Mistake",
};

/** What a page's scripts say, and the buttons to run and stop them. */
export function Said({
  lines,
  state,
  hasScripts,
  stuckBefore,
  onRun,
  onStop,
}: {
  lines: readonly SaidLine[];
  /** `stuck`: they run, and don't answer. */
  state: "still" | "running" | "stuck";
  hasScripts: boolean;
  /** The page whose script didn't finish last time. */
  stuckBefore: string | null;
  onRun: () => void;
  onStop: () => void;
}) {
  const title = useId();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The newest line is at the end.
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lines]);

  return (
    <div className="splat-code-said" role="group" aria-labelledby={title}>
      <strong id={title}>What the page said</strong>
      {state === "stuck" ? (
        <div className="splat-code-stuck" role="alert">
          <p>
            The script hasn&apos;t finished. Look for a loop that never ends.
          </p>
          <Button look="danger" onClick={onStop}>
            Stop the script
          </Button>
        </div>
      ) : null}
      {state === "still" ? (
        <>
          {stuckBefore === null ? null : (
            <p className="splat-code-stuck" role="alert">
              Your script in &quot;{stuckBefore}&quot; did not finish last time,
              so it is switched off. Look for a loop that never ends, then press
              Run.
            </p>
          )}
          {hasScripts ? (
            <p>
              The scripts on this page are still. Press Run to start them.{" "}
              {/* A phone has the title bar's one in a menu. */}
              <Button className="splat-code-run-here" onClick={onRun}>
                Run
              </Button>
            </p>
          ) : null}
        </>
      ) : state === "stuck" && !lines.length ? null : (
        <div
          className="splat-code-lines"
          role="log"
          aria-labelledby={title}
          // It scrolls, and has nothing in it that takes the focus.
          tabIndex={0}
          ref={listRef}
        >
          {lines.length ? (
            lines.map((one, at) => (
              <div key={at} className="splat-code-line" data-how={one.how}>
                {KINDS[one.how] ? <b>{KINDS[one.how]}. </b> : null}
                {placeOf(one)}
                {one.words}
              </div>
            ))
          ) : (
            <p>
              {hasScripts
                ? "Nothing yet. A script can say something here with console.log."
                : "This page has no scripts."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
