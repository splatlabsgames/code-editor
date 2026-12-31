import assert from "node:assert/strict";
import { test } from "node:test";

import {
  allWorks,
  cssAsks,
  cssMistakes,
  hasRule,
  readCss,
  type Known,
} from "../src/engine";

const yes: Known = () => "y";
/** A browser that knows three styles, and a few of their values. */
const some: Known = (name, value) =>
  !["color", "padding", "display"].includes(name)
    ? "n"
    : /^(navy|red|10px|none|flex)$/.test(value)
      ? "y"
      : "v";

const said = (css: string, known = yes) =>
  cssMistakes(readCss(css), known).map(
    ({ line, words }) => `${line}: ${words}`,
  );

test("a sheet with nothing wrong has no mistakes", () => {
  const css = `/* The shop */
h1, .sign { color: navy; padding: 10px }

@media (max-width: 600px) {
  .menu a:hover { display: none; }
}
@keyframes spin { from { rotate: 0turn } to { rotate: 1turn } }
@font-face { font-family: "Egg"; src: url("egg.woff") }
p::after { content: "{;}"; background: url(a;b.png) }
.a { .b { color: red } }
`.replace(".a { .b { color: red } }", ".a { &:hover { color: red } }");
  assert.deepEqual(said(css), []);
  const { rules } = readCss(css);
  assert.deepEqual(rules[0]!.on, ["h1", ".sign"]);
  assert.deepEqual(rules[1]!.inside, ["@media (max-width: 600px)"]);
  assert.equal(rules[1]!.line, 5);
});

test("what is missing is found, with its line", () => {
  assert.deepEqual(said("h1 {\n  color: navy\n  padding: 10px;\n}"), [
    "2: Is a ; missing at the end of this line? Without it, the next line is lost too.",
  ]);
  assert.deepEqual(said("h1 {\n  color navy;\n}"), [
    '2: "color navy" needs a : between the style and its value.',
  ]);
  assert.deepEqual(said("h1 {\n  color: ;\n}"), [
    "2: color has no value after the :",
  ]);
  assert.deepEqual(said("h1 {\n  color: navy;\n\np { color: red }\n"), [
    "1: This rule is never closed with a }, so the rule after it is lost.",
  ]);
  assert.deepEqual(said("h1 {\n  color: navy;\n"), [
    "1: This rule is never closed with a }.",
  ]);
  assert.deepEqual(said("h1\n  color: navy;\n}\np { color: red }"), [
    "1: This isn't inside a rule. Is a { missing?",
  ]);
  assert.deepEqual(said("h1 { color: navy }\n}"), [
    "2: This } closes nothing. Is there one too many?",
  ]);
  assert.deepEqual(said("h1 { color: navy }\n/* to do"), [
    "2: This note is never closed with */, so all that comes after it is a note.",
  ]);
  assert.deepEqual(said("{ color: navy }"), [
    "1: A rule says what it styles before its {.",
  ]);
  assert.deepEqual(said("h1 { color: navy }\np"), [
    "2: This isn't a rule yet. A rule has a { and a }.",
  ]);
});

test("a value on more than one line is one value", () => {
  const css = "p {\n  font-family: Georgia,\n    serif;\n  color: red;\n}";
  assert.deepEqual(said(css), []);
  assert.equal(readCss(css).rules[0]!.lines[0]!.value, "Georgia,\n    serif");
});

test("the rule after one that was never closed is still read", () => {
  const { rules } = readCss(
    ".x {\n  color: red\n.y { color: navy }\np { color: red }",
  );
  assert.deepEqual(
    rules.map((rule) => [rule.on[0], rule.line, rule.lines.length]),
    [
      [".x", 1, 1],
      [".y", 3, 1],
      ["p", 4, 1],
    ],
  );
});

test("the browser is asked about each style once, and its answer is told", () => {
  const css =
    "h1 { color: navy; colour: red; color: nayv !important }\np { color: navy; text-align: centre }\n@font-face { src: url(a) }";
  assert.deepEqual(cssAsks([readCss(css)]), [
    ["color", "navy"],
    ["colour", "red"],
    ["color", "nayv"],
    ["text-align", "centre"],
  ]);
  assert.deepEqual(said(css, some), [
    '1: The browser doesn\'t know a style called "colour". In CSS it is spelled "color".',
    '1: The browser doesn\'t understand "nayv" for color.',
    '2: The browser doesn\'t know a style called "text-align".',
  ]);
  const centre: Known = () => "v";
  assert.deepEqual(said("p { text-align: centre }", centre), [
    '1: The browser doesn\'t understand "centre" for text-align. In CSS it is spelled "center".',
  ]);
  // Until it answers, nothing is said, and nothing counts as working.
  const silent: Known = () => undefined;
  assert.deepEqual(said(css, silent), []);
  assert.equal(allWorks([readCss(css)], silent), false);
});

test("a rule can be asked for: what it styles, a style, a value, a place", () => {
  const sheets = [
    readCss(`.card, .box { padding-left: 10px; border-radius: 4px; colour: red }
a:hover { color: red }
@media print { nav { display: none } }
@media (max-width: 600px) { .row { display: block } }
@media (prefers-reduced-motion: reduce) { .egg { animation: none } }
h2 { color: navy
  padding: 10px }`),
  ];
  const has = (ask: Parameters<typeof hasRule>[1], known = yes) =>
    hasRule(sheets, ask, known);
  assert.equal(has({ on: ".card" }), true);
  assert.equal(has({ on: " .BOX " }), true);
  assert.equal(has({ on: ".car" }), false);
  assert.equal(has({ on: ".card", style: "padding" }), true);
  assert.equal(has({ on: ".card", style: "margin" }), false);
  // Round corners are not a border.
  assert.equal(has({ on: ".card", style: "border" }), false);
  assert.equal(has({ on: ".card", style: "border-radius" }), true);
  assert.equal(has({ on: ":hover" }), true);
  assert.equal(has({ on: "a:hover", style: "color", value: "RED" }), true);
  assert.equal(has({ on: "a:hover", style: "color", value: "navy" }), false);
  assert.equal(has({ on: "nav", style: "display", inside: "print" }), true);
  assert.equal(has({ on: "nav", inside: "screen" }), false);
  // One for paper is not a rule for every day.
  assert.equal(has({ on: "nav" }), false);
  assert.equal(has({ on: ".row", inside: "screen" }), true);
  assert.equal(has({ on: ".egg", inside: "less-motion" }), true);
  // A line that the browser doesn't know, or that lost its ";", isn't one.
  assert.equal(has({ on: ".card", style: "colour" }, some), false);
  assert.equal(has({ on: "h2" }), false);
});

test("every line works, or not", () => {
  assert.equal(allWorks([readCss("h1 { color: navy }")], some), true);
  assert.equal(allWorks([readCss("h1 { colour: navy }")], some), false);
  assert.equal(allWorks([readCss("h1 { color: navy }\n}")], some), false);
  assert.equal(allWorks([readCss("")], yes), false);
  assert.equal(allWorks([], yes), false);
});
