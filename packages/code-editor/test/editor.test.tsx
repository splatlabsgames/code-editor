import { act, all, draw, named, press, typeName } from "./page";

import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { useState } from "react";
import { undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";

import {
  BIGGEST_FILE,
  CodeEditor,
  LESSON_EXAMPLES,
  NO_FILES,
  putFiles,
  type FileSet,
  type Lesson,
  type SiteFile,
} from "../src";

function setOf(...files: SiteFile[]): FileSet {
  const change = putFiles(NO_FILES, files);
  assert.ok(change.ok);
  return change.set;
}

const PETS = setOf(
  {
    path: "pets/index.html",
    words: '<title>Pets</title><link rel="stylesheet" href="stlye.css">',
  },
  { path: "pets/style.css", words: "h1 { color: red }" },
  { path: "zoo.html", words: "<h1>Zoo</h1>" },
);

let newest: FileSet = PETS;
/** The editor on a page that keeps the files itself. */
function Page({ start = PETS }: { start?: FileSet }) {
  const [files, setFiles] = useState(start);
  return (
    <CodeEditor
      files={files}
      onChange={(next) => {
        newest = next;
        setFiles(next);
      }}
    />
  );
}

beforeEach(() => {
  newest = PETS;
  window.localStorage.clear();
});

// A page that runs has a timer, which would keep the tests from ending.
afterEach(() => draw(null));

const rows = () => all("[role='treeitem']").map((row) => row.textContent);
/** The open files. The console has a tab too. */
const tabs = () =>
  all("[data-panel='code'] [role='tab']").map((tab) => tab.textContent);
const paths = () => newest.files.map((file) => file.path);
const box = () => EditorView.findFromDOM(all(".cm-editor")[0]!)!;
const code = () => box().state.doc.toString();
const address = () => all(".splat-browser-address")[0]!.textContent;
const type = (words: string) =>
  act(async () =>
    box().dispatch({
      changes: { from: 0, to: box().state.doc.length, insert: words },
    }),
  );

test("it opens on a page, with its code, its title and its address", async () => {
  await draw(<Page />);
  assert.deepEqual(rows(), [
    "My files",
    "pets",
    "index.html",
    "style.css",
    "zoo.html",
  ]);
  assert.deepEqual(tabs(), ["index.html"]);
  assert.match(code(), /^<title>Pets/);
  assert.match(all(".splat-browser-tab")[0]!.textContent!, /Pets$/);
  // The child's own site has no "https://".
  assert.equal(address(), "Address: my-site.example/pets/index.html");
  const frame = all("iframe")[0] as HTMLIFrameElement;
  assert.equal(frame.getAttribute("sandbox"), "allow-scripts allow-forms");
  // What it asked for and didn't get.
  assert.match(
    all(".splat-code-missing")[0]!.textContent!,
    /index\.html asks for stlye\.css\. There is no "stlye\.css"/,
  );
});

test("what is typed goes in the file that is open", async () => {
  await draw(<Page />);
  await press("[role='treeitem']", "style.css");
  assert.equal(code(), "h1 { color: red }");
  // The page beside it stays.
  assert.match(address()!, /pets\/index\.html$/);
  await type("h1 { color: blue }");
  const file = newest.files.find((one) => one.path === "pets/style.css");
  assert.deepEqual(file, {
    path: "pets/style.css",
    words: "h1 { color: blue }",
  });
  await press("[role='tab']", "index.html");
  assert.match(code(), /^<title>Pets/);
  await press("button", "Close index.html");
  assert.deepEqual(tabs(), ["style.css"]);
  assert.equal(code(), "h1 { color: blue }");
});

test("more than a file can hold isn't typed, and it says why", async () => {
  await draw(<Page />);
  const before = code();
  await type("x".repeat(BIGGEST_FILE + 1));
  assert.equal(code(), before);
  assert.equal(newest, PETS);
  assert.match(
    all(".splat-says[data-bad]")[0]!.textContent!,
    /A file can hold 50 KB/,
  );
  await type("<p>Less</p>");
  assert.equal(all(".splat-says[data-bad]").length, 0);
});

test("a new file goes in the picked folder, once its name is a good one", async () => {
  await draw(<Page />);
  await press("button", "New file");
  assert.equal(rows()[2], "");
  await typeName("Cat");
  assert.match(all("[role='alert']")[0]!.textContent!, /Try "cat\.html"/);
  assert.equal(newest, PETS);
  await typeName("cat.html");
  assert.deepEqual(paths(), [
    "pets/cat.html",
    "pets/index.html",
    "pets/style.css",
    "zoo.html",
  ]);
  assert.deepEqual(tabs(), ["index.html", "cat.html"]);
  assert.match(address()!, /pets\/cat\.html$/);
  // At the top, and with Escape: nothing is made.
  await press("[role='treeitem']", "My files");
  await press("button", "New file");
  await typeName("no.html", "Escape");
  assert.equal(paths().length, 4);
  assert.equal(rows().length, 6);
});

test("a new folder is made and picked, so a file can go in it", async () => {
  await draw(<Page />);
  await press("[role='treeitem']", "zoo.html");
  await press("button", "New folder");
  await typeName("birds");
  assert.deepEqual(newest.folders, ["birds/"]);
  await press("button", "New file");
  await typeName("owl.html");
  assert.ok(paths().includes("birds/owl.html"));
});

test("a folder's new name goes to its files, and the open ones stay open", async () => {
  await draw(<Page />);
  await press("[role='treeitem']", "style.css");
  await act(async () => named("[role='treeitem']", "pets").click());
  await press("button", "Rename");
  await typeName("cats");
  assert.deepEqual(paths(), ["cats/index.html", "cats/style.css", "zoo.html"]);
  assert.deepEqual(tabs(), ["index.html", "style.css"]);
  assert.equal(code(), "h1 { color: red }");
  assert.match(address()!, /cats\/index\.html$/);
});

test("Delete asks once more, and says what goes", async () => {
  await draw(<Page />);
  await press("[role='treeitem']", "pets");
  await press("button", "Delete");
  assert.equal(newest, PETS);
  assert.match(
    all(".splat-says")[0]!.textContent!,
    /This deletes the folder "pets" and 2 files in it\./,
  );
  // Something else is picked: it has to be asked again.
  await press("[role='treeitem']", "zoo.html");
  await press("[role='treeitem']", "pets");
  await press("button", "Delete");
  await press("button", "Sure? Delete");
  assert.deepEqual(paths(), ["zoo.html"]);
  assert.deepEqual(tabs(), ["zoo.html"]);
  assert.equal(code(), "<h1>Zoo</h1>");
  // The top folder can't go, or have another name.
  await press("[role='treeitem']", "My files");
  for (const name of ["Rename", "Delete"])
    assert.equal((named("button", name) as HTMLButtonElement).disabled, true);
});

test("with no files, it says how to make one", async () => {
  await draw(<Page start={NO_FILES} />);
  assert.match(
    all("[data-panel='code']")[0]!.textContent!,
    /Press New file to make one/,
  );
  await press("button", "New file");
  await typeName("index.html");
  assert.equal(code(), "");
  assert.deepEqual(paths(), ["index.html"]);
});

test("two open files with one name say which folder each is in", async () => {
  await draw(
    <Page
      start={setOf(
        { path: "a/index.html", words: "" },
        { path: "b/index.html", words: "" },
      )}
    />,
  );
  await press("[role='treeitem']", "b");
  await act(async () =>
    all("[role='treeitem']")
      .filter((row) => row.textContent === "index.html")[1]!
      .click(),
  );
  assert.deepEqual(tabs(), ["a/index.html", "b/index.html"]);
});

test("kept files are here on the next visit, and broken ones do no harm", async () => {
  const editor = <CodeEditor files={PETS} keepAs="mine" />;
  await draw(editor);
  await type("<h1>Changed</h1>");
  // Leaving at once still keeps it.
  await draw(<p>Another page</p>);
  await draw(editor);
  assert.equal(code(), "<h1>Changed</h1>");
  await draw(<p>Another page</p>);
  window.localStorage.setItem("mine", '{"files":[{"path":"../x"}]');
  await draw(editor);
  assert.match(code(), /^<title>Pets/);
});

test("a picture is shown, with its words", async () => {
  const files = setOf({ path: "cat.png", picture: "cat.png" });
  await draw(
    <CodeEditor
      files={files}
      pictures={[
        {
          name: "cat.png",
          address: "https://pics.example/c.png",
          words: "A cat",
        },
      ]}
    />,
  );
  const picture = all(".splat-code-picture img")[0] as HTMLImageElement;
  assert.deepEqual(
    [picture.src, picture.alt],
    ["https://pics.example/c.png", "A cat"],
  );
  await draw(<CodeEditor files={files} />);
  assert.match(
    all("[data-panel='code']")[0]!.textContent!,
    /That picture is gone/,
  );
});

const LINKED = setOf(
  { path: "index.html", words: "<h1>Home</h1>" },
  { path: "thanks.html", words: "<h1>Thanks</h1>" },
);
const under = () => all("[data-panel='page'] > .splat-says")[0]!.textContent!;
const notice = () => all("[data-panel='page'] [role='alert']")[0]?.textContent;

/** Says something as the helper in the page that shows would. */
async function pageSays(kind: string, words: string) {
  const frame = all("iframe").at(-1) as HTMLIFrameElement;
  const id = /splatFrame: "([\w-]+)"/.exec(
    frame.srcdoc.replaceAll("&quot;", '"').replaceAll("&amp;", "&"),
  )![1];
  await act(async () => {
    window.dispatchEvent(
      new window.MessageEvent("message", {
        data: { splatFrame: id, kind, words },
        source: frame.contentWindow,
      }),
    );
  });
}

test("a link opens its page, and Back and Forward go between them", async () => {
  await draw(<Page start={LINKED} />);
  const off = (name: string) =>
    named("button", name).getAttribute("aria-disabled");
  assert.deepEqual([off("Back"), off("Forward")], ["true", "true"]);
  await pageSays("link", "thanks.html");
  assert.match(address()!, /my-site\.example\/thanks\.html$/);
  // The code stays where the child was typing.
  assert.equal(code(), "<h1>Home</h1>");
  assert.deepEqual([off("Back"), off("Forward")], [null, "true"]);
  await press("button", "Back");
  assert.match(address()!, /index\.html$/);
  await press("button", "Forward");
  assert.match(address()!, /thanks\.html$/);
  await pageSays("history", "-1");
  assert.match(address()!, /index\.html$/);
  await pageSays("link", "mailto:sam@mail.example");
  assert.match(under(), /doesn't go to a page/);
});

test("a page that isn't there says so, until its file is made", async () => {
  await draw(<Page start={LINKED} />);
  await pageSays("link", "cat.html");
  assert.match(notice()!, /Page not found.*no "cat\.html" in the top folder/);
  assert.match(address()!, /cat\.html$/);
  assert.equal(all("iframe").length, 0);
  await press("[role='treeitem']", "My files");
  await press("button", "New file");
  await typeName("cat.html");
  assert.equal(notice(), undefined);
  assert.equal(all("iframe").length, 1);
});

test("typing in a page brings it back to the browser", async () => {
  await draw(<Page start={LINKED} />);
  await pageSays("link", "cat.html");
  await type("<h1>Fixed</h1>");
  assert.match(address()!, /index\.html$/);
  assert.equal(notice(), undefined);
});

test("a real site is not opened, and Back leaves its notice", async () => {
  await draw(<Page start={LINKED} />);
  await pageSays("link", "https://real.example/cats");
  assert.match(notice()!, /stays on your own pages.*real\.example/);
  assert.match(address()!, /real\.example\/cats$/);
  await press("button", "Back");
  assert.equal(notice(), undefined);
  assert.match(address()!, /index\.html$/);
});

test("a form says what the server got, and nothing of it is kept", async () => {
  await draw(<CodeEditor files={LINKED} keepAs="mine" />);
  const send = (method: string, sent: string[][]) =>
    pageSays("form", JSON.stringify({ action: "thanks.html", method, sent }));
  await send("get", [["name", "Sam"]]);
  assert.match(address()!, /thanks\.html\?name=Sam$/);
  assert.match(under(), /What the server got.*name is Sam.*used get/);
  await press("button", "Back");
  assert.equal(under(), "");
  await send("post", [["name", "Zed"]]);
  assert.match(address()!, /thanks\.html$/);
  assert.match(under(), /name is Zed.*isn't in the address/);
  await press("button", "Back");
  await send("get", []);
  assert.match(under(), /Nothing\..*has a name/);
  await type("<h1>Kept</h1>");
  await draw(<p>Another page</p>);
  const kept = JSON.stringify({ ...window.localStorage });
  assert.match(kept, /Kept/);
  assert.doesNotMatch(kept, /Sam|Zed/);
});

test("a page that is deleted leaves the browser too", async () => {
  await draw(<Page start={LINKED} />);
  await press("[role='treeitem']", "thanks.html");
  await press("button", "Delete");
  await press("button", "Sure? Delete");
  assert.equal(notice(), undefined);
  assert.match(address()!, /index\.html$/);
});

const SCRIPTED = setOf(
  { path: "index.html", words: '<script src="a.js"></script>' },
  { path: "a.js", words: "console.log(1)" },
  { path: "still.html", words: "<h1>Still</h1>" },
);
const wait = (ms: number) =>
  act(async () => {
    await new Promise((done) => setTimeout(done, ms));
  });
/** Whether the page's own scripts may run in the newest frame. */
const runs = () =>
  /script-src &quot;?'unsafe-inline'|script-src 'unsafe-inline'/.test(
    (all("iframe").at(-1) as HTMLIFrameElement).srcdoc,
  );
const said = () => all(".splat-code-said")[0]?.textContent ?? null;
const run = async () => {
  await press(".splat-frame-tools button", "Run");
  await wait(80);
};

test("scripts wait for Run, and typing makes them still again", async () => {
  await draw(<Page start={SCRIPTED} />);
  assert.equal(runs(), false);
  assert.match(said()!, /Press Run to start them/);
  await run();
  assert.equal(runs(), true);
  assert.match(said()!, /Nothing yet/);
  await pageSays(
    "said",
    JSON.stringify([
      ["log", "Hello"],
      ["mistake", "Oh no", "data:text/javascript;charset=utf-8;file=a.js,x", 3],
    ]),
  );
  assert.match(said()!, /Hello.*Mistake\. a\.js, line 3: Oh no/);
  await pageSays(
    "said",
    JSON.stringify([
      ["clear", ""],
      ["log", "New"],
    ]),
  );
  assert.match(said()!, /ConsoleNew$/);
  // Its links run their pages too.
  await pageSays("link", "still.html");
  assert.equal(runs(), true);
  assert.match(said()!, /This page has no scripts/);
  await press("button", "Back");
  await type("<script>1</script>");
  await wait(350);
  assert.equal(runs(), false);
  assert.match(said()!, /Press Run/);
  // A page with no scripts says so.
  await press("[role='treeitem']", "still.html");
  assert.match(said()!, /This page has no scripts/);
});

test("the console counts what is in red, and Clear empties it", async () => {
  await draw(<Page start={SCRIPTED} />);
  await run();
  await pageSays(
    "said",
    JSON.stringify([
      ["log", "Hello"],
      ["warn", "Careful"],
      ["mistake", "Oh no", "data:text/javascript;charset=utf-8;file=a.js,x", 3],
    ]),
  );
  const counts = () =>
    all(".splat-code-said-count").map((one) => one.textContent!.trim());
  assert.deepEqual(counts(), ["1 error", "1 warning"]);
  await press("button", "Clear the console");
  assert.equal(all(".splat-code-line").length, 0);
  assert.deepEqual(counts(), []);
  assert.match(said()!, /Nothing yet/);
});

test("the bar between the page and the console moves with the arrow keys", async () => {
  await draw(<Page />);
  const bar = () =>
    named("[role='separator']", "Make the console taller or shorter");
  const key = (key: string) =>
    act(async () => {
      bar().dispatchEvent(
        new window.KeyboardEvent("keydown", { key, bubbles: true }),
      );
    });
  assert.equal(bar().getAttribute("aria-valuenow"), "30");
  await key("ArrowUp");
  assert.equal(bar().getAttribute("aria-valuenow"), "35");
  await key("End");
  assert.equal(bar().getAttribute("aria-valuenow"), "10");
});

const front = () =>
  all(".splat-code-sheet").find((one) => !("behind" in one.dataset))!;
const open = () =>
  all("[data-panel='code'] [role='tab'][aria-selected='true']")[0]!.textContent;

test("todo.md is a tab in front that can't be closed, and free play has none", async () => {
  await draw(<CodeEditor files={PETS} about="Make a **page** for a zoo." />);
  assert.deepEqual(tabs(), ["todo.md", "index.html"]);
  assert.equal(open(), "todo.md");
  assert.equal(front().textContent, "Make a page for a zoo.");
  assert.equal(all("button[aria-label='Close todo.md']").length, 0);
  // The files don't have it.
  assert.ok(!rows().includes("todo.md"));
  await press("[role='treeitem']", "zoo.html");
  assert.equal(open(), "zoo.html");
  assert.match(front().className, /sheet/);
  assert.equal(front().querySelectorAll(".cm-editor").length, 1);
  // With no file open there is nothing else to show.
  await press("button", "Close zoo.html");
  await press("button", "Close index.html");
  assert.equal(open(), "todo.md");
  await draw(<CodeEditor files={PETS} />);
  assert.deepEqual(tabs(), ["index.html"]);
  assert.equal(all(".splat-code-todo").length, 0);
});

test("a look at todo.md leaves the code box as it was", async () => {
  await draw(<CodeEditor files={PETS} about="Make a page." />);
  await press("[role='tab']", "index.html");
  await type("<h1>Mine</h1>");
  const before = box();
  await press("[role='tab']", "todo.md");
  assert.equal(open(), "todo.md");
  await press("[role='tab']", "index.html");
  assert.equal(box(), before);
  await act(async () => {
    undo(box());
  });
  assert.match(code(), /^<title>Pets/);
});

test("the bar between the code and the page moves with the arrow keys", async () => {
  await draw(<Page />);
  const bar = () =>
    named("[role='separator']", "Make the page wider or narrower");
  const key = (key: string) =>
    act(async () => {
      bar().dispatchEvent(
        new window.KeyboardEvent("keydown", { key, bubbles: true }),
      );
    });
  assert.equal(bar().getAttribute("aria-orientation"), "vertical");
  assert.equal(bar().getAttribute("aria-valuenow"), "48");
  await key("ArrowLeft");
  assert.equal(bar().getAttribute("aria-valuenow"), "53");
  await key("ArrowUp");
  assert.equal(bar().getAttribute("aria-valuenow"), "53");
  await key("End");
  assert.equal(bar().getAttribute("aria-valuenow"), "20");
});

test("the files can be put away, and the toolbar brings them back", async () => {
  await draw(<Page />);
  const isAway = () => "shut" in all(".splat-code-files")[0]!.dataset;
  const rail = (name: string) =>
    press(`.splat-code-rail [aria-label="${name}"]`, name);
  await press("button", "Hide the files");
  assert.equal(isAway(), true);
  const focus = () => document.activeElement!.getAttribute("aria-label");
  assert.equal(focus(), "Show the files");
  await rail("Show the files");
  assert.equal(isAway(), false);
  assert.equal(focus(), "Hide the files");
  await press("button", "Hide the files");
  await rail("New file");
  assert.equal(isAway(), false);
  await typeName("cat.html");
  assert.ok(paths().includes("pets/cat.html"));
  await press("button", "Hide the files");
  await rail("Add a picture");
  assert.equal(isAway(), false);
  assert.equal(all(".splat-code-picker").length, 1);
});

test("the browser can fill the window, and Escape shuts only that", async () => {
  await draw(<Page />);
  const frame = all("iframe")[0];
  const isBig = () => "wholePage" in all(".splat-code")[0]!.dataset;
  await press("button", "Expand");
  await press("button", "Make the browser bigger");
  assert.equal(isBig(), true);
  // The page is not drawn again.
  assert.equal(all("iframe")[0], frame);
  await act(async () => {
    document.body.dispatchEvent(
      new window.KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      }),
    );
  });
  assert.equal(isBig(), false);
  named("button", "Collapse");
  await press("button", "Make the browser bigger");
  await press("button", "Make the browser smaller");
  assert.equal(isBig(), false);
});

test("a page that keeps going to other pages is stopped", async () => {
  await draw(<Page start={SCRIPTED} />);
  await run();
  for (let turn = 0; turn < 11; turn += 1) await pageSays("link", "index.html");
  assert.match(under(), /kept going to other pages/);
  assert.equal(runs(), false);
});

test("a script that never ends can be stopped, and is not run next time", async () => {
  const editor = <CodeEditor files={SCRIPTED} keepAs="mine" />;
  await draw(editor);
  await type('<script src="a.js"></script><p>Kept');
  await press(".splat-frame-tools button", "Run");
  // Before it starts, the files and a note are kept.
  assert.match(window.localStorage.getItem("mine")!, /Kept/);
  assert.equal(window.localStorage.getItem("mine-run"), "index.html");
  // jsdom runs no helper, so nothing answers.
  await wait(80);
  await wait(2_100);
  assert.match(said()!, /hasn't finished/);
  await pageSays("here", "");
  assert.doesNotMatch(said()!, /hasn't finished/);
  await wait(2_100);
  await press("button", "Stop the script");
  assert.equal(runs(), false);
  assert.match(under(), /The script is stopped/);
  assert.equal(window.localStorage.getItem("mine-run"), null);
  // A tab that froze leaves its note.
  await draw(<p>Another page</p>);
  window.localStorage.setItem("mine-run", "index.html");
  await draw(editor);
  assert.match(
    said()!,
    /Your script in "index\.html" did not finish last time/,
  );
  assert.equal(runs(), false);
  assert.equal(window.localStorage.getItem("mine-run"), null);
  await run();
  assert.doesNotMatch(said()!, /last time/);
  // Leaving in any other way takes the note.
  await draw(<p>Another page</p>);
  assert.equal(window.localStorage.getItem("mine-run"), null);
});

test("two editors on a page each have their own note of a stuck script", async () => {
  window.localStorage.setItem("splat-code-run-b.html", "b.html");
  const files = setOf(
    { path: "a.html", words: "<script>1</script>" },
    { path: "b.html", words: "<script>1</script>" },
  );
  await draw(
    <>
      <CodeEditor files={files} open="a.html" />
      <CodeEditor files={files} open="b.html" />
    </>,
  );
  assert.deepEqual(
    all(".splat-frame").map((each) => /last time/.test(each.textContent!)),
    [false, true],
  );
});

test("a picture is picked from the set, and goes in the picked folder", async () => {
  await draw(<Page />);
  const choices = () => all(".splat-choice");
  await press("[role='treeitem']", "pets");
  await press("button", "Add a picture");
  assert.match(
    all(".splat-code-picker p")[0]!.textContent!,
    /to put in "pets"/,
  );
  assert.equal(document.activeElement, choices()[0]);
  const cat = () =>
    choices().find((one) => one.textContent!.startsWith("cat.svg"))!;
  await act(async () => cat().click());
  assert.ok(paths().includes("pets/cat.svg"));
  assert.equal(choices().length, 0);
  assert.equal(document.activeElement?.textContent, "Add a picture");
  // It is open, and the page beside it stays.
  assert.deepEqual(tabs(), ["index.html", "cat.svg"]);
  assert.equal(
    all(".splat-code-picture img")[0]!.getAttribute("alt"),
    "An orange cat",
  );
  assert.match(address()!, /pets\/index\.html$/);
  // One that is there is marked, and only opens.
  const before = newest;
  await press("button", "Add a picture");
  assert.equal(cat().getAttribute("aria-pressed"), "true");
  await act(async () => cat().click());
  assert.equal(newest, before);
  // Escape shuts the set, and is not heard by what is round it.
  await press("button", "Add a picture");
  const escape = new window.KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true,
  });
  await act(async () => choices()[0]!.dispatchEvent(escape));
  assert.equal(escape.defaultPrevented, true);
  assert.equal(choices().length, 0);
});

test("with no pictures to choose from, there is no button for them", async () => {
  await draw(<CodeEditor files={PETS} pictures={[]} />);
  assert.throws(() => named("button", "Add a picture"));
});

const papers = () => all(".splat-code-paper") as HTMLIFrameElement[];

test("Print puts a copy of the page in a frame of its own", async () => {
  await draw(<Page start={LINKED} />);
  await pageSays("ready", "");
  await press("button", "Print");
  // Pressed twice, it is still one.
  await press("button", "Print");
  assert.equal(papers().length, 0);
  await pageSays("copy", "<h1>As it is now</h1>");
  assert.equal(papers().length, 1);
  const paper = papers()[0]!;
  assert.equal(paper.getAttribute("sandbox"), "allow-scripts allow-modals");
  assert.match(paper.srcdoc, /As it is now/);
  assert.doesNotMatch(paper.srcdoc, /script-src 'unsafe-inline'/);
  // The newest frame is the paper's.
  await pageSays("printed", "2");
  assert.equal(papers().length, 0);
  assert.match(under(), /2 pictures couldn't load/);
  // It is about that page only.
  await pageSays("link", "thanks.html");
  assert.equal(under(), "");
});

test("Print is off when there is no page, and leaves nothing behind", async () => {
  await draw(<Page start={LINKED} />);
  const print = () => named("button", "Print") as HTMLButtonElement;
  assert.equal(print().disabled, false);
  for (const lost of ["none.html", "https://real.example/"]) {
    await pageSays("link", lost);
    assert.equal(print().disabled, true, lost);
    await press("button", "Back");
    assert.equal(print().disabled, false);
  }
  // A page that doesn't answer is printed from its files.
  await press("button", "Print");
  await wait(1_600);
  assert.match(papers()[0]!.srcdoc, /Home/);
  await draw(<p>Another page</p>);
  assert.equal(papers().length, 0);
});

let passes = 0;
/** The editor with a lesson, on a page that keeps the files itself. */
function Taught({ lesson, start }: { lesson: Lesson; start: FileSet }) {
  const [files, setFiles] = useState(start);
  return (
    <CodeEditor
      files={files}
      lesson={lesson}
      onPass={() => (passes += 1)}
      onChange={(next) => {
        newest = next;
        setFiles(next);
      }}
    />
  );
}
const TWO_PAGES = LESSON_EXAMPLES[0]!;
const COLORS = LESSON_EXAMPLES[1]!;
const goals = () =>
  all(".splat-checklist-item").map((each) => "done" in each.dataset);
const lessonSays = () => all(".splat-code-todo .splat-says")[0]!.textContent!;
const words = (path: string) => {
  const file = newest.files.find((one) => one.path === path);
  return file && "words" in file ? file.words : null;
};

test("a lesson puts its files with the child's, and checks its goals", async () => {
  passes = 0;
  await draw(<Taught lesson={TWO_PAGES} start={PETS} />);
  assert.ok(paths().includes("pets/index.html"));
  assert.ok(paths().includes("html/two-pages/index.html"));
  assert.match(address()!, /html\/two-pages\/index\.html$/);
  assert.match(all(".splat-code-todo")[0]!.textContent!, /second page/);
  assert.deepEqual(goals(), [false, false, false]);
  assert.deepEqual(tabs(), ["todo.md · 0 of 3", "index.html"]);
  await type('<h1>My pets</h1><a href="cat.html">My cat</a>');
  assert.deepEqual(goals(), [true, false, false]);
  await press("button", "New file");
  await typeName("cat.html");
  assert.deepEqual(goals(), [true, true, true]);
  assert.equal(all(".splat-frame")[0]!.dataset.goal, "done");
  assert.match(lessonSays(), /Every one is checked/);
  // The new file is in front of it, so a screen reader is told as well.
  assert.deepEqual(tabs(), ["todo.md · 3 of 3", "index.html", "cat.html"]);
  assert.match(
    all("[data-panel='code'] > [role='status']")[0]!.textContent!,
    /Every one is checked/,
  );
  assert.equal(passes, 1);
});

test("a goal about the drawn page is asked of the page", async () => {
  passes = 0;
  await draw(<Taught lesson={COLORS} start={NO_FILES} />);
  // Its stylesheet is open, and the page beside it shows.
  assert.deepEqual(tabs(), ["todo.md · 0 of 2", "style.css"]);
  assert.match(address()!, /first-colors\/index\.html$/);
  const look = (...facts: string[][]) =>
    pageSays("look", JSON.stringify(facts));
  await look(["red", "black", "red"], ["none", "none", ""]);
  assert.deepEqual(goals(), [true, false]);
  await look(["blue", "black", "red"], ["pink", "none", ""]);
  assert.deepEqual(goals(), [false, true]);
  await look(["red", "black", "red"], ["pink", "none", ""]);
  assert.equal(passes, 1);
  // Another page's answer isn't about these.
  await pageSays("link", "none.html");
  assert.deepEqual(goals(), [true, true]);
});

test("a goal about a form is reached once it is sent, and stays", async () => {
  passes = 0;
  const lesson: Lesson = {
    ...TWO_PAGES,
    goals: [{ goal: "sent", name: "pet", to: "cat.html" }],
  };
  const cat = { path: `${lesson.folder}cat.html`, words: "<h1>Cat</h1>" };
  const page = { path: `${lesson.folder}index.html`, words: "<form>" };
  await draw(<Taught lesson={lesson} start={setOf(page, cat)} />);
  const send = (value: string) =>
    pageSays(
      "form",
      JSON.stringify({
        action: "cat.html",
        method: "get",
        sent: [["pet", value]],
      }),
    );
  await send("");
  assert.deepEqual(goals(), [false]);
  await press("button", "Back");
  await send("Tom");
  assert.match(address()!, /cat\.html\?pet=Tom$/);
  assert.deepEqual(goals(), [true]);
  assert.equal(passes, 1);
  await press("button", "Back");
  await type("<form><p>Changed</p>");
  assert.deepEqual(goals(), [true]);
});

test("a lesson's files are put back, once it is sure", async () => {
  await draw(<Taught lesson={COLORS} start={PETS} />);
  const start = words("css/first-colors/style.css");
  await type("h1 { color: red }");
  await pageSays("look", '[["red","black","red"],["pink","none",""]]');
  assert.deepEqual(goals(), [true, true]);
  await press("button", "New file");
  await typeName("mine.css");
  await press("button", "Put this lesson's files back");
  const says = () => all(".splat-code-files .splat-says")[0]!.textContent!;
  assert.match(
    says(),
    /puts index\.html and style\.css back as they were at the start/,
  );
  assert.equal(words("css/first-colors/style.css"), "h1 { color: red }");
  await press("button", "Sure? Put them back");
  assert.equal(says(), "");
  assert.equal(words("css/first-colors/style.css"), start);
  assert.equal(code(), start);
  assert.deepEqual(goals(), [false, false]);
  // The child's own files stay.
  assert.ok(paths().includes("css/first-colors/mine.css"));
  assert.ok(paths().includes("pets/index.html"));
});

test("a lesson keeps what is in its folder, and a deleted file stays gone", async () => {
  const mine = { path: "html/two-pages/index.html", words: "<h1>Mine</h1>" };
  await draw(<Taught lesson={TWO_PAGES} start={setOf(mine)} />);
  assert.equal(code(), "<h1>Mine</h1>");
  await press("button", "Delete");
  await press("button", "Sure? Delete");
  assert.deepEqual(paths(), []);
  // Another lesson starts afresh, with its own file open.
  await draw(<Taught lesson={COLORS} start={setOf(mine)} />);
  assert.deepEqual(tabs(), ["todo.md · 0 of 2", "style.css"]);
});

test("another lesson opens its own files, and the kept ones stay", async () => {
  function Course() {
    const [at, setAt] = useState(0);
    return (
      <>
        <button onClick={() => setAt(1)}>Next lesson</button>
        <CodeEditor keepAs="course" lesson={LESSON_EXAMPLES[at]!} />
      </>
    );
  }
  await draw(<Course />);
  assert.deepEqual(tabs(), ["todo.md · 0 of 3", "index.html"]);
  await type("<h1>Kept</h1>");
  await press("button", "Next lesson");
  assert.deepEqual(tabs(), ["todo.md · 0 of 2", "style.css"]);
  assert.deepEqual(goals(), [false, false]);
  const kept = window.localStorage.getItem("course")!;
  assert.match(kept, /<h1>Kept<\/h1>/);
});

test("a tag is closed for the child only where the lesson says so", async () => {
  const typeTag = (lesson: Lesson) =>
    draw(<Taught lesson={lesson} start={NO_FILES} />).then(async () => {
      await press("[role='treeitem']", "index.html");
      await type("<p");
      await act(async () => {
        const view = box();
        const taken = view.state.facet(EditorView.inputHandler).some((take) =>
          take(view, 2, 2, ">", () =>
            view.state.update({
              changes: { from: 2, insert: ">" },
              selection: { anchor: 3 },
              userEvent: "input.type",
            }),
          ),
        );
        if (!taken) view.dispatch({ changes: { from: 2, insert: ">" } });
      });
      return code();
    });
  assert.equal(await typeTag(TWO_PAGES), "<p>");
  assert.equal(await typeTag(COLORS), "<p></p>");
});

test("files that don't fit say so, and none are put in", async () => {
  const many = Array.from({ length: 200 }, (_, at) => ({
    path: `f${at}.html`,
    words: "",
  }));
  await draw(<Taught lesson={TWO_PAGES} start={setOf(...many)} />);
  assert.match(lessonSays(), /This lesson's files can't be put in\. .+/);
  assert.equal(all(".splat-code-todo [data-bad]").length, 1);
});

test("a page's own buttons go beside Run and Print, and Print can be left out", async () => {
  const tools = () =>
    all(".splat-frame-tools button")
      .map((each) => each.textContent)
      // The menu's own button has a picture and no words.
      .filter(Boolean);
  const frame = { tools: <button>Share</button> };
  await draw(<CodeEditor files={PETS} frame={frame} />);
  assert.deepEqual(tools().slice(0, 3), ["Run", "Print", "Share"]);
  await draw(<CodeEditor files={PETS} frame={frame} canPrint={false} />);
  assert.deepEqual(tools().slice(0, 2), ["Run", "Share"]);
});

test("a page can say what to do, and which file to open", async () => {
  await draw(
    <CodeEditor files={PETS} open="zoo.html" about="Make a page for a zoo." />,
  );
  assert.deepEqual(tabs(), ["todo.md", "zoo.html"]);
  const says = () => all(".splat-code-todo")[0]!.textContent!;
  assert.equal(says(), "Make a page for a zoo.");
  await draw(
    <CodeEditor files={PETS} lesson={TWO_PAGES} about="Two pages, please." />,
  );
  assert.match(says(), /^Two pagesTwo pages, please\.Goals/);
});

test("the buttons for files are under the list of them", async () => {
  await draw(<CodeEditor files={PETS} />);
  const [tree, tools] = [".splat-code-tree", ".splat-code-tools"].map(
    (each) => all(each)[0]!,
  );
  assert.equal(tree!.nextElementSibling, tools);
});

test("a page can save at Run, and has a note over the code", async () => {
  const told: string[] = [];
  await draw(
    <CodeEditor
      files={PETS}
      open="pets/index.html"
      onRun={() => told.push(String(runs()))}
      note={<p className="mine">Not saved yet</p>}
    />,
  );
  assert.equal(all("[data-panel='code'] > .mine").length, 1);
  assert.equal(all(".splat-frame-bar").length, 0);
  await press(".splat-frame-tools button", "Run");
  // It is told while the scripts are still.
  assert.deepEqual(told, ["false"]);
});
