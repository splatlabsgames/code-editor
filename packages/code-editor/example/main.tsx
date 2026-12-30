import { useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import {
  CodeEditor,
  LESSON_EXAMPLES,
  NO_FILES,
  putLessonBack,
  type FileSet,
} from "@splatlabsgames/code-editor";
import "@splatlabsgames/ui/styles.css";
import "@splatlabsgames/code-editor/styles.css";
import "./page.css";

/** Every example lesson's files, each in its own folder. */
const FILES = LESSON_EXAMPLES.reduce<FileSet>((set, lesson) => {
  const change = putLessonBack(set, lesson);
  return change.ok ? change.set : set;
}, NO_FILES);

const PLACES = [
  { id: "", name: "Free play", lesson: undefined },
  ...LESSON_EXAMPLES.map((lesson) => ({
    id: lesson.id,
    name: lesson.name,
    lesson,
  })),
];

/** What the address names after its "#", or free play. */
function useShown() {
  const hash = useSyncExternalStore(
    (changed) => {
      window.addEventListener("hashchange", changed);
      return () => window.removeEventListener("hashchange", changed);
    },
    () => window.location.hash.slice(1),
  );
  return PLACES.find((place) => place.id === hash) ?? PLACES[0]!;
}

function Example() {
  const shown = useShown();
  return (
    <main>
      <h1>Code editor</h1>
      <p>
        Your files are kept in this browser. Every lesson uses the same ones.
      </p>
      <nav aria-label="What to try">
        {PLACES.map((place) => (
          <a
            key={place.id}
            href={`#${place.id}`}
            aria-current={place === shown ? "page" : undefined}
          >
            {place.name}
          </a>
        ))}
      </nav>
      <CodeEditor
        files={FILES}
        keepAs="code-editor-example"
        lesson={shown.lesson}
      />
    </main>
  );
}

createRoot(document.getElementById("page")!).render(<Example />);
