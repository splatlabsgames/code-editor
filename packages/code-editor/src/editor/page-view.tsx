"use client";

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from "react";

import {
  PAGE_SIZES,
  type FrameSays,
  type Look,
  type PageSize,
} from "../engine";
import { openFrame, type OpenFrame, type SiteFacts } from "./open-frame";

type Showing = {
  load: number;
  open: OpenFrame;
  /** How far down it is. */
  top: number;
};

/**
 * What a page asks the pretend browser for, what it says, and that it is
 * gone. Or that its script doesn't end, or did in the end.
 */
export type PageNews =
  | Extract<
      FrameSays,
      { kind: "link" | "form" | "history" | "left" | "said" | "look" | "alert" }
    >
  /** It has loaded in a run: its scripts have had their first go. */
  | { kind: "ran" }
  | { kind: "stuck"; is: boolean }
  /** What the browser said of these styles, a letter for each. */
  | { kind: "knows"; asks: readonly (readonly string[])[]; known: string };

/** A page that hasn't said it is ready by now is shown as it is. */
const LONGEST_WAIT = 1_500;
/** A page too short to scroll never says that it did. */
const SCROLL_WAIT = 150;

/** A page that hasn't given its copy by now has a script that doesn't end. */
const COPY_WAIT = 1_500;

/** What can be asked of the page that shows. */
export type PageHandle = {
  /** The page as it is now, to print. Null if it doesn't answer. */
  copy: () => Promise<string | null>;
};

/** How often a page that runs is asked if it is there. */
const ASK_EVERY = 500;
/** How many times it may not answer before it is said to be stuck. */
const MOST_MISSED = 4;

/** Asks again and again if a page is there, and says when that changes. */
function watchOver(ask: () => void, onStuck: (is: boolean) => void) {
  let missed = 0;
  // Counted, not timed: a computer that was asleep has missed nothing.
  const timer = setInterval(() => {
    missed += 1;
    if (missed === MOST_MISSED) onStuck(true);
    ask();
  }, ASK_EVERY);
  return {
    answered() {
      if (missed >= MOST_MISSED) onStuck(false);
      missed = 0;
    },
    /** It was asked, and hasn't answered yet. */
    isWaiting: () => missed > 0,
    stop: () => clearInterval(timer),
  };
}

/**
 * A page in the pretend browser. While a child types, each new copy of the
 * page is made ready behind the last one and then takes its place, as far
 * down as that one was: so it changes and doesn't flash. A page that is loaded
 * anew starts at its top, or at the part its address asks for.
 */
export function PageView({
  ref,
  load,
  turn,
  part,
  run,
  html,
  pictures,
  site,
  looks,
  asks,
  size,
  onNews,
}: {
  ref?: Ref<PageHandle>;
  /** A number for each time a page is loaded. */
  load: number;
  /** A number for each time the browser goes anywhere, on this page too. */
  turn: number;
  /** The part of the page to show, with its mark: `#dogs`, or "". */
  part: string;
  /** A number for each run of its scripts, or 0 to keep them still. */
  run: number;
  /** The page, joined to its files. */
  html: string;
  /** The address of every picture it may show. */
  pictures: readonly string[];
  /** What its scripts may ask for in a run. */
  site: SiteFacts;
  /** What a lesson's goals ask of the page, each time it is drawn. */
  looks: readonly Look[];
  /** The styles to ask its browser about, each a name and a value. */
  asks: readonly (readonly string[])[];
  /** Draws it as wide as a phone, or a wide screen, and fits that in. */
  size?: PageSize;
  onNews: (news: PageNews) => void;
}) {
  const placeRef = useRef<HTMLDivElement>(null);
  const showing = useRef<Showing | null>(null);
  /** A script in one of the frames doesn't end, or may not. */
  const isStuck = useRef(false);
  const newest = useRef({ load, part, run, site, looks, size, onNews });
  useEffect(() => {
    newest.current = { load, part, run, site, looks, size, onNews };
  });

  // A page drawn wider than its place is shown smaller, to fit.
  const width = size ? PAGE_SIZES[size] : 0;
  useEffect(() => {
    const place = placeRef.current!;
    if (!width || typeof ResizeObserver === "undefined") return;
    const fit = () =>
      place.style.setProperty(
        "--splat-code-page-scale",
        String(Math.min(1, place.clientWidth / width) || 1),
      );
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(place);
    return () => watch.disconnect();
  }, [width]);

  /** Who waits for a copy of the page. */
  const onCopy = useRef<((html: string) => void) | null>(null);
  useImperativeHandle(
    ref,
    () => ({
      copy: () =>
        new Promise((done) => {
          const timer = setTimeout(() => done(null), COPY_WAIT);
          onCopy.current = (html) => {
            clearTimeout(timer);
            done(html);
          };
          showing.current?.open.ask("copy");
        }),
    }),
    [],
  );

  useEffect(() => {
    // One that isn't shown yet goes to its part once it is ready.
    if (showing.current?.load === newest.current.load)
      showing.current.open.goTo(newest.current.part);
  }, [turn]);

  useEffect(() => {
    const last = showing.current;
    const isSame = last?.load === load;
    if (isStuck.current) {
      // Closed frames share a process, so a stuck one stops the next one.
      last?.open.close();
      showing.current = null;
      isStuck.current = false;
    }
    const tell = (news: PageNews) => {
      // The last page still shows while the next one is made ready. What it
      // asks for then would be taken as the next one's.
      const now = newest.current;
      if (now.load === load && now.run === run && now.size === size)
        now.onNews(news);
    };
    const hear = (says: FrameSays) => {
      if (says.kind === "ready") {
        isReady = true;
        if (run) tell({ kind: "ran" });
        const { looks } = newest.current;
        if (looks.length) next.open.look(looks);
        if (asks.length) next.open.knows(asks);
        const to = isSame ? "" : newest.current.part;
        if (next.top === 0 && !to) return show();
        // It is shown once it is as far down as it should be.
        if (to) next.open.goTo(to);
        else next.open.scrollTo(next.top);
        setTimeout(show, SCROLL_WAIT);
      } else if (says.kind === "scroll") {
        next.top = says.top;
        show();
      } else if (says.kind === "here") watch?.answered();
      else if (says.kind === "copy") onCopy.current?.(says.html);
      else if (says.kind === "knows")
        tell({ kind: "knows", asks, known: says.known });
      else if (
        says.kind === "link" ||
        says.kind === "form" ||
        says.kind === "history" ||
        says.kind === "left" ||
        says.kind === "said" ||
        says.kind === "look" ||
        says.kind === "alert"
      )
        tell(says);
    };
    const next: Showing = {
      load,
      top: isSame ? last.top : 0,
      open: openFrame(placeRef.current!, html, {
        mode: run ? "running" : "typing",
        className: "splat-code-page",
        pictures,
        site: run ? newest.current.site : undefined,
        onSays: hear,
      }),
    };
    const watch = run
      ? watchOver(
          () => next.open.ask("here"),
          (is) => {
            isStuck.current = is;
            tell({ kind: "stuck", is });
          },
        )
      : null;
    let isReady = false;
    let over = false;
    function show() {
      if (over || showing.current === next) return;
      const old = showing.current?.open;
      const hadFocus = old && document.activeElement === old.frame;
      old?.close();
      showing.current = next;
      next.open.frame.dataset.shown = "";
      if (hadFocus) next.open.frame.focus({ preventScroll: true });
    }
    const timer = setTimeout(show, LONGEST_WAIT);
    return () => {
      clearTimeout(timer);
      // Too soon to be called stuck, but it may be.
      if (watch && (!isReady || watch.isWaiting())) isStuck.current = true;
      watch?.stop();
      over = true;
      // One that was never shown isn't needed. The one that is stays, until
      // another is ready.
      if (showing.current !== next) next.open.close();
    };
    // Its looks are for one size, so another size is another copy. The
    // styles to ask about are in `html` already.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, run, html, pictures, size]);

  useEffect(
    () => () => {
      showing.current?.open.close();
      showing.current = null;
    },
    [],
  );

  return (
    <div
      className="splat-code-page-place"
      data-size={size}
      style={
        width
          ? ({ "--splat-code-page-width": `${width}px` } as CSSProperties)
          : undefined
      }
      ref={placeRef}
    />
  );
}

/** `value`, once it has been the same for this long. */
export function useSettled<Value>(value: Value, ms: number): Value {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
