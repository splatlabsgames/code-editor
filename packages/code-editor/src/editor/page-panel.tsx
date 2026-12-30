"use client";

import {
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { PretendBrowser, Says } from "@splatlabsgames/ui";

import {
  endRun,
  fileAt,
  followLink,
  goBy,
  joinPage,
  lessonLooks,
  loadAgain,
  missingWords,
  sendForm,
  shownAddress,
  SITE,
  tabTitle,
  visitNow,
  type FileSet,
  type FileVisit,
  type JoinedPage,
  type Lesson,
  type SaidLine,
  type SitePicture,
  type Visit,
  type Visits,
} from "../engine";
import {
  PageView,
  useSettled,
  type PageHandle,
  type PageNews,
} from "./page-view";
import { usePaper, type Printed } from "./paper";
import { addLines, Said } from "./said";

const HOST = SITE.slice("https://".length, -1);

/** How long after the last key the page is made again. */
const DRAW_AFTER = 250;

/** The same files are there, whatever is in them. */
const samePaths = (one: FileSet, other: FileSet) =>
  one.files.length === other.files.length &&
  one.files.every((file, at) => file.path === other.files[at]!.path);

/** What the browser's bar and tab say. */
function barOf(set: FileSet, visit: Visit | null) {
  if (visit === null) return { site: HOST, path: "/", title: "No page" };
  if (visit.kind === "real-site") {
    const { host, pathname, search, hash } = new URL(visit.address);
    return { site: host, path: pathname + search + hash, title: host };
  }
  const { path, query, part } = visit;
  return {
    site: HOST,
    path: shownAddress(path, query + part).slice(HOST.length),
    title: fileAt(set, path) ? tabTitle(set, path) : "Page not found",
  };
}

/** What the browser says in place of a page. */
function Notice({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The page that had the focus is gone, and the focus with it.
    if (document.activeElement === document.body)
      ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="splat-code-notice" role="alert" tabIndex={-1} ref={ref}>
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}

/** What was in a form, as the site it was sent to would have it. */
function Got({ method, sent }: NonNullable<FileVisit["sent"]>) {
  return (
    <div className="splat-code-got">
      <strong>What the server got</strong>
      {sent.length ? (
        <>
          <ul>
            {sent.map(({ name, value }, at) => (
              <li key={at}>
                <b>{name}</b> is {value ? <b>{value}</b> : "empty"}
              </li>
            ))}
          </ul>
          <p>
            {method === "get"
              ? "The form used get, so it is in the address too, where anyone can see it."
              : "The form used post, so it isn't in the address."}
          </p>
        </>
      ) : (
        <p>
          Nothing. What is in a box is only sent if the box has a name, such as{" "}
          <code>name=&quot;pet&quot;</code>.
        </p>
      )}
    </div>
  );
}

const NO_PAGE: JoinedPage = {
  html: "",
  missing: [],
  hasScripts: false,
  pictures: {},
};

/** The page joined to its files, or nothing for no page. */
function useJoined(
  set: FileSet,
  page: string | null,
  pictures: readonly SitePicture[],
) {
  return useMemo(
    () => (page === null ? NO_PAGE : joinPage(set, page, pictures)),
    [set, page, pictures],
  );
}

/** A page may go to this many others, in this many milliseconds. */
const MOST_MOVES = 10;
const MOVES_IN = 5_000;

/** Says when a page goes from place to place faster than a child can press. */
function useTooMany() {
  const moves = useRef<number[]>([]);
  return () => {
    const now = Date.now();
    moves.current = [
      ...moves.current.filter((one) => now - one < MOVES_IN),
      now,
    ];
    if (moves.current.length <= MOST_MOVES) return false;
    moves.current = [];
    return true;
  };
}

const NO_LINES: readonly SaidLine[] = [];

/** What came from one load of a page, in one run. */
type News = { from: string; lines: readonly SaidLine[]; isStuck: boolean };

/** What to say once a page was printed, or wasn't. */
function printedWords(printed: Printed) {
  if (printed === "not ready")
    return "The page wasn't ready to print. Press Print to try again.";
  const { missingPictures: missing } = printed;
  if (missing === 0) return "";
  return missing === 1
    ? "1 picture couldn't load, so it isn't on the paper."
    : `${missing} pictures couldn't load, so they aren't on the paper.`;
}

/** Until a stuck page has really gone. It would stop the paper's frame too. */
const GONE_IN = 300;

/** The pretend browser, and what the page asked for and didn't get. */
export function PagePanel({
  set,
  visits,
  pictures,
  stuckBefore,
  lesson,
  onLook,
  onVisits,
  onRun,
  onHasPage,
  ref,
}: {
  set: FileSet;
  visits: Visits;
  /** The page whose script didn't finish last time. */
  stuckBefore: string | null;
  pictures: readonly SitePicture[];
  lesson: Lesson | undefined;
  /** What the lesson's looks found in the page at this path. */
  onLook: (path: string, facts: string[][]) => void;
  onVisits: (change: (visits: Visits) => Visits) => void;
  onRun: () => void;
  /** Says if there is a page to print, and not a notice in its place. */
  onHasPage: (has: boolean) => void;
  /** Prints the page that shows, as it is now. */
  ref: Ref<{ print: () => void }>;
}) {
  // A page that is being typed waits for a pause. A new file or a run doesn't.
  const settled = useSettled(set, DRAW_AFTER);
  const isNow = visits.run?.set === set || !samePaths(settled, set);
  const shown = isNow ? set : settled;
  /** The number of the run, or 0 while the scripts are still. */
  const run = visits.run?.set === shown ? visits.run.id : 0;
  const visit = visitNow(visits);
  const file = visit?.kind === "file" ? visit : null;
  const page = file && fileAt(shown, file.path) ? file.path : null;
  const joined = useJoined(shown, page, pictures);
  const { html, missing, hasScripts } = joined;
  const addresses = useMemo(
    () => pictures.map((one) => one.address),
    [pictures],
  );
  /** The page that left by itself, and is gone. */
  const from = `${visit?.load} ${run}`;
  const [gone, setGone] = useState({ from: "", html: "" });
  const isGone = gone.from === from && gone.html === html;
  const [kept, setNews] = useState<News | null>(null);
  const news = kept?.from === from ? kept : null;
  const addNews = (change: (news: News) => Partial<News>) =>
    setNews((last) => {
      const now =
        last?.from === from ? last : { from, lines: [], isStuck: false };
      return { ...now, ...change(now) };
    });
  const looks =
    lesson && page !== null
      ? lessonLooks(lesson, page).map((each) => each.look)
      : [];
  const isTooMany = useTooMany();

  const onNews = (says: PageNews) => {
    if (says.kind === "said")
      addNews(({ lines }) => ({ lines: addLines(lines, says.lines) }));
    else if (says.kind === "stuck") addNews(() => ({ isStuck: says.is }));
    else if (says.kind === "left") setGone({ from, html });
    else if (says.kind === "look") {
      if (page !== null) onLook(page, says.facts);
    }
    // Its scripts could go back and forth between two pages forever.
    else if (isTooMany())
      onVisits((now) =>
        endRun(
          now,
          "This page kept going to other pages by itself, so its scripts are stopped.",
        ),
      );
    else if (says.kind === "link")
      onVisits((now) => followLink(now, set, says.address));
    else if (says.kind === "form") onVisits((now) => sendForm(now, set, says));
    else
      onVisits((now) => (says.steps ? goBy(now, says.steps) : loadAgain(now)));
  };
  const hasPage = page !== null && !isGone;
  useEffect(() => onHasPage(hasPage), [hasPage, onHasPage]);
  const pageRef = useRef<PageHandle>(null);
  const putOnPaper = usePaper();
  const isCopying = useRef(false);
  /** What came of the last print, on the visit it was of. */
  const [paper, setPaper] = useState({ from: "", words: "" });

  const print = async () => {
    if (isCopying.current || !hasPage) return;
    isCopying.current = true;
    setPaper({ from, words: "" });
    const copy = (await pageRef.current?.copy()) ?? null;
    if (copy === null && run) {
      onVisits((now) =>
        endRun(
          now,
          "The script hasn't finished, so it is stopped. This prints the page from its files.",
        ),
      );
      await new Promise((done) => setTimeout(done, GONE_IN));
    }
    isCopying.current = false;
    putOnPaper(copy ?? html, addresses, (printed) =>
      setPaper({ from, words: printedWords(printed) }),
    );
  };
  useImperativeHandle(ref, () => ({ print: () => void print() }));

  /** Null when there is no page that way. */
  const step = (steps: number) =>
    visits.all[visits.at + steps]
      ? () => onVisits((now) => goBy(now, steps))
      : null;

  return (
    <>
      <PretendBrowser
        {...barOf(shown, visit)}
        onBack={step(-1)}
        onForward={step(1)}
        onReload={() => onVisits(loadAgain)}
      >
        {visit === null ? (
          <p className="splat-code-empty">
            Open a file that ends in .html to see it here.
          </p>
        ) : visit.kind === "real-site" ? (
          <Notice
            key={visit.load}
            title="This browser stays on your own pages."
          >
            {visit.by === "link"
              ? `On the real web, that link would go to ${new URL(visit.address).host}.`
              : `On the real web, that form would go to ${new URL(visit.address).host}. Nothing was sent.`}
          </Notice>
        ) : page === null ? (
          <Notice key={visit.load} title="Page not found">
            {missingWords(shown, visit.path)}
          </Notice>
        ) : isGone ? (
          <Notice
            key={visit.load}
            title="This browser stays on your own pages."
          >
            Load the page again to see it.
          </Notice>
        ) : (
          <PageView
            ref={pageRef}
            load={visit.load}
            turn={visit.turn}
            part={visit.part}
            run={run}
            html={html}
            pictures={addresses}
            site={{ page: visit.path, pictures: joined.pictures }}
            looks={looks}
            onNews={onNews}
          />
        )}
      </PretendBrowser>
      <Says>
        {visits.note ||
          (paper.from === from && paper.words) ||
          (file?.sent && <Got {...file.sent} />)}
      </Says>
      {page !== null && (hasScripts || run || stuckBefore !== null) ? (
        <Said
          lines={news?.lines ?? NO_LINES}
          state={run === 0 ? "still" : news?.isStuck ? "stuck" : "running"}
          hasScripts={hasScripts}
          stuckBefore={stuckBefore}
          onRun={onRun}
          onStop={() =>
            onVisits((now) =>
              endRun(
                now,
                "The script is stopped. Look for a loop that never ends, then press Run.",
              ),
            )
          }
        />
      ) : null}
      {missing.length ? (
        <div
          className="splat-code-missing"
          role="list"
          aria-label="What the page couldn't find"
        >
          {missing.map(({ by, asked, why }) => (
            <div key={`${by} ${asked}`} role="listitem">
              <strong>
                {by.split("/").at(-1)} asks for {asked}.
              </strong>{" "}
              {why}
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
