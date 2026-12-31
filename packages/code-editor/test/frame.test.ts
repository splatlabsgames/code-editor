import assert from "node:assert/strict";
import { test } from "node:test";

import {
  frameLoops,
  closedFrame,
  frameKnows,
  readFrameSays,
  type FrameMode,
} from "../src/engine";

const ID = "frame-one";
const CODE = "code-for-one";
const closed = (html: string, mode: FrameMode, pictures: string[] = []) =>
  closedFrame(html, { mode, id: ID, code: CODE, pictures });

const ruleOf = (srcdoc: string) => /content="([^"]*)"/.exec(srcdoc)![1]!;

test("a frame may do only what it needs", () => {
  assert.equal(closed("", "typing").sandbox, "allow-scripts allow-forms");
  assert.equal(closed("", "running").sandbox, "allow-scripts allow-forms");
  assert.equal(closed("", "printing").sandbox, "allow-scripts allow-modals");
});

test("both frames start with the rule, before anything of the page's", () => {
  for (const mode of ["typing", "running", "printing"] as const) {
    const { srcdoc, sandbox } = closed("<b>Mine</b>", mode);
    const start = /^<!doctype html><meta http-equiv="Content-Security-Policy"/;
    assert.match(srcdoc, start);
    const inside = /<iframe [^>]*sandbox="([^"]*)" srcdoc="([^"]*)">/.exec(
      srcdoc,
    )!;
    assert.equal(inside[1], sandbox);
    const page = inside[2]!.replaceAll("&quot;", '"').replaceAll("&amp;", "&");
    assert.match(page, start);
    assert.equal(ruleOf(page), ruleOf(srcdoc));
    assert.ok(page.endsWith("<b>Mine</b>"));
  }
});

test("a page's own scripts are allowed only while it runs", () => {
  const scripts = (mode: FrameMode) =>
    /script-src ([^;]*)/.exec(ruleOf(closed("", mode).srcdoc))![1];
  assert.equal(scripts("typing"), `'nonce-${CODE}'`);
  assert.equal(scripts("running"), "'unsafe-inline' data:");
  assert.equal(scripts("printing"), `'nonce-${CODE}'`);
});

test("only the pictures it is given may load", () => {
  const pictures = (list: string[]) =>
    /img-src ([^;]*)/.exec(ruleOf(closed("", "typing", list).srcdoc))![1];
  assert.equal(pictures([]), "'none'");
  assert.equal(
    pictures([
      "https://pictures.example/cat.png?v=2",
      "data:image/png;base64,AA==",
    ]),
    "https://pictures.example/cat.png data:",
  );
  for (const bad of [
    "cat.png",
    "https:",
    "javascript:1",
    "https://a.example/x;script-src *",
  ])
    assert.throws(() => pictures([bad]), /address of a picture/, bad);
});

test("an id or a code that could end its quote is refused", () => {
  for (const bad of ["short", 'a"b"c"d"e', "</script><b>"]) {
    assert.throws(() =>
      closedFrame("", { mode: "typing", id: bad, code: CODE }),
    );
    assert.throws(() => closedFrame("", { mode: "typing", id: ID, code: bad }));
  }
});

test("a message that isn't from the helper, or not for this frame, is nothing", () => {
  const good = { splatFrame: ID, kind: "ready", words: "" };
  assert.deepEqual(readFrameSays(good, ID), { kind: "ready" });
  assert.deepEqual(
    readFrameSays({ ...good, kind: "scroll", words: "120" }, ID),
    { kind: "scroll", top: 120 },
  );
  for (const bad of [
    null,
    "ready",
    [],
    {},
    { ...good, splatFrame: "another-one" },
    { ...good, kind: "html" },
    { ...good, words: 4 },
    { ...good, kind: "form", words: "{" },
    { ...good, kind: "form", words: "null" },
    { ...good, kind: "form", words: '{"sent":4}' },
    { ...good, kind: "history", words: "back" },
    { ...good, kind: "scroll", words: "down" },
    { ...good, kind: "scroll", words: "-4" },
    { ...good, kind: "scroll", words: "Infinity" },
    { ...good, kind: "look", words: "[" },
    { ...good, kind: "look", words: "{}" },
  ])
    assert.equal(readFrameSays(bad, ID), null, JSON.stringify(bad));
});

test("a page that asks about its loops gets the same scripts, guarded", () => {
  const says = (words: string) =>
    readFrameSays({ splatFrame: ID, kind: "loops", words }, ID);
  const asked = ["while (a) b()", "go('for you')"];
  assert.deepEqual(says(JSON.stringify([...asked, 4, "x".repeat(2_001)])), {
    kind: "loops",
    scripts: asked,
  });
  const many = says(JSON.stringify(Array.from({ length: 500 }, () => "a")));
  assert.ok(many?.kind === "loops" && many.scripts.length === 100);
  assert.equal(says("{}"), null);
  assert.equal(says("["), null);
  assert.deepEqual(frameLoops(ID, asked), {
    splatFrame: ID,
    ask: "loops",
    loops: [
      ["while (a) b()", 'while (a) {__splatTurn("",1);b()}'],
      ["go('for you')", "go('for you')"],
    ],
  });
});

test("what a page says is words, and not too many", () => {
  const says = (kind: string, words: unknown) =>
    readFrameSays({ splatFrame: ID, kind, words }, ID);
  const long = "x".repeat(5_000);
  const form = says(
    "form",
    JSON.stringify({
      action: long,
      method: "delete",
      sent: [
        [long, { a: 1 }],
        4,
        ...Array.from({ length: 100 }, () => ["a", "b"]),
      ],
    }),
  );
  assert.ok(form?.kind === "form");
  assert.equal(form.action.length, 1_000);
  assert.equal(form.method, "get");
  assert.equal(form.sent.length, 50);
  assert.deepEqual(form.sent[0], { name: "x".repeat(1_000), value: "" });
  assert.deepEqual(form.sent[1], { name: "", value: "" });
  assert.deepEqual(says("link", long), {
    kind: "link",
    address: "x".repeat(1_000),
  });
  assert.deepEqual(says("history", "-1"), { kind: "history", steps: -1 });
  assert.deepEqual(says("printed", "lots"), {
    kind: "printed",
    missingPictures: 0,
  });
  const look = says(
    "look",
    JSON.stringify([
      [long, 4, "yes", "more", "too many"],
      "no",
      ...Array.from({ length: 100 }, () => []),
    ]),
  );
  assert.ok(look?.kind === "look");
  assert.equal(look.facts.length, 50);
  assert.deepEqual(look.facts[0], ["x".repeat(1_000), "", "yes", "more"]);
  assert.deepEqual(look.facts[1], []);
  assert.equal(says("copy", "x".repeat(4_000_001)), null);
  const file = "data:text/javascript;charset=utf-8;file=pets%2Fa.js,x";
  const said = says(
    "said",
    JSON.stringify([
      ...Array.from({ length: 150 }, () => ["log", "old"]),
      ["mistake", "Oh no", file, 4],
      ["mistake", "Oh no", "about:srcdoc", 90],
      ["shout", long],
      7,
    ]),
  );
  assert.ok(said?.kind === "said");
  assert.equal(said.lines.length, 100);
  assert.deepEqual(said.lines.slice(-4), [
    { how: "mistake", words: "Oh no", file: "pets/a.js", line: 4 },
    { how: "mistake", words: "Oh no", file: null, line: null },
    { how: "log", words: "x".repeat(1_000), file: null, line: null },
    { how: "log", words: "", file: null, line: null },
  ]);
  assert.equal(says("said", "{}"), null);
  assert.equal(says("said", "["), null);
});

test("the browser's word on styles is a letter for each, and nothing else", () => {
  const says = (words: string) =>
    readFrameSays(
      { splatFrame: "frame-one", kind: "knows", words },
      "frame-one",
    );
  assert.deepEqual(says("ynvy"), { kind: "knows", known: "ynvy" });
  assert.deepEqual(says(""), { kind: "knows", known: "" });
  assert.equal(says("yes"), null);
  assert.equal(says("y".repeat(1001)), null);
  assert.deepEqual(frameKnows("frame-one", [["color", "navy"]]), {
    splatFrame: "frame-one",
    ask: "knows",
    asks: [["color", "navy"]],
  });
});
