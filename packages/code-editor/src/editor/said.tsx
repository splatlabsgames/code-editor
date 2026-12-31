"use client";

import { useEffect, useId, useRef } from "react";
import {
  faBan,
  faCircleXmark,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button, Tabs } from "@splatlabsgames/ui";

import { plainMistake, type SaidLine } from "../engine";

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

/** A line's words. A mistake is in our words first, then the browser's. */
function Words({ how, words }: SaidLine) {
  const plain = how === "mistake" ? plainMistake(words) : null;
  if (plain === null) return words;
  return (
    <>
      {plain} <small>The browser says: {words}</small>
    </>
  );
}

/** A picture for each kind of line that stands out. */
const MARKS = {
  log: null,
  clear: null,
  warn: faTriangleExclamation,
  error: faCircleXmark,
  mistake: faCircleXmark,
};

const TABS = [{ id: "console", name: "Console" }];

/** How many errors or warnings are in the list. */
function Count({
  how,
  count,
  name,
}: {
  how: "error" | "warn";
  count: number;
  name: string;
}) {
  if (count === 0) return null;
  return (
    <span className="splat-code-said-count" data-how={how}>
      <FontAwesomeIcon icon={MARKS[how]} aria-hidden="true" /> {count}
      <span className="splat-hidden">
        {" "}
        {name}
        {count === 1 ? "" : "s"}
      </span>
    </span>
  );
}

/**
 * A pretend developer console: what a page's scripts say, and the buttons to
 * run and stop them.
 */
export function Said({
  lines,
  state,
  hasPage,
  hasScripts,
  stuckBefore,
  onRun,
  onStop,
  onClear,
}: {
  lines: readonly SaidLine[];
  /** `stuck`: they run, and don't answer. */
  state: "still" | "running" | "stuck";
  /** The browser shows a page, and not a notice in its place. */
  hasPage: boolean;
  hasScripts: boolean;
  /** The page whose script didn't finish last time. */
  stuckBefore: string | null;
  onRun: () => void;
  onStop: () => void;
  /** Takes the lines so far out of the list. */
  onClear: () => void;
}) {
  const panel = useId();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The newest line is at the end.
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lines]);
  const warnings = lines.filter((one) => one.how === "warn").length;
  const errors = lines.filter(
    (one) => one.how === "error" || one.how === "mistake",
  ).length;
  const noScripts = hasPage ? (
    <p className="splat-code-said-note">This page has no scripts.</p>
  ) : null;

  return (
    <div className="splat-code-said" role="group" aria-label="Developer tools">
      <div className="splat-code-said-top">
        <Tabs
          label="Developer tools"
          tabs={TABS}
          open="console"
          panel={panel}
          // There is only one, so far.
          onOpen={() => {}}
        />
        {errors || warnings ? (
          <div className="splat-code-said-counts">
            <Count how="error" count={errors} name="error" />
            <Count how="warn" count={warnings} name="warning" />
          </div>
        ) : null}
        <button
          type="button"
          className="splat-code-said-clear"
          aria-label="Clear the console"
          title="Clear the console"
          // Not `disabled`: that would drop the focus of whoever pressed it.
          aria-disabled={lines.length ? undefined : true}
          onClick={() => {
            if (lines.length) onClear();
          }}
        >
          <FontAwesomeIcon icon={faBan} aria-hidden="true" />
        </button>
      </div>
      <div
        className="splat-code-said-body"
        role="tabpanel"
        id={panel}
        aria-label="Console"
      >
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
                Your script in &quot;{stuckBefore}&quot; did not finish last
                time, so it is switched off. Look for a loop that never ends,
                then press Run.
              </p>
            )}
            {hasScripts ? (
              <p className="splat-code-said-note">
                The scripts on this page are still. Press Run to start them.{" "}
                {/* A phone has the title bar's one in a menu. */}
                <Button className="splat-code-run-here" onClick={onRun}>
                  Run
                </Button>
              </p>
            ) : (
              noScripts
            )}
          </>
        ) : state === "stuck" && !lines.length ? null : (
          <div
            className="splat-code-lines"
            role="log"
            aria-label="What the page said"
            // It scrolls, and has nothing in it that takes the focus.
            tabIndex={0}
            ref={listRef}
          >
            {lines.length ? (
              lines.map((one, at) => (
                <div key={at} className="splat-code-line" data-how={one.how}>
                  {MARKS[one.how] ? (
                    <span className="splat-code-line-mark" aria-hidden="true">
                      <FontAwesomeIcon icon={MARKS[one.how]!} />
                    </span>
                  ) : null}
                  {KINDS[one.how] ? <b>{KINDS[one.how]}. </b> : null}
                  {placeOf(one)}
                  <Words {...one} />
                </div>
              ))
            ) : hasScripts ? (
              <p className="splat-code-said-note">
                Nothing yet. A script can say something here with console.log.
              </p>
            ) : (
              noScripts
            )}
          </div>
        )}
      </div>
    </div>
  );
}
