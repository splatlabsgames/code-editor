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
  goalsSeen,
  goalWords,
  lessonDone,
  lessonGoals,
  startLesson,
  type FileSet,
  type Lesson,
} from "../engine";

const NONE: ReadonlySet<number> = new Set();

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
  /** The goals about a drawn page that are reached, by their place. */
  const [drawn, setDrawn] = useState(NONE);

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
    onLook(path: string, facts: string[][]) {
      if (lesson) setDrawn((last) => goalsSeen(lesson, path, facts, last));
    },
    startAgain: () => setDrawn(NONE),
  };
}

/** What to do, and the goals with a mark on each one that is reached. */
export function LessonBox({
  lesson,
  about,
  reached,
  done,
  problem,
}: {
  lesson: Lesson | undefined;
  about: string;
  reached: readonly boolean[];
  done: boolean;
  problem: string;
}) {
  return (
    <div className="splat-code-lesson" role="group" aria-label="What to do">
      <p>
        {lesson ? <strong>{lesson.name}. </strong> : null}
        {about}
      </p>
      {lesson?.goals?.length ? (
        <Checklist
          label="Goals"
          items={lesson.goals.map((goal, at) => ({
            words: goalWords(goal),
            done: reached[at] ?? false,
          }))}
        />
      ) : null}
      <Says good={problem ? false : done ? true : undefined}>
        {problem
          ? `This lesson's files can't be put in. ${problem}`
          : done
            ? "Every one is checked. You did it!"
            : ""}
      </Says>
    </div>
  );
}
