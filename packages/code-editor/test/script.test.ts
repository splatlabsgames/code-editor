import assert from "node:assert/strict";
import { test } from "node:test";

import {
  guardLoops,
  joinPage,
  plainMistake,
  readFiles,
  scriptHas,
} from "../src/engine";

const turn = (line: number) => `__splatTurn("script.js",${line});`;
const guarded = (words: string) => guardLoops(words, "script.js");

test("each loop gets a call that counts its turns, and no line moves", () => {
  assert.equal(
    guarded("let a = 0;\nwhile (true) {\n  a += 1;\n}"),
    `let a = 0;\nwhile (true) {${turn(2)}\n  a += 1;\n}`,
  );
  // A loop with no curly brackets gets them.
  assert.equal(guarded("while (a) b();"), `while (a) {${turn(1)}b();}`);
  assert.equal(guarded("\nfor (;;);"), `\nfor (;;){${turn(2)};}`);
  assert.equal(
    guarded("do a++; while (a < 3)"),
    `do {${turn(1)}a++;} while (a < 3)`,
  );
  assert.equal(
    guarded("for (const a of b)\n  for (const c of a) d(c);"),
    `for (const a of b)\n  {${turn(1)}for (const c of a) {${turn(2)}d(c);}}`,
  );
  assert.equal(
    guarded("if (a) while (b) c(); else d();"),
    `if (a) while (b) {${turn(1)}c();} else d();`,
  );
  const long =
    "for (const egg of eggs) {\n  if (egg) {\n    lay(egg);\n  }\n}\n";
  assert.equal(guarded(long).split("\n").length, long.split("\n").length);
});

test("a script with no loop, or one that can't be read, is left as it is", () => {
  for (const words of [
    "console.log('for a while');",
    "while (true {",
    "for (const a of b) { console.log('hi); }\n}",
    "",
  ])
    assert.equal(guarded(words), words);
  // The word in a comment or in quote marks is not a loop.
  assert.equal(
    guarded("// while (true) {}\nlet a = 'for (;;) {}';"),
    "// while (true) {}\nlet a = 'for (;;) {}';",
  );
});

test("a page's scripts are guarded when it is joined to them", () => {
  const set = readFiles({
    files: [
      {
        path: "index.html",
        words:
          '<script src="script.js" defer></script>\n<script>\nwhile (1) {}</script>',
      },
      { path: "script.js", words: "for (;;) {}" },
    ],
  });
  const { html } = joinPage(set, "index.html");
  const scripts = [...html.matchAll(/file=([\w.]+),([^"]+)"/g)].map(
    ([, file, words]) => [file, decodeURIComponent(words!)],
  );
  assert.deepEqual(scripts, [
    ["script.js", 'for (;;) {__splatTurn("script.js",1);}'],
    // A page's own script keeps the lines it is on in the page.
    ["index.html", '\n\nwhile (1) {__splatTurn("index.html",3);}'],
  ]);
});

test("a loop in an onclick is guarded too, with its line in the page", () => {
  const joined = (words: string) =>
    joinPage(
      readFiles({ files: [{ path: "index.html", words }] }),
      "index.html",
    );
  const call = (line: number) => `__splatTurn(&quot;index.html&quot;,${line});`;
  assert.equal(
    joined("<h1>Spin</h1>\n<button onclick='while (true) {}'>Go</button>").html,
    `<h1>Spin</h1>\n<button onclick="while (true) {${call(2)}}">Go</button>`,
  );
  // One on lines of its own keeps them, and the rest of its words.
  assert.equal(
    joined(`<form onsubmit="\n  for (;;) say('a &amp; b');\n  return false">`)
      .html,
    `<form onsubmit="\n  for (;;) {${call(2)}say('a &amp; b');}\n  return false">`,
  );
  // With no loop, or one that can't be read, it is left as it was typed.
  for (const words of [
    "<button onclick='go(\"for you\")'>Go</button>",
    "<button onclick='while (true {'>Go</button>",
  ]) {
    assert.equal(joined(words).html, words);
    assert.equal(joined(words).hasScripts, true);
  }
});

test("so is one in a tag that is changed for the frame, and in a link", () => {
  const { html, missing } = joinPage(
    readFiles({
      files: [
        {
          path: "index.html",
          words: `<link rel="stylesheet" href="style.css" onload="while (1) {}">
<script src="script.js" onload="while (2) {}"></script>
<script src="none.js" onerror="while (3) {}"></script>
<a href="javascript:while%20(4)%20{}">Go</a> <a href="javascript:go()">Go</a>`,
        },
        { path: "style.css", words: "p { color: navy }" },
        { path: "script.js", words: "" },
      ],
    }),
    "index.html",
  );
  assert.equal(missing.length, 1);
  const call = (line: number) =>
    `{__splatTurn(&quot;index.html&quot;,${line});}`;
  assert.ok(html.includes(`<style onload="while (1) ${call(1)}">`), html);
  assert.ok(html.includes(` onload="while (2) ${call(2)}" crossorigin`), html);
  assert.ok(html.includes(`"none.js" onerror="while (3) ${call(3)}"`), html);
  const [link, plain] = [...html.matchAll(/href="javascript:([^"]*)"/g)];
  assert.equal(
    decodeURIComponent(link![1]!),
    'while (4) {__splatTurn("index.html",4);}',
  );
  assert.equal(plain![1], "go()");
});

test("a lesson can ask what a script is made of", () => {
  const script = `
const eggs = ["brown", "white"];
let count = 0;
function cluck(times) {
  for (const egg of eggs) {
    count = count + 1;
  }
  if (count > 3) {
    console.log("Lots");
  } else {
    console.log("Few");
  }
}
const lay = () => Math.random();
setInterval(cluck, 1000);
`;
  const has = (
    ...asked: Parameters<typeof scriptHas> extends [string, ...infer Rest]
      ? Rest
      : never
  ) => scriptHas(script, ...asked);
  for (const part of [
    "loop",
    "function",
    "list",
    "if",
    "else",
    "let",
    "const",
    "sum",
    "call",
  ] as const)
    assert.equal(has(part), true, part);
  assert.equal(has("function", "cluck"), true);
  assert.equal(has("function", "lay"), true, "one that is given a name");
  assert.equal(has("function", "peck"), false);
  assert.equal(has("let", "count"), true);
  assert.equal(has("let", "eggs"), false);
  assert.equal(has("const", "eggs"), true);
  assert.equal(has("call", "setInterval"), true);
  assert.equal(has("call", "random"), true, "one that belongs to something");
  assert.equal(has("call", "setTimeout"), false);

  assert.equal(
    scriptHas("let a = 1 + 2;", "sum"),
    false,
    "two typed-in values",
  );
  assert.equal(scriptHas("let a = b - 2;", "sum"), false);
  assert.equal(scriptHas('let a = "Hi " + name;', "sum"), true);
  assert.equal(scriptHas("eggs.forEach(lay);", "loop"), true);
  assert.equal(scriptHas("// for (;;) {}", "loop"), false);
  assert.equal(scriptHas("if (a) { b(); }", "else"), false);
  assert.equal(scriptHas("const a = [];", "let"), false);
});

test("a beginner's mistakes are told in plain words, in each browser's", () => {
  const SAID: Record<string, string[]> = {
    "There is nothing called scor.": [
      "ReferenceError: scor is not defined",
      "ReferenceError: Can't find variable: scor",
    ],
    "console.lg is not something that can be called.": [
      "TypeError: console.lg is not a function",
      "TypeError: console.lg is not a function. (In 'console.lg('hi')', 'console.lg' is undefined)",
    ],
    "A const can't be given a new value.": [
      "TypeError: Assignment to constant variable.",
      "TypeError: Attempted to assign to readonly property.",
      "TypeError: invalid assignment to const 'eggs'",
    ],
    "The name eggs is made twice.": [
      "SyntaxError: Identifier 'eggs' has already been declared",
      "SyntaxError: Cannot declare a let variable twice: 'eggs'.",
      "SyntaxError: redeclaration of let eggs",
    ],
    "The script looked for something on the page and didn't find it": [
      "TypeError: Cannot set properties of null (setting 'textContent')",
      "TypeError: Cannot read properties of null (reading 'addEventListener')",
      "TypeError: null is not an object (evaluating 'h.textContent = 'x'')",
      "TypeError: h is null",
    ],
    "The script tried to use something that has no value.": [
      "TypeError: Cannot read properties of undefined (reading 'x')",
      "TypeError: undefined is not an object (evaluating 'l[3].x')",
      "TypeError: l[3] is undefined",
    ],
    "eggs is used before the line that makes it.": [
      "ReferenceError: Cannot access 'eggs' before initialization",
      "ReferenceError: Cannot access 'eggs' before initialization.",
      "ReferenceError: can't access lexical declaration 'eggs' before initialization",
    ],
    "A function calls itself again and again": [
      "RangeError: Maximum call stack size exceeded",
      "RangeError: Maximum call stack size exceeded.",
      "InternalError: too much recursion",
    ],
    "A loop with of needs a list": [
      "TypeError: 5 is not iterable",
      "TypeError: number is not iterable",
    ],
    "A ( is never closed.": [
      "SyntaxError: missing ) after argument list",
      "SyntaxError: Unexpected token ';'. Expected ')' to end an argument list.",
    ],
    "The script ends too soon": [
      "SyntaxError: Unexpected end of input",
      "SyntaxError: Unexpected end of script",
      "SyntaxError: missing } after function body",
    ],
    "Look for a missing quote mark, or a curly quote": [
      "SyntaxError: Invalid or unexpected token",
      "SyntaxError: Unexpected EOF",
      "SyntaxError: Invalid character '\\u201c'",
      "SyntaxError: unterminated string literal",
    ],
    "Look for a missing bracket, quote mark or comma": [
      "SyntaxError: Unexpected token '}'",
      "SyntaxError: Parser error",
      "SyntaxError: Unexpected string",
      "SyntaxError: Unexpected identifier 'a'",
      "SyntaxError: Unexpected keyword 'else'",
    ],
  };
  for (const [plain, all] of Object.entries(SAID))
    for (const words of all)
      assert.ok(
        plainMistake(words)?.includes(plain),
        `${words} → ${plainMistake(words)}`,
      );
  for (const words of [
    "Something odd",
    "Error: my own",
    "This loop never ends.",
  ])
    assert.equal(plainMistake(words), null);
});
