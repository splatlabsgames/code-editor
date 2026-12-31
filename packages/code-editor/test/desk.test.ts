import assert from "node:assert/strict";
import { test } from "node:test";

import {
  clearDesk,
  closeTab,
  deletedFrom,
  listFolder,
  movedOn,
  NO_FILES,
  openFile,
  pathNow,
  pick,
  putFiles,
  remove,
  runPage,
  showTodo,
  startDesk,
  tabTitle,
  turnFolder,
  typedIn,
  type Desk,
  type FileSet,
} from "../src/engine";

function setOf(...paths: string[]): FileSet {
  const change = putFiles(
    NO_FILES,
    paths.map((path) => ({ path, words: "" })),
  );
  assert.ok(change.ok);
  return change.set;
}

/** The path in the pretend browser. */
const page = (desk: Desk) => pathNow(desk.visits);

const SET = setOf(
  "a/index.html",
  "a/style.css",
  "b/index.html",
  "b/more/script.js",
  "zoo.html",
);

test("a desk starts with the first index.html on it, and its folder open", () => {
  const desk = startDesk(SET);
  assert.deepEqual(
    [desk.tabs, desk.current, page(desk), desk.picked],
    [["a/index.html"], "a/index.html", "a/index.html", "a/index.html"],
  );
  assert.deepEqual([...desk.folders], ["", "a/"]);
  assert.equal(startDesk(NO_FILES).current, null);
  assert.equal(startDesk(setOf("only.css")).current, "only.css");
});

test("a stylesheet goes with the page beside it, or else the page there now", () => {
  let desk = openFile(startDesk(SET), SET, "zoo.html");
  assert.equal(page(desk), "zoo.html");
  desk = openFile(desk, SET, "a/style.css");
  assert.equal(page(desk), "a/index.html");
  // No page is beside this one.
  desk = openFile(desk, SET, "b/more/script.js");
  assert.equal(page(desk), "a/index.html");
  assert.deepEqual([...desk.folders], ["", "a/", "b/", "b/more/"]);
  assert.equal(desk.tabs.length, 4);
  // A file that is open already has one tab.
  assert.equal(openFile(desk, SET, "zoo.html").tabs.length, 4);
});

test("a closed tab opens the next one, or the last, or nothing", () => {
  let desk = startDesk(SET);
  for (const path of ["a/style.css", "zoo.html"])
    desk = openFile(desk, SET, path);
  desk = closeTab(desk, SET, "a/index.html");
  assert.equal(desk.current, "zoo.html");
  desk = closeTab(desk, SET, "zoo.html");
  assert.equal(desk.current, "a/style.css");
  desk = closeTab(desk, SET, "a/style.css");
  assert.deepEqual([desk.tabs, desk.current], [[], null]);
  // The page stays in the browser.
  assert.equal(page(desk), "a/index.html");
});

test("a new name goes everywhere the old one was", () => {
  let desk = openFile(startDesk(SET), SET, "a/style.css");
  desk = movedOn(desk, "a/", "cats/");
  assert.deepEqual(desk.tabs, ["cats/index.html", "cats/style.css"]);
  assert.deepEqual(
    [desk.current, page(desk), desk.picked],
    ["cats/style.css", "cats/index.html", "cats/style.css"],
  );
  assert.deepEqual([...desk.folders], ["", "cats/"]);
  // "a" is the start of this name, and isn't its folder.
  assert.equal(movedOn(pick(desk, "ab.css"), "a", "b").picked, "ab.css");
});

test("nothing that is deleted stays on the desk", () => {
  const desk = openFile(startDesk(SET), SET, "zoo.html");
  const without = remove(SET, "zoo.html");
  const left = deletedFrom(pick(desk, "zoo.html"), without);
  assert.deepEqual(
    [left.tabs, left.current, page(left), left.picked],
    [["a/index.html"], "a/index.html", "a/index.html", ""],
  );
  const none = deletedFrom(desk, NO_FILES);
  assert.deepEqual([none.tabs, none.current, page(none)], [[], null, null]);
  // Another page that shows stays there.
  assert.equal(page(deletedFrom(desk, remove(SET, "a/"))), "zoo.html");
  // With all of it there, nothing changes.
  assert.deepEqual(clearDesk(desk, SET), desk);
});

test("a page that is typed in shows, and typing in its files leaves it", () => {
  const desk = openFile(startDesk(SET), SET, "zoo.html");
  assert.equal(page(typedIn(desk, SET, "a/index.html")), "a/index.html");
  assert.equal(page(typedIn(desk, SET, "a/style.css")), "zoo.html");
  assert.equal(typedIn(desk, SET, "zoo.html").visits, desk.visits);
  // Nothing of the child's is showing, so the page beside it comes back.
  const lost = remove(SET, "zoo.html");
  assert.equal(page(typedIn(desk, lost, "a/style.css")), "a/index.html");
});

test("a folder opens and shuts, and lists folders before files", () => {
  const desk = turnFolder(startDesk(SET), "a/", false);
  assert.deepEqual([...desk.folders], [""]);
  assert.deepEqual([...turnFolder(desk, "b/", true).folders], ["", "b/"]);
  assert.deepEqual(
    listFolder(SET).map(({ name }) => name),
    ["a", "b", "zoo.html"],
  );
  assert.deepEqual(listFolder(SET)[1]!.inside, [
    {
      path: "b/more/",
      name: "more",
      inside: [{ path: "b/more/script.js", name: "script.js" }],
    },
    { path: "b/index.html", name: "index.html" },
  ]);
});

test("a tab says a page's title, or the file's name", () => {
  const change = putFiles(NO_FILES, [
    { path: "a/index.html", words: "<title> My\n pets </title>" },
    { path: "a/plain.html", words: "<title></title><p>Hi" },
    { path: "a/style.css", words: "<title>No</title>" },
  ]);
  assert.ok(change.ok);
  assert.deepEqual(
    ["a/index.html", "a/plain.html", "a/style.css"].map((path) =>
      tabTitle(change.set, path),
    ),
    ["My pets", "plain.html", "style.css"],
  );
});

test("Run runs the page that shows, or the one for the code", () => {
  const desk = openFile(startDesk(SET), SET, "zoo.html");
  const ran = runPage(desk, SET);
  assert.equal(page(ran), "zoo.html");
  assert.equal(ran.visits.run?.set, SET);
  const lost = remove(SET, "zoo.html");
  const beside = runPage(openFile(desk, lost, "a/style.css"), lost);
  assert.equal(page(beside), "a/index.html");
  assert.equal(beside.visits.run?.set, lost);
});

test("a desk can start with one file, or with what is beside it", () => {
  const set = setOf("a/index.html", "b/index.html", "b/style.css", "c/x.css");
  const desk = startDesk(set, "b/style.css");
  assert.equal(desk.current, "b/style.css");
  assert.equal(pathNow(desk.visits), "b/index.html");
  assert.equal(startDesk(set, "b/gone.css").current, "b/index.html");
  assert.equal(startDesk(set, "c/gone.css").current, "c/x.css");
  assert.equal(startDesk(set, "d/gone.css").current, "a/index.html");
});

test("what to do is in front at first, until a file is opened", () => {
  const start = startDesk(SET);
  assert.equal(start.todo, true);
  assert.equal(startDesk(NO_FILES).todo, true);
  const desk = openFile(start, SET, "zoo.html");
  assert.equal(desk.todo, false);
  assert.equal(closeTab(desk, SET, "zoo.html").todo, false);
  // A tab behind it can be closed, or its folder get another name.
  const back = showTodo(desk);
  assert.equal(closeTab(back, SET, "zoo.html").todo, true);
  assert.equal(movedOn(back, "a/", "cats/").todo, true);
  assert.equal(movedOn(desk, "a/", "cats/").todo, false);
});
