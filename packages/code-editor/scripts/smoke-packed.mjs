/** Uses the editor as npm would give it (see packed.mjs). */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { smokePacked } from "./packed.mjs";

const packageDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
// Where the shared parts are edited beside the editor, theirs may be newer
// than npm's.
const ui = path.join(packageDir, "../ui");

smokePacked({
  packageDir,
  beside: fs.existsSync(ui) ? [ui] : [],
  documents: ["README.md"],
  check: `
const engine = await import("@splatlabsgames/code-editor/engine");
const { CodeEditor } = await import("@splatlabsgames/code-editor");
const lesson = engine.LESSON_EXAMPLES[0];
const start = engine.startLesson(engine.NO_FILES, lesson);
assert.deepEqual(engine.lessonGoals(lesson, start.set), [false, false, false]);
const drawn = renderToString(
  createElement(CodeEditor, { files: start.set, lesson }),
);
assert.match(drawn, /Two pages/);
assert.match(drawn, /my-site\\.example/);
`,
});
