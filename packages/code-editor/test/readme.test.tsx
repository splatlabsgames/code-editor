import { act, all, draw, named, press } from "./page";

import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, test } from "node:test";
import type { ComponentType } from "react";
import { EditorView } from "@codemirror/view";

import * as parts from "../src";
import { blocksIn } from "./readme";

const README = fs.readFileSync("README.md", "utf8");
const goal = () => all(".splat-frame")[0]!.getAttribute("data-goal");
const rows = () => all("[role='treeitem']").map((row) => row.textContent);

afterEach(() => draw(null));

test("the README's components do what it says", async () => {
  const blocks = await blocksIn("README.md");
  assert.equal(blocks.length, 4);
  const [FirstLesson, NightSky, MyFiles, WithRobot] = blocks.map(
    (block) => block.default,
  ) as [ComponentType, ComponentType, ComponentType, ComponentType];

  await draw(<FirstLesson />);
  assert.equal(goal(), "open");
  assert.deepEqual(rows(), ["My files", "html", "two-pages", "index.html"]);

  // With the same name, the first lesson's files are here too.
  await draw(<NightSky />);
  assert.equal(goal(), "open");
  assert.deepEqual(rows(), [
    "My files",
    "css",
    "night-sky",
    "index.html",
    "style.css",
    "html",
  ]);

  await draw(<MyFiles />);
  assert.equal(goal(), null);
  const box = EditorView.findFromDOM(all(".cm-editor")[0]!)!;
  await act(async () => box.dispatch({ changes: { from: 0, insert: "<p>" } }));
  assert.equal(box.state.doc.toString(), "<p><h1>Hello</h1>");

  await draw(<WithRobot />);
  await press("button", "Add a picture");
  assert.equal(all(".splat-choice").length, parts.PICTURES.length + 1);
  assert.ok(named("button", "Add a picture"));
});

test("the README's lesson is well made, and its limits are the real ones", () => {
  const [, written] = /const lesson: Lesson = (\{[\s\S]*?\n\});/.exec(README)!;
  const lesson = new Function(`return ${written}`)() as parts.Lesson;
  assert.deepEqual(parts.lessonProblems(lesson), []);
  assert.match(README, new RegExp(`${parts.MOST_FILES} files`));
  assert.equal(parts.BIGGEST_SET, 1024 * 1024);
  assert.match(README, new RegExp(`${parts.BIGGEST_FILE / 1024} KB`));
  assert.match(README, new RegExp(`${parts.LONGEST_NAME} letters`));
  assert.equal(parts.DEEPEST_FOLDER, 5);
});

test("the README names every part of the editor, and nothing that isn't here", () => {
  const missing = ["CodeEditor"]
    .concat(Object.keys(parts).filter((name) => /^[A-Z_]+$/.test(name)))
    // Where the pretend browser has been: only the desk needs it.
    .filter((name) => name !== "NO_VISITS" && !README.includes(name));
  assert.deepEqual(missing, []);
  for (const [, name] of README.matchAll(/`([A-Z][A-Za-z_]+)`/g))
    assert.ok(name! in parts, `${name} is in the README only`);
});
