/**
 * Where the pretend browser is and has been, for Back and Forward. It goes to
 * the child's own files and nowhere else. Each change gives back new visits.
 */
import { findPlace, type Place } from "./addresses";
import type { FileSet } from "./files";
import type { FrameSays } from "./frame";

/** A form as the page sent it. */
export type SentForm = Omit<Extract<FrameSays, { kind: "form" }>, "kind">;

/**
 * Whether the file is there is looked at when the page is drawn. So "Page not
 * found" turns into the page as soon as its file is made.
 */
export type FileVisit = {
  kind: "file";
  path: string;
  /** With their marks, or "": `?name=Sam`, `#dogs`. */
  query: string;
  part: string;
  /** What a form sent here. It is held here only, and never kept. */
  sent: Pick<SentForm, "method" | "sent"> | null;
};

/** An address on another site, that a link or a form asked for. */
export type RealSiteVisit = {
  kind: "real-site";
  address: string;
  by: "link" | "form";
};

export type Visit = (FileVisit | RealSiteVisit) & {
  /** A number of its own. */
  turn: number;
  /** Two visits to parts of one page are one load of it. */
  load: number;
};

export type Visits = {
  all: readonly Visit[];
  /** Which of them shows. */
  at: number;
  /** The last number given out. */
  count: number;
  /** Why a link that was pressed went nowhere, or a run ended. Or "". */
  note: string;
  /**
   * The files that were run, and a number for each run. The scripts of the
   * pages run while these are still the files, so typing makes them still.
   */
  run: { set: FileSet; id: number } | null;
};

export const NO_VISITS: Visits = {
  all: [],
  at: -1,
  count: 0,
  note: "",
  run: null,
};

const MOST_VISITS = 50;

export const visitNow = (visits: Visits): Visit | null =>
  visits.all[visits.at] ?? null;

/** The path of the file that shows, there or not. */
export function pathNow(visits: Visits): string | null {
  const now = visitNow(visits);
  return now?.kind === "file" ? now.path : null;
}

/** Goes to a new place. What was forward of here is gone. */
function goTo(
  visits: Visits,
  to: FileVisit | RealSiteVisit,
  load?: number,
): Visits {
  const turn = visits.count + 1;
  const all = [
    ...visits.all.slice(0, visits.at + 1),
    { ...to, turn, load: load ?? turn },
  ].slice(-MOST_VISITS);
  return { ...visits, all, at: all.length - 1, count: turn, note: "" };
}

/** Puts the visit that shows in another way, and goes nowhere. */
function again(visits: Visits, change: (turn: number) => Partial<Visit>) {
  const turn = visits.count + 1;
  const all = visits.all.map((visit, at) =>
    at === visits.at ? ({ ...visit, turn, ...change(turn) } as Visit) : visit,
  );
  return { ...visits, all, count: turn, note: "" };
}

/** Shows a file, unless it is showing. Its scripts wait for a run. */
export function visitFile(visits: Visits, path: string): Visits {
  if (pathNow(visits) !== path)
    return goTo(
      { ...visits, run: null },
      { kind: "file", path, query: "", part: "", sent: null },
    );
  return visits.note ? { ...visits, note: "" } : visits;
}

/** The page's part of an address, however it was asked for. */
const fileOf = (place: Extract<Place, { kind: "file" | "missing" }>) => ({
  kind: "file" as const,
  path: place.path,
  query: place.kind === "file" ? place.query : "",
  part: place.kind === "file" ? place.part : "",
  sent: null,
});

/** Goes where a link in the page that shows says to. */
export function followLink(
  visits: Visits,
  set: FileSet,
  asked: string,
): Visits {
  const now = visitNow(visits);
  if (now?.kind !== "file") return visits;
  const place = findPlace(set, now.path, asked);
  if (place.kind === "other")
    return { ...visits, note: "That link doesn't go to a page." };
  if (place.kind === "real-site") return goTo(visits, { ...place, by: "link" });
  const to = fileOf(place);
  // A part of the page that shows: the page stays, and moves to it.
  const isHere =
    asked.trim().startsWith("#") ||
    (asked.includes("#") && to.path === now.path && to.query === now.query);
  if (!isHere) return goTo(visits, to);
  return to.part === now.part
    ? again(visits, () => ({}))
    : goTo(visits, { ...now, part: to.part }, now.load);
}

/** Opens the page a form is sent to, with what was in the form. */
export function sendForm(visits: Visits, set: FileSet, form: SentForm): Visits {
  const now = visitNow(visits);
  if (now?.kind !== "file") return visits;
  const place = findPlace(set, now.path, form.action);
  if (place.kind === "other")
    return { ...visits, note: "That form isn't sent to a page." };
  if (place.kind === "real-site") return goTo(visits, { ...place, by: "form" });
  const to = fileOf(place);
  const { method, sent } = form;
  const words = new URLSearchParams(
    sent.map(({ name, value }) => [name, value]),
  ).toString();
  return goTo(visits, {
    ...to,
    // With get, what was sent takes the place of what the address had.
    query: method === "post" ? to.query : words && `?${words}`,
    sent: { method, sent },
  });
}

/** Goes back (-1) or forward (1). Past either end, it stays. */
export function goBy(visits: Visits, steps: number): Visits {
  const at = visits.at + steps;
  return visits.all[at] ? { ...visits, at, note: "" } : visits;
}

export const loadAgain = (visits: Visits): Visits =>
  again(visits, (turn) => ({ load: turn }));

/** Runs the scripts of the page that shows, and of those it leads to. */
export function startRun(visits: Visits, set: FileSet): Visits {
  const id = visits.count + 1;
  return { ...visits, run: { set, id }, count: id, note: "" };
}

/** Makes the scripts still, and says why. */
export const endRun = (visits: Visits, note: string): Visits => ({
  ...visits,
  run: null,
  note,
});

/** Files have new paths. */
export function moveVisits(
  visits: Visits,
  moved: (path: string) => string,
): Visits {
  const all = visits.all.map((visit) =>
    visit.kind === "file" ? { ...visit, path: moved(visit.path) } : visit,
  );
  return { ...visits, all };
}
