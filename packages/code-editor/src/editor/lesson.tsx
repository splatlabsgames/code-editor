"use client";

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { Checklist, Says } from "@splatlabsgames/ui";

import {
  filesIn,
  goalsRuled,
  goalsSaid,
  goalsSeen,
  goalsSent,
  goalWords,
  lessonDone,
  lessonLooks,
  lookReaches,
  otherSizeGoals,
  runGoals,
  lessonGoals,
  startLesson,
  type FileSet,
  type Known,
  type Lesson,
  type PageSize,
  type SaidLine,
  type Sheet,
  type SentForm,
} from "../engine";
import { Markdown } from "./markdown";

/** What to do is a document with this name. It isn't one of the files. */
export const TODO_NAME = "todo.md";
export const ALL_DONE = "Every one is checked. You did it!";

type Seen = {
  drawn: ReadonlySet<number>;
  /** The size the page was drawn at, the last time it was looked at. */
  size?: PageSize;
  files: ReadonlyMap<number, string>;
};

/** All that is in a lesson's folder, to tell if any of it has changed. */
const typedIn = (lesson: Lesson, set: FileSet) =>
  JSON.stringify(filesIn(set, lesson.folder));
const NOTHING: Seen = { drawn: new Set(), files: new Map() };

/** The old set if the new one holds the same, so nothing is drawn again. */
const sameOr = (old: ReadonlySet<number>, now: ReadonlySet<number>) =>
  old.size === now.size && [...old].every((one) => now.has(one)) ? old : now;

/**
 * A lesson over the child's files. Its own are put with them if its folder
 * has none, and its goals are checked after each change.
 */
export function useLesson(
  lesson: Lesson | undefined,
  {
    set,
    ready,
    newest,
    change,
  }: {
    set: FileSet;
    ready: boolean;
    newest: RefObject<FileSet>;
    change: (set: FileSet) => void;
  },
) {
  /**
   * The goals that need a browser and are reached, by their place. And for
   * a goal that is for one size of page: the files it was seen with.
   */
  const [seen, setSeen] = useState<Seen>(NOTHING);
  const setDrawn = (
    change: (last: ReadonlySet<number>) => ReadonlySet<number>,
  ) =>
    setSeen((last) => {
      const drawn = change(last.drawn);
      return drawn === last.drawn ? last : { ...last, drawn };
    });
  // A mark for another size of page is from the last time the page was that
  // size. It stands only if nothing has been typed since. And so does one
  // for what happened in a run: a script that is changed is run again.
  const typed = useMemo(
    () => (lesson ? typedIn(lesson, set) : ""),
    [lesson, set],
  );
  const drawn = useMemo(() => {
    const old = lesson
      ? [...otherSizeGoals(lesson, seen.size), ...runGoals(lesson)].filter(
          (at) => seen.drawn.has(at) && seen.files.get(at) !== typed,
        )
      : [];
    if (!old.length) return seen.drawn;
    const fresh = new Set(seen.drawn);
    for (const at of old) fresh.delete(at);
    return fresh;
  }, [lesson, seen, typed]);

  // Once only. A child who deletes the files may want them gone.
  const isStarted = useRef(false);
  useLayoutEffect(() => {
    if (!lesson || !ready || isStarted.current) return;
    isStarted.current = true;
    const start = startLesson(newest.current, lesson);
    if (start.ok && start.set !== newest.current) change(start.set);
  }, [lesson, ready, newest, change]);

  const reached = useMemo(
    () => (lesson ? lessonGoals(lesson, set, drawn) : []),
    [lesson, set, drawn],
  );
  const start = lesson && ready ? startLesson(set, lesson) : null;

  return {
    /** Whether each goal is reached, in the lesson's order. */
    reached,
    done: ready && lessonDone(reached),
    /** Why its files aren't here. */
    problem: start && !start.ok ? start.why : "",
    /** The page at this path answered the lesson's looks. */
    onLook(path: string, facts: string[][], files: FileSet, size?: PageSize) {
      if (!lesson) return;
      setSeen((last) => {
        const drawn = goalsSeen(lesson, path, facts, last.drawn, size);
        // What is for this size has just been seen, with these files.
        const seenWith = new Map(last.files);
        lessonLooks(lesson, path, size).forEach(({ goal }, look) => {
          const one = lesson.goals![goal]!;
          // A press stays reached, so its mark is from when it was made.
          const stays = one.goal === "press" || one.goal === "alone";
          if (!stays || lookReaches(one, facts[look] ?? []))
            seenWith.set(goal, typedIn(lesson, files));
        });
        return { drawn, size, files: seenWith };
      });
    },
    /** The stylesheets of the page at this path, and what the browser knows. */
    onRules(path: string, sheets: readonly Sheet[], known: Known) {
      if (lesson)
        setDrawn((last) =>
          sameOr(last, goalsRuled(lesson, path, sheets, known, last)),
        );
    },
    /** What the scripts of the page at this path said in a run. */
    onSaid(
      path: string,
      lines: readonly SaidLine[],
      ran: boolean,
      files: FileSet,
    ) {
      if (!lesson) return;
      setSeen((last) => {
        const drawn = sameOr(
          last.drawn,
          goalsSaid(lesson, path, lines, ran, last.drawn),
        );
        const typed = typedIn(lesson, files);
        const said = runGoals(lesson).filter((at) => {
          const { goal } = lesson.goals![at]!;
          return goal === "said" || goal === "clean";
        });
        if (
          drawn === last.drawn &&
          said.every((at) => last.files.get(at) === typed)
        )
          return last;
        const seenWith = new Map(last.files);
        for (const at of said) seenWith.set(at, typed);
        return { ...last, drawn, files: seenWith };
      });
    },
    /** The page at this path sent a form. */
    onSent(path: string, form: SentForm) {
      if (lesson) setDrawn((last) => goalsSent(lesson, set, path, form, last));
    },
    startAgain: () => setSeen(NOTHING),
  };
}

/**
 * The document in the `todo.md` tab: what to do, and the goals with a mark on
 * each one that is reached.
 */
export function TodoPage({
  lesson,
  words,
  reached,
  done,
  problem,
}: {
  lesson: Lesson | undefined;
  /** What to do, in Markdown. */
  words: string;
  reached: readonly boolean[];
  done: boolean;
  problem: string;
}) {
  return (
    <div
      className="splat-code-todo"
      role="document"
      aria-label={TODO_NAME}
      tabIndex={0}
    >
      <Markdown words={lesson ? `# ${lesson.name}\n\n${words}` : words} />
      {lesson?.goals?.length ? (
        <>
          <h4>Goals</h4>
          <Checklist
            label="Goals"
            items={lesson.goals.map((goal, at) => ({
              words: goalWords(goal),
              done: reached[at] ?? false,
            }))}
          />
        </>
      ) : null}
      <Says good={problem ? false : done ? true : undefined}>
        {problem
          ? `This lesson's files can't be put in. ${problem}`
          : done
            ? ALL_DONE
            : ""}
      </Says>
    </div>
  );
}
