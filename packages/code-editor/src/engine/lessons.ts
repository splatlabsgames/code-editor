/**
 * Lessons: some files to start with, and goals to reach by changing them. A
 * goal about what is in the files is checked here. One about the page as it
 * is drawn is asked of the page (`frameLook`), since only a browser knows.
 */
import { findPlace } from "./addresses";
import {
  fileAt,
  filesIn,
  NO_FILES,
  putFiles,
  type Change,
  type FileSet,
  type SiteFile,
} from "./files";
import type { Look } from "./frame";
import { attributeOf, readElements, type HtmlElement } from "./html";

/** What a goal can ask the drawn page about, and its name for a child. */
export const GOAL_STYLES = {
  color: "color",
  "background-color": "background color",
  "font-size": "letter size",
  "font-family": "font",
} as const;
export type GoalStyle = keyof typeof GOAL_STYLES;

/** Every path in a lesson is from its own folder: `index.html`. */
export type Goal = {
  /** What to do, in place of the words the goal has of its own. */
  says?: string;
} & (
  | FileGoal
  | ((PageGoal | DrawnGoal) & {
      /** The page it is about. The file the lesson opens on, if none. */
      page?: string;
    })
);

/** There is a file here. */
type FileGoal = { goal: "file"; path: string };

/** Things that can be read in a page's file. */
type PageGoal =
  /** The page has this tag, with these words, in one of those. */
  | { goal: "tag"; tag: string; text?: string; inside?: string }
  /** A link goes to this file, and it is there. With no file, to any. */
  | { goal: "link"; to?: string }
  /** A picture shows, and has words for people who can't see it. */
  | { goal: "picture" };

/** Things that only the drawn page can say. */
type DrawnGoal =
  /** The first of these has this style. With no value, one from a rule. */
  | { goal: "style"; on: string; style: GoalStyle; value?: string }
  /** After a press on this, that says these words, and didn't before. */
  | { goal: "press"; press: string; on: string; text: string };

export type Lesson = {
  /** Its own key, in lower case with dashes. */
  id: string;
  name: string;
  /** What to do, in a line or two. */
  about: string;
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
  const shows = (element: HtmlElement) => {
    const to = opens(set, path, element, "src");
    return (
      element.name === "img" && to !== null && "picture" in fileAt(set, to)!
    );
  };
  switch (goal.goal) {
    case "tag":
      return elements.some(
        (element) =>
          element.name === goal.tag &&
          has(element.text, goal.text ?? "") &&
          (!goal.inside || isInside(element, goal.inside)),
      );
    case "link":
      return elements.some((element) => {
        if (element.name !== "a") return false;
        const to = opens(set, path, element, "href");
        const right = goal.to ? to === folder + goal.to : to && to !== path;
        // One with nothing in it can't be seen, or pressed.
        const seen =
          element.text.trim() ||
          elements.some((one) => one.inside === element && shows(one));
        return Boolean(right && seen);
      });
    case "picture":
      return elements.some(
        (element) =>
          shows(element) && Boolean(attributeOf(element, "alt")?.trim()),
      );
  }
}

const isDrawn = (goal: Goal): goal is Goal & DrawnGoal =>
  goal.goal === "style" || goal.goal === "press";

const pageOf = (lesson: Lesson, goal: { page?: string }) =>
  lesson.folder + (goal.page ?? lesson.open);

/**
 * What to ask of the page at `path` when it is shown: each look, and which
 * goal it is for, by its place in the lesson's list.
 */
export function lessonLooks(
  lesson: Lesson,
  path: string,
): { goal: number; look: Look }[] {
  return (lesson.goals ?? []).flatMap((goal, at) => {
    if (!isDrawn(goal) || pageOf(lesson, goal) !== path) return [];
    const { on } = goal;
    const look =
      goal.goal === "press"
        ? { on, press: goal.press }
        : { on, style: goal.style, value: goal.value ?? "" };
    return [{ goal: at, look }];
  });
}

/** The first font in a list, which is the one that was chosen. */
const firstFont = (fonts: string) =>
  loose(fonts.split(",")[0]!.replace(/["']/g, ""));

/** Whether what a look found reaches its goal. */
export function lookReaches(goal: Goal, facts: readonly string[]): boolean {
  if (facts.length < 3 || !isDrawn(goal)) return false;
  if (goal.goal === "press") {
    const [before, now, pressed] = facts;
    return (
      pressed === "yes" && has(now!, goal.text) && !has(before!, goal.text)
    );
  }
  const [is, plain, wanted] = facts;
  if (goal.value === undefined) return is !== plain;
  return goal.style === "font-family"
    ? firstFont(is!) === firstFont(wanted!)
    : is === wanted;
}

/**
 * Which goals about a drawn page are reached, by their place in the lesson's
 * list, once the page at `path` has answered its looks (`lessonLooks`). A
 * press is made once, so its goal stays reached. A style has to stay.
 */
export function goalsSeen(
  lesson: Lesson,
  path: string,
  facts: readonly (readonly string[])[],
  drawn: ReadonlySet<number>,
): ReadonlySet<number> {
  const seen = new Set(drawn);
  lessonLooks(lesson, path).forEach(({ goal: at }, look) => {
    const goal = lesson.goals![at]!;
    if (lookReaches(goal, facts[look] ?? [])) seen.add(at);
    else if (goal.goal !== "press") seen.delete(at);
  });
  return seen;
}

/**
 * Whether each goal is reached, in the lesson's order. `drawn` is which of
 * the goals about a drawn page have been, by their place in that order.
 */
export function lessonGoals(
  lesson: Lesson,
  set: FileSet,
  drawn: ReadonlySet<number> = new Set(),
): boolean[] {
  return (lesson.goals ?? []).map((goal, at) => {
    if (goal.goal === "file")
      return fileAt(set, lesson.folder + goal.path) !== null;
    if (isDrawn(goal))
      return drawn.has(at) && fileAt(set, pageOf(lesson, goal)) !== null;
    return pageHas(set, pageOf(lesson, goal), goal, lesson.folder);
  });
}

/** Every goal is reached. Free play has none, and is never done. */
export const lessonDone = (goals: readonly boolean[]) =>
  goals.length > 0 && goals.every(Boolean);

/** A goal in a child's words, for the list by the page. */
export function goalWords(goal: Goal): string {
  if (goal.says) return goal.says;
  switch (goal.goal) {
    case "file":
      return `There is a file called ${goal.path}`;
    case "tag": {
      const tag = `<${goal.tag}>`;
      const inside = goal.inside ? ` inside <${goal.inside}>` : "";
      return goal.text
        ? `${tag}${inside} says "${goal.text}"`
        : `The page has ${tag}${inside}`;
    }
    case "link":
      return `A link goes to ${goal.to ?? "another of your files"}`;
    case "picture":
      return "A picture shows, and its alt says what is in it";
    case "style": {
      const style = GOAL_STYLES[goal.style];
      return goal.value === undefined
        ? `A rule gives ${goal.on} a ${style}`
        : `The ${style} of ${goal.on} is ${goal.value}`;
    }
    case "press":
      return `After a press on ${goal.press}, ${goal.on} says "${goal.text}"`;
  }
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
  return problems;
}
