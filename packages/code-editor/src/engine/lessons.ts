/**
 * Lessons: some files to start with, and goals to reach by changing them. A
 * goal about what is in the files is checked here. One about the page as it
 * is drawn is asked of the page (`frameLook`), since only a browser knows.
 */
import { findPlace } from "./addresses";
import {
  allWorks,
  hasRule,
  readCss,
  type Known,
  type RuleAsk,
  type Sheet,
} from "./css";
import {
  fileAt,
  filesIn,
  NO_FILES,
  putFiles,
  type Change,
  type FileSet,
  type SiteFile,
} from "./files";
import type { Look, SaidLine } from "./frame";
import {
  attributeOf,
  closesAll,
  hasDoctype,
  readElements,
  type HtmlElement,
} from "./html";
import { sheetsOf } from "./join";
import { scriptHas, type ScriptPart } from "./script";
import type { SentForm } from "./visits";

/** What a goal can ask the drawn page about, and its name for a child. */
export const GOAL_STYLES = {
  color: "color",
  "background-color": "background color",
  "font-size": "letter size",
  "font-family": "font",
  "font-weight": "boldness",
  "text-align": "side to line up on",
  "line-height": "line height",
  "border-radius": "roundness of corners",
  display: "display",
  gap: "gap",
} as const;
export type GoalStyle = keyof typeof GOAL_STYLES;

/** Every path in a lesson is from its own folder: `index.html`. */
export type Goal = {
  /** What to do, in place of the words the goal has of its own. */
  says?: string;
} & (
  | FileGoal
  | ScriptGoal
  | ((PageGoal | DrawnGoal | SentGoal | SheetGoal | SaidGoal) & {
      /**
       * The page it is about. If none, the file the lesson opens on, or
       * `index.html` if that is a stylesheet or a script.
       */
      page?: string;
    })
);

/**
 * How wide the pretend browser draws a page, for a lesson that has the
 * `Phone` and `Wide` buttons: the width in pixels of each.
 */
export const PAGE_SIZES = { phone: 375, wide: 900 } as const;
export type PageSize = keyof typeof PAGE_SIZES;

/** There is a file here. */
type FileGoal = { goal: "file"; path: string };

/**
 * A script has this in it: a loop, or a function with this name. It is read
 * and not run. With no file, `script.js`.
 */
type ScriptGoal = {
  goal: "script";
  has: ScriptPart;
  name?: string;
  file?: string;
};

/** What was typed in a box when a button was pressed. */
export type Typed = {
  /** The box, as a rule in CSS would name it. */
  box: string;
  /** Just this. */
  is?: string;
  /** Something, and not this. */
  not?: string;
  /** Nothing at all. */
  empty?: boolean;
};

/**
 * What the page's scripts said in a run, with `console.log`: these words on
 * a line, a line of this shape (a regular expression), or this many lines.
 * And `clean`: they ran, and told of no mistake.
 */
type SaidGoal =
  | { goal: "said"; text?: string; shape?: string; lines?: number }
  | { goal: "clean" };

/** Things that can be read in a page's file. */
type PageGoal =
  /** The page has this tag. */
  | {
      goal: "tag";
      tag: string;
      /** With these words in it, or `true` for any words at all. */
      text?: string | true;
      /** In one of these tags, however deep, and in none of those. */
      inside?: string;
      outside?: string;
      /** With these settings: `{ lang: "en" }`, or `true` for any value. */
      with?: Readonly<Record<string, string | true>>;
      /** At least this many of them. One, if left out. */
      count?: number;
    }
  /** A link goes to this file, and it is there. With no file, to any. */
  | { goal: "link"; to?: string; inside?: string }
  /** A picture shows, and has words for people who can't see it. */
  | { goal: "picture"; count?: number }
  /** Every tag is closed, in the right order, though a browser forgives. */
  | { goal: "closed" }
  /** The page starts with `<!doctype html>`. */
  | { goal: "doctype" };

/** Things that only the drawn page can say. */
type DrawnGoal = (
  | {
      /** The first of these has this style. With no value, one from a rule. */
      goal: "style";
      on: string;
      style: GoalStyle;
      value?: string;
      /** For a size: this many pixels or more. */
      least?: number;
      /** Every one of them has it, not only the first. */
      all?: boolean;
      /** With `all`: there are this many of them, or more. */
      count?: number;
    }
  /**
   * After a press on this, something is so of that. One of: it says these
   * words and didn't before, or words of this shape (a regular expression);
   * a number in it goes up by one at each of this many presses; it has this
   * class, and with `toggles` the next press takes it off; it moves.
   */
  | {
      goal: "press";
      press: string;
      on: string;
      text?: string;
      shape?: string;
      counts?: number;
      class?: string;
      toggles?: boolean;
      moves?: boolean;
      /** For words: with this typed in a box when it was pressed. */
      typed?: Typed;
    }
  /**
   * The words of this change with nothing pressed, as a timer changes them.
   * They come to say these words, or a number in them goes down, this many
   * times (twice, if left out).
   */
  | { goal: "alone"; on: string; text?: string; down?: boolean; times?: number }
  /**
   * A script made this so, and the page's file doesn't say it: there are
   * this many of these, or the first says these words, or has this class.
   * `on` is a tag, an id or a class: `li`, `#answer`, `.egg`, `p.egg`.
   */
  | { goal: "made"; on: string; text?: string; class?: string; count?: number }
  | {
      /** These are side by side: on one row, and none over another. */
      goal: "row";
      on: string;
      /** This many of them, or more. Two, if left out. */
      count?: number;
      /** With room between each and the next. */
      gap?: boolean;
      /** Each as wide as the others. */
      same?: boolean;
    }
  /** The words of these can be read on what is behind them (4.5 to 1). */
  | { goal: "contrast"; on: string }
  /** Nothing hangs out of the side of the page. */
  | { goal: "fits" }
) & {
  /** Only looked at while the page is drawn at this size. */
  size?: PageSize;
};

/**
 * Things in the page's stylesheets. They are read from the files, and the
 * browser is asked which of the lines it understands.
 */
type SheetGoal =
  /** A rule is there, and a line of it works. */
  | ({ goal: "rule" } & RuleAsk)
  /** Every line of every stylesheet works, and there is one at least. */
  | { goal: "works" };

/** A form was sent, with something in the box or the choice of this name. */
type SentGoal = {
  goal: "sent";
  name: string;
  /** The page it opened, which is there. */
  to?: string;
  method?: SentForm["method"];
};

export type Lesson = {
  /** Its own key, in lower case with dashes. */
  id: string;
  name: string;
  /** What to do, in a line or two. */
  about: string;
  /**
   * What to do, in Markdown, for the `todo.md` tab: steps, code, a hint. Its
   * name and its goals are put round it. Without this, `about` is there.
   */
  todo?: string;
  /** Where it lives, such as `html/chapter-2/`. */
  folder: string;
  /** What it starts with. Paths are from its own folder. */
  files: readonly SiteFile[];
  /** The file the code box opens on. */
  open: string;
  /** None is free play. */
  goals?: readonly Goal[];
  /** The code box closes a tag when it is opened. */
  closesTags?: boolean;
  /** The pretend browser has `Phone` and `Wide` buttons. */
  sizes?: boolean;
};

/**
 * Puts a lesson's files back as they were. A child's own files in the folder
 * are left alone.
 */
export function putLessonBack(set: FileSet, lesson: Lesson): Change {
  return putFiles(
    set,
    lesson.files.map((file) => ({ ...file, path: lesson.folder + file.path })),
  );
}

/** The files with a lesson's own in them, if nothing is in its folder yet. */
export function startLesson(set: FileSet, lesson: Lesson): Change {
  return filesIn(set, lesson.folder).length > 0
    ? { ok: true, set }
    : putLessonBack(set, lesson);
}

/** Capitals and extra spaces don't count. */
const loose = (words: string) =>
  words.trim().replace(/\s+/g, " ").toLowerCase();
const has = (words: string, wanted: string) =>
  loose(words).includes(loose(wanted));

function isInside(element: HtmlElement, tag: string) {
  for (let around = element.inside; around; around = around.inside)
    if (around.name === tag) return true;
  return false;
}

/** The path of the file that an element's address opens, or null. */
function opens(set: FileSet, from: string, element: HtmlElement, name: string) {
  const asked = attributeOf(element, name);
  const place = asked === null ? null : findPlace(set, from, asked);
  return place?.kind === "file" ? place.path : null;
}

function pageHas(
  set: FileSet,
  path: string,
  goal: PageGoal,
  folder: string,
): boolean {
  const file = fileAt(set, path);
  if (!file || !("words" in file)) return false;
  const elements = readElements(file.words);
  const isMany = (fits: (element: HtmlElement) => boolean, count = 1) =>
    elements.filter(fits).length >= count;
  const shows = (element: HtmlElement) => {
    const to = opens(set, path, element, "src");
    return (
      element.name === "img" && to !== null && "picture" in fileAt(set, to)!
    );
  };
  switch (goal.goal) {
    case "tag":
      return isMany(
        (element) =>
          element.name === goal.tag &&
          (goal.text === true
            ? element.text.trim() !== ""
            : has(element.text, goal.text ?? "")) &&
          (!goal.inside || isInside(element, goal.inside)) &&
          !(goal.outside && isInside(element, goal.outside)) &&
          Object.entries(goal.with ?? {}).every(([name, wanted]) => {
            const value = attributeOf(element, name)?.trim();
            return wanted === true ? Boolean(value) : value === wanted;
          }),
        goal.count,
      );
    case "link":
      return elements.some((element) => {
        if (element.name !== "a") return false;
        if (goal.inside && !isInside(element, goal.inside)) return false;
        const to = opens(set, path, element, "href");
        const right = goal.to ? to === folder + goal.to : to && to !== path;
        // One with nothing in it can't be seen, or pressed.
        const seen =
          element.text.trim() ||
          elements.some((one) => one.inside === element && shows(one));
        return Boolean(right && seen);
      });
    case "picture":
      return isMany(
        (element) =>
          shows(element) && Boolean(attributeOf(element, "alt")?.trim()),
        goal.count,
      );
    case "closed":
      return closesAll(file.words);
    case "doctype":
      return hasDoctype(file.words);
  }
}

const DRAWN = ["style", "press", "alone", "made", "row", "contrast", "fits"];
const isDrawn = (goal: Goal): goal is Goal & DrawnGoal =>
  DRAWN.includes(goal.goal);
const isSheet = (goal: Goal): goal is Goal & SheetGoal =>
  goal.goal === "rule" || goal.goal === "works";
const isSaid = (goal: Goal): goal is Goal & SaidGoal =>
  goal.goal === "said" || goal.goal === "clean";

/**
 * Whether only a browser can say that a goal is reached. A test of a lesson
 * has to take these as they are.
 */
export const needsBrowser = (goal: Goal): boolean =>
  isDrawn(goal) || isSheet(goal) || isSaid(goal) || goal.goal === "sent";

/**
 * The goals about what happens in a run, by their place. A mark on one is
 * only good for the files it was seen with: a script that is changed has to
 * be run again.
 */
export function runGoals(lesson: Lesson): number[] {
  return (lesson.goals ?? []).flatMap((goal, at) =>
    isSaid(goal) || ["press", "alone", "made"].includes(goal.goal) ? [at] : [],
  );
}

/** A lesson that opens on a stylesheet or a script is about `index.html`. */
const pageOf = (lesson: Lesson, goal: { page?: string }) =>
  lesson.folder +
  (goal.page ?? (lesson.open.endsWith(".html") ? lesson.open : "index.html"));

/** What a goal asks the drawn page. */
function lookOf(goal: Goal & DrawnGoal): Look {
  switch (goal.goal) {
    case "press":
      return {
        on: goal.on,
        press: goal.press,
        ...(goal.class ? { klass: goal.class } : {}),
        ...(goal.moves ? { place: true as const } : {}),
        ...(goal.typed ? { typed: goal.typed.box } : {}),
      };
    case "alone":
      return { on: goal.on, alone: true };
    case "made":
      return {
        on: goal.on,
        made: true,
        ...(goal.class ? { klass: goal.class } : {}),
      };
    case "row":
      return { on: goal.on, boxes: true };
    case "contrast":
      return { on: goal.on, colors: true };
    case "fits":
      return { fits: true };
    case "style": {
      const { on, style, value = "" } = goal;
      return goal.all ? { on, style, value, all: true } : { on, style, value };
    }
  }
}

/**
 * What to ask of the page at `path` when it is shown: each look, and which
 * goal it is for, by its place in the lesson's list. A goal for one size is
 * left out while the page is drawn at another.
 */
export function lessonLooks(
  lesson: Lesson,
  path: string,
  size?: PageSize,
): { goal: number; look: Look }[] {
  return (lesson.goals ?? []).flatMap((goal, at) => {
    if (!isDrawn(goal) || pageOf(lesson, goal) !== path) return [];
    if (goal.size && goal.size !== size) return [];
    return [{ goal: at, look: lookOf(goal) }];
  });
}

/** The first font in a list, which is the one that was chosen. */
const firstFont = (fonts: string) =>
  loose(fonts.split(",")[0]!.replace(/["']/g, ""));

/** What a look found for each thing it looked at, one to a line. */
const each = (fact: string | undefined) => (fact ? fact.split("\n") : []);

function styleReached(
  goal: Extract<DrawnGoal, { goal: "style" }>,
  [is, plain, wanted]: readonly string[],
) {
  if (wanted === undefined) return false;
  const all = each(is);
  const plains = each(plain);
  const wanteds = each(wanted);
  if (all.length < (goal.all ? (goal.count ?? 1) : 1)) return false;
  return all.every((one, at) => {
    if (goal.least !== undefined) return parseFloat(one) >= goal.least;
    if (goal.value === undefined) return one !== plains[at];
    return goal.style === "font-family"
      ? firstFont(one) === firstFont(wanteds[at] ?? "")
      : one === wanteds[at];
  });
}

/** Less than this of a pixel is a browser's rounding. */
const NEAR = 1;

function rowReached(
  goal: Extract<DrawnGoal, { goal: "row" }>,
  [found]: readonly string[],
) {
  const boxes = each(found)
    .map((box) => {
      const [left = NaN, top = NaN, right = NaN, bottom = NaN] = box
        .split(" ")
        .map(Number);
      return { left, top, right, bottom };
    })
    .sort((one, other) => one.left - other.left);
  if (boxes.length < (goal.count ?? 2)) return false;
  // One that isn't shown has no size, and is beside nothing.
  if (boxes.some((box) => !(box.right > box.left && box.bottom > box.top)))
    return false;
  const lowestTop = Math.max(...boxes.map((box) => box.top));
  const highestBottom = Math.min(...boxes.map((box) => box.bottom));
  const widths = boxes.map((box) => box.right - box.left);
  const room = boxes.slice(1).map((box, at) => box.left - boxes[at]!.right);
  return (
    lowestTop < highestBottom &&
    room.every((one) => one > (goal.gap ? NEAR : -NEAR)) &&
    (!goal.same || Math.max(...widths) - Math.min(...widths) <= NEAR)
  );
}

/** A color as the browser writes it: `rgb(0, 0, 128)`, `rgba(…, 0.5)`. */
function readColor(color: string) {
  const parts = /^rgba?\(([^)]+)\)$/.exec(color.trim())?.[1]?.split(/[\s,/]+/);
  const [red, green, blue, alpha = 1] = (parts ?? []).map(Number);
  if (parts === undefined || parts.length < 3) return null;
  if (![red, green, blue, alpha].every(Number.isFinite)) return null;
  return { red: red!, green: green!, blue: blue!, alpha };
}

type Color = NonNullable<ReturnType<typeof readColor>>;

/** A color that lets some through, as it looks on another. */
const over = (top: Color, under: Color): Color => ({
  red: top.red * top.alpha + under.red * (1 - top.alpha),
  green: top.green * top.alpha + under.green * (1 - top.alpha),
  blue: top.blue * top.alpha + under.blue * (1 - top.alpha),
  alpha: 1,
});

/** How bright a color is, from 0 to 1 (WCAG 2). */
function brightness({ red, green, blue }: Color) {
  const [r, g, b] = [red, green, blue].map((part) => {
    const share = part / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** The least that letters and what is behind them may differ by. */
export const READABLE = 4.5;
const WHITE = { red: 255, green: 255, blue: 255, alpha: 1 };

/** How far two colors are apart, from 1 to 21, or null if one can't be read. */
export function contrastOf(letters: string, behind: string): number | null {
  const back = readColor(behind);
  const front = readColor(letters);
  if (!back || !front) return null;
  const paper = over(back, WHITE);
  const [light, dark] = [brightness(over(front, paper)), brightness(paper)]
    .sort((one, other) => other - one)
    .map((one) => one + 0.05);
  return light! / dark!;
}

/** A list that a page sent as words, or none. */
function readList(json: string | undefined): unknown[] {
  try {
    const list: unknown = JSON.parse(json ?? "");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** The first whole number in some words, or NaN. */
const numberIn = (words: string) => Number(/-?\d+/.exec(words)?.[0] ?? NaN);

/** Whether words are the ones a goal asks for. */
function says(goal: { text?: string; shape?: string }, words: string) {
  if (goal.shape !== undefined)
    return new RegExp(goal.shape, "i").test(words.trim().replace(/\s+/g, " "));
  return goal.text !== undefined && has(words, goal.text);
}

function wasTyped(typed: Typed, words: string) {
  if (typed.empty) return words.trim() === "";
  if (typed.is !== undefined) return loose(words) === loose(typed.is);
  return loose(words) !== "" && loose(words) !== loose(typed.not ?? "");
}

/** Whether some run of `long` things, each after the last, all fit. */
const someRun = <One>(
  all: readonly One[],
  long: number,
  fits: (one: One, last: One) => boolean,
) =>
  all.some(
    (_, from) =>
      from + long < all.length &&
      all
        .slice(from + 1, from + long + 1)
        .every((one, at) => fits(one, all[from + at]!)),
  );

function pressReached(
  goal: Extract<DrawnGoal, { goal: "press" }>,
  facts: readonly string[],
) {
  if (facts.length < 3) return false;
  const [before = "", now = "", pressed, past] = facts;
  if (pressed !== "yes") return false;
  const steps = readList(past).map((step) => {
    const [typed, then] = Array.isArray(step) ? step : [];
    return { typed: String(typed ?? ""), then: String(then ?? "") };
  });
  const all = [before, ...steps.map((step) => step.then)];
  if (goal.counts)
    return someRun(
      all.map(numberIn),
      goal.counts,
      (one, last) => one === last + 1,
    );
  if (goal.class) {
    const got = all.findIndex((one, at) => one && at > 0 && !all[at - 1]);
    return got > 0 && (!goal.toggles || all.slice(got).includes(""));
  }
  if (goal.moves) return someRun(all, 1, (one, last) => one !== last && !!one);
  if (goal.typed)
    return steps.some(
      (step) => wasTyped(goal.typed!, step.typed) && says(goal, step.then),
    );
  return says(goal, now) && !says(goal, before);
}

function aloneReached(
  goal: Extract<DrawnGoal, { goal: "alone" }>,
  [past]: readonly string[],
) {
  const all = readList(past).map(String);
  if (goal.text !== undefined) return all.some((one) => has(one, goal.text!));
  const times = goal.times ?? 2;
  return goal.down
    ? someRun(all.map(numberIn), times, (one, last) => one < last)
    : all.length >= times;
}

/** How many there are, the words of the first, and whether it has a class. */
type Made = { count: number; words: string; hasClass: boolean };

function madeFits(goal: Extract<DrawnGoal, { goal: "made" }>, made: Made) {
  if (goal.text !== undefined)
    return made.count > 0 && has(made.words, goal.text);
  if (goal.class) return made.hasClass;
  return made.count >= (goal.count ?? 1);
}

/** A tag, an id or a class, or a tag with one of them. */
const SIMPLE = /^([a-z][a-z0-9]*)?(?:([#.])([\w-]+))?$/i;

/** What a page's file says of what a `made` goal looks at. */
function madeInFile(
  goal: Extract<DrawnGoal, { goal: "made" }>,
  html: string,
): Made {
  const [, tag, sign, name] = SIMPLE.exec(goal.on) ?? [];
  const classes = (element: HtmlElement) =>
    (attributeOf(element, "class") ?? "").split(/\s+/);
  const found = readElements(html).filter(
    (element) =>
      (!tag || element.name === tag.toLowerCase()) &&
      (sign !== "#" || attributeOf(element, "id") === name) &&
      (sign !== "." || classes(element).includes(name!)),
  );
  return {
    count: found.length,
    words: found[0]?.text ?? "",
    hasClass: !!found[0] && classes(found[0]).includes(goal.class ?? ""),
  };
}

/** Whether what a look found reaches its goal. */
export function lookReaches(goal: Goal, facts: readonly string[]): boolean {
  if (!isDrawn(goal) || facts.length === 0) return false;
  switch (goal.goal) {
    case "press":
      return pressReached(goal, facts);
    case "alone":
      return aloneReached(goal, facts);
    case "made": {
      const [count, words = "", hasClass] = facts;
      return madeFits(goal, {
        count: Number(count) || 0,
        words,
        hasClass: hasClass === "yes",
      });
    }
    case "style":
      return styleReached(goal, facts);
    case "row":
      return rowReached(goal, facts);
    case "contrast": {
      const [letters = "", behind = ""] = facts;
      return (contrastOf(letters, behind) ?? 0) >= READABLE;
    }
    case "fits": {
      const [room, needed] = facts.map(Number);
      return room! > 0 && needed! <= room! + NEAR;
    }
  }
}

/**
 * Which goals about a drawn page are reached, by their place in the lesson's
 * list, once the page at `path` has answered its looks (`lessonLooks`, for
 * the same size). A press is made once, so its goal stays reached, and so
 * does one about what a timer did. A style has to stay. A goal for another size is left as it was.
 */
export function goalsSeen(
  lesson: Lesson,
  path: string,
  facts: readonly (readonly string[])[],
  drawn: ReadonlySet<number>,
  size?: PageSize,
): ReadonlySet<number> {
  const seen = new Set(drawn);
  lessonLooks(lesson, path, size).forEach(({ goal: at }, look) => {
    const goal = lesson.goals![at]!;
    if (lookReaches(goal, facts[look] ?? [])) seen.add(at);
    else if (goal.goal !== "press" && goal.goal !== "alone") seen.delete(at);
  });
  return seen;
}

/**
 * The goals that are for a size of page other than this one, by their place.
 * Nothing looks at them while the page is this size, so a mark on one of them
 * is only good for the files it was seen with.
 */
export function otherSizeGoals(lesson: Lesson, size?: PageSize): number[] {
  return (lesson.goals ?? []).flatMap((goal, at) =>
    isDrawn(goal) && goal.size && goal.size !== size ? [at] : [],
  );
}

/** The stylesheets that the page at `path` asks for, each one read. */
export function pageSheets(
  set: FileSet,
  path: string,
): { path: string; sheet: Sheet }[] {
  return sheetsOf(set, path).map((sheet) => {
    const file = fileAt(set, sheet);
    const words = file && "words" in file ? file.words : "";
    return { path: sheet, sheet: readCss(words) };
  });
}

/**
 * The same, for the goals about stylesheets: `sheets` are the ones of the
 * page at `path` (`pageSheets`), and `known` is what the browser said of
 * their lines (`frameKnows`). These have to stay too.
 */
export function goalsRuled(
  lesson: Lesson,
  path: string,
  sheets: readonly Sheet[],
  known: Known,
  drawn: ReadonlySet<number>,
): ReadonlySet<number> {
  const seen = new Set(drawn);
  lesson.goals?.forEach((goal, at) => {
    if (!isSheet(goal) || pageOf(lesson, goal) !== path) return;
    const is =
      goal.goal === "works"
        ? allWorks(sheets, known)
        : hasRule(sheets, goal, known);
    if (is) seen.add(at);
    else seen.delete(at);
  });
  return seen;
}

/**
 * The same, for the goals about what the scripts of the page at `path` said:
 * the lines of one run, and whether the page has loaded in it (`ran`). With
 * no run, none of them is reached.
 */
export function goalsSaid(
  lesson: Lesson,
  path: string,
  lines: readonly SaidLine[],
  ran: boolean,
  drawn: ReadonlySet<number>,
): ReadonlySet<number> {
  const seen = new Set(drawn);
  const logged = lines.filter((one) => one.how === "log");
  lesson.goals?.forEach((goal, at) => {
    if (!isSaid(goal) || pageOf(lesson, goal) !== path) return;
    const is =
      goal.goal === "clean"
        ? ran && !lines.some((one) => one.how === "mistake")
        : logged.length >= (goal.lines ?? 1) &&
          (goal.shape === undefined && goal.text === undefined
            ? true
            : logged.some((one) =>
                goal.shape === undefined
                  ? loose(one.words) === loose(goal.text!)
                  : says(goal, one.words),
              ));
    if (is) seen.add(at);
    else seen.delete(at);
  });
  return seen;
}

/**
 * The same, once the page at `path` has sent a form. A form is sent once, so
 * its goal stays reached.
 */
export function goalsSent(
  lesson: Lesson,
  set: FileSet,
  path: string,
  { action, method, sent }: SentForm,
  drawn: ReadonlySet<number>,
): ReadonlySet<number> {
  const seen = new Set(drawn);
  const place = findPlace(set, path, action);
  lesson.goals?.forEach((goal, at) => {
    if (
      goal.goal === "sent" &&
      pageOf(lesson, goal) === path &&
      place.kind === "file" &&
      (!goal.to || place.path === lesson.folder + goal.to) &&
      (!goal.method || method === goal.method) &&
      sent.some(({ name, value }) => name === goal.name && value.trim())
    )
      seen.add(at);
  });
  return seen;
}

/**
 * Whether each goal is reached, in the lesson's order. `drawn` is which of
 * the goals that need a browser have been, by their place in that order.
 */
export function lessonGoals(
  lesson: Lesson,
  set: FileSet,
  drawn: ReadonlySet<number> = new Set(),
): boolean[] {
  return (lesson.goals ?? []).map((goal, at) => {
    if (goal.goal === "file")
      return fileAt(set, lesson.folder + goal.path) !== null;
    if (goal.goal === "script") {
      const file = fileAt(set, lesson.folder + (goal.file ?? "script.js"));
      return (
        !!file && "words" in file && scriptHas(file.words, goal.has, goal.name)
      );
    }
    if (goal.goal === "made") {
      // What the file says already, no script made.
      const page = fileAt(set, pageOf(lesson, goal));
      return (
        drawn.has(at) &&
        !!page &&
        "words" in page &&
        !madeFits(goal, madeInFile(goal, page.words))
      );
    }
    if (isDrawn(goal) || isSheet(goal) || isSaid(goal) || goal.goal === "sent")
      return drawn.has(at) && fileAt(set, pageOf(lesson, goal)) !== null;
    return pageHas(set, pageOf(lesson, goal), goal, lesson.folder);
  });
}

/** Every goal is reached. Free play has none, and is never done. */
export const lessonDone = (goals: readonly boolean[]) =>
  goals.length > 0 && goals.every(Boolean);

/** Where a rule is, in a child's words. */
const PLACE_WORDS = {
  print: "For paper, a",
  screen: "For one size of screen, a",
  "less-motion": "For people who ask for less motion, a",
} as const;

/** A goal in a child's words, for the list by the page. */
export function goalWords(goal: Goal): string {
  if (goal.says) return goal.says;
  const words = ownWords(goal);
  if (!isDrawn(goal) || !goal.size) return words;
  return `${words} (press ${goal.size === "phone" ? "Phone" : "Wide"})`;
}

function ownWords(goal: Goal): string {
  switch (goal.goal) {
    case "file":
      return `There is a file called ${goal.path}`;
    case "tag": {
      const settings = Object.entries(goal.with ?? {}).map(([name, value]) =>
        value === true ? name : `${name}="${value}"`,
      );
      const tag = [
        `<${goal.tag}>`,
        settings.length ? ` with ${settings.join(" and ")}` : "",
        goal.inside ? ` inside <${goal.inside}>` : "",
        goal.outside ? ` that is not inside <${goal.outside}>` : "",
      ].join("");
      const many = (goal.count ?? 1) > 1 ? `${goal.count} of ` : "";
      if (goal.text === true) return `The page has ${many}${tag}, with words`;
      return goal.text
        ? `${many}${tag} says "${goal.text}"`
        : `The page has ${many}${tag}`;
    }
    case "link": {
      const inside = goal.inside ? ` inside <${goal.inside}>` : "";
      return `A link${inside} goes to ${goal.to ?? "another of your files"}`;
    }
    case "picture":
      return (goal.count ?? 1) > 1
        ? `${goal.count} pictures show, and the alt of each says what is in it`
        : "A picture shows, and its alt says what is in it";
    case "closed":
      return "Every tag is closed, in the right order";
    case "doctype":
      return "The page starts with <!doctype html>";
    case "sent": {
      const method = goal.method ? ` with ${goal.method}` : "";
      const to = goal.to ? `, and it opens ${goal.to}` : "";
      return `Send the form${method}. The server gets "${goal.name}"${to}`;
    }
    case "style": {
      const style = GOAL_STYLES[goal.style];
      const on = goal.all ? `every ${goal.on}` : goal.on;
      if (goal.least !== undefined)
        return `The ${style} of ${on} is ${goal.least}px or more`;
      return goal.value === undefined
        ? `A rule gives ${on} a ${style}`
        : `The ${style} of ${on} is ${goal.value}`;
    }
    case "row": {
      const many = goal.count
        ? `${goal.count} of ${goal.on}`
        : `The ${goal.on}`;
      const gap = goal.gap ? ", with a gap between them" : "";
      const same = goal.same ? ", and each is as wide as the others" : "";
      return `${many} are side by side${gap}${same}`;
    }
    case "contrast":
      return `The words in ${goal.on} are easy to read on what is behind them`;
    case "fits":
      return "Nothing hangs out of the side of the page";
    case "rule": {
      const start = goal.inside ? PLACE_WORDS[goal.inside] : "A";
      const sets = goal.style
        ? ` sets ${goal.style}${goal.value === undefined ? "" : ` to ${goal.value}`}`
        : " is there, and works";
      return `${start} rule for ${goal.on}${sets}`;
    }
    case "works":
      return "Every line of the stylesheet works";
    case "press": {
      const { press, on, typed } = goal;
      if (goal.counts)
        return `Each press on ${press} adds 1 to the number in ${on}. Press it ${goal.counts} times`;
      if (goal.class)
        return `A press on ${press} gives ${on} the class "${goal.class}"${goal.toggles ? ", and the next press takes it off" : ""}`;
      if (goal.moves) return `A press on ${press} moves ${on}`;
      const said =
        goal.text === undefined
          ? `${on} says the right words`
          : `${on} says "${goal.text}"`;
      if (!typed) return `After a press on ${press}, ${said}`;
      const first = typed.empty
        ? "With nothing typed in the box"
        : typed.is !== undefined
          ? `With "${typed.is}" typed in the box`
          : "With anything else typed in the box";
      return `${first}, a press on ${press} makes ${said.replace(" says ", " say ")}`;
    }
    case "alone":
      if (goal.text !== undefined)
        return `With nothing pressed, ${goal.on} comes to say "${goal.text}"`;
      return goal.down
        ? `The number in ${goal.on} counts down by itself`
        : `${goal.on} changes by itself`;
    case "made":
      if (goal.text !== undefined)
        return `The script makes ${goal.on} say "${goal.text}"`;
      if (goal.class)
        return `The script gives ${goal.on} the class "${goal.class}"`;
      return (goal.count ?? 1) > 1
        ? `The script puts ${goal.count} of ${goal.on} on the page`
        : `The script puts ${goal.on} on the page`;
    case "said":
      if (goal.text !== undefined) return `The script says "${goal.text}"`;
      if (goal.shape !== undefined) return "The script says the right words";
      return (goal.lines ?? 1) > 1
        ? `The script says ${goal.lines} lines`
        : "The script says something";
    case "clean":
      return "The script runs, and has no mistakes";
    case "script": {
      const name = goal.name ? ` called ${goal.name}` : "";
      switch (goal.has) {
        case "loop":
          return "The script has a loop";
        case "list":
          return "The script has a list";
        case "if":
          return "The script has an if";
        case "else":
          return "The script has an if with an else";
        case "sum":
          return "The script adds with +";
        case "call":
          return `The script calls ${goal.name ?? "a function"}`;
        case "function":
          return `The script has a function${name}`;
        case "let":
        case "const":
          return `The script has a ${goal.has}${name}`;
      }
    }
  }
}

/** What is wrong with one goal, or nothing. */
function goalProblems(goal: Goal): string[] {
  if (goal.goal === "made" && !(goal.on && SIMPLE.test(goal.on)))
    return [`A "made" goal is on a tag, an id or a class, not "${goal.on}".`];
  if (goal.goal === "press") {
    const kinds = [
      goal.text ?? goal.shape,
      goal.counts,
      goal.class,
      goal.moves,
    ].filter((one) => one !== undefined && one !== false);
    if (kinds.length !== 1)
      return [
        "A press goal asks for one thing: words, a count, a class or a move.",
      ];
    if (goal.typed && goal.text === undefined && goal.shape === undefined)
      return ["A press goal with something typed asks for words."];
  }
  for (const shape of "shape" in goal && goal.shape ? [goal.shape] : [])
    try {
      new RegExp(shape);
    } catch {
      return [`"${shape}" is not a shape for words.`];
    }
  return [];
}

/** What is wrong with a lesson, for whoever writes it. Empty is good. */
export function lessonProblems(lesson: Lesson): string[] {
  const start = startLesson(NO_FILES, lesson);
  if (!start.ok) return [`Its files can't be used. ${start.why}`];
  const problems: string[] = [];
  if (!/^(?:[^/]+\/)+$/.test(lesson.folder))
    problems.push("Its folder has a name, and ends with a slash.");
  const paths = lesson.files.map((file) => file.path);
  if (new Set(paths).size !== paths.length)
    problems.push("Two of its files have one path.");
  if (!paths.includes(lesson.open))
    problems.push(
      `It opens on "${lesson.open}", which isn't one of its files.`,
    );
  if (lessonDone(lessonGoals(lesson, start.set)))
    problems.push("Every goal is reached before anything is changed.");
  if (!lesson.sizes && lesson.goals?.some((goal) => isDrawn(goal) && goal.size))
    problems.push("A goal is for one size of page, so it needs `sizes`.");
  problems.push(...(lesson.goals ?? []).flatMap(goalProblems));
  return problems;
}
