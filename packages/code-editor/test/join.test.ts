import assert from "node:assert/strict";
import { test } from "node:test";

import {
  closedFrame,
  joinPage,
  readFiles,
  scriptFile,
  type SitePicture,
} from "../src/engine";
import { readElements, readTags } from "../src/engine/html";

const CAT: SitePicture = {
  name: "cat.png",
  address: "https://pictures.example/cat.png",
  words: "A cat",
};

/** A script's tag, as it is once its words are in its address. */
const script = (path: string, words: string, rest = "") =>
  `<script${rest} crossorigin src="data:text/javascript;charset=utf-8;file=${encodeURIComponent(path)},${encodeURIComponent(words)}"></script>`;

function join(files: Record<string, string>, path = "index.html") {
  const set = readFiles({
    files: [
      ...Object.entries(files).map(([path, words]) => ({ path, words })),
      { path: "pictures/cat.png", picture: "cat.png" },
      { path: "pictures/old.png", picture: "old.png" },
    ],
  });
  return joinPage(set, path, [CAT]);
}

test("tags are read as a browser reads them", () => {
  const names = (html: string) =>
    readTags(html).map((tag) => `${tag.closing ? "/" : ""}${tag.name}`);
  assert.deepEqual(names("<P>1 < 2<br/></P>"), ["p", "br", "/p"]);
  assert.deepEqual(names("<!-- <b> --><i><!doctype x><?x?></ b>"), ["i"]);
  assert.deepEqual(names("<title><b></title><b>"), ["title", "/title", "b"]);
  assert.deepEqual(names(`<script>"<b></scripty>"</script >`), [
    "script",
    "/script",
  ]);
  assert.deepEqual(names("<b><!-- never closed <i>"), ["b"]);
  assert.deepEqual(names('<b><a href="never closed>words</a>'), ["b"]);
  const [tag] = readTags(
    `<a HREF=one.html href="two.html" title='Tom &amp; "J"' hidden data-x = 4 >`,
  );
  assert.deepEqual(
    tag!.attributes.map(({ name, value }) => [name, value]),
    [
      ["href", "one.html"],
      ["title", 'Tom & "J"'],
      ["hidden", ""],
      ["data-x", "4"],
    ],
  );
});

test("elements know what they are in, with the closing tags a browser adds", () => {
  const tree = (html: string) =>
    readElements(html).map(
      ({ name, inside, text }) => `${inside?.name ?? ""}>${name}:${text}`,
    );
  assert.deepEqual(tree("<ul><li>One<li>Two <b>big</b></ul><p>A<p>B"), [
    ">ul:OneTwo big",
    "ul>li:One",
    "ul>li:Two big",
    "li>b:big",
    ">p:A",
    ">p:B",
  ]);
  assert.deepEqual(tree("<li>a<ul><li>b</ul>c</li></b><i>d"), [
    ">li:abc",
    "li>ul:b",
    "ul>li:b",
    ">i:d",
  ]);
  assert.deepEqual(
    tree("<div>1<script>two</script><style>3</style>&lt;</div>"),
    [">div:1<", "div>script:", "div>style:"],
  );
});

test("a stylesheet and a script go in the page, where they were asked for", () => {
  const page = join({
    "index.html": `<link rel="stylesheet" href="style.css" media="print"><p>Hi</p><script src="js/script.js" id="mine">not run</script>!`,
    "style.css": "p { color: red }",
    "js/script.js": "go()",
  });
  assert.equal(
    page.html,
    `<style media="print">p { color: red }</style><p>Hi</p>${script("js/script.js", "go()", ' id="mine"')}!`,
  );
  assert.deepEqual(page.missing, []);
});

test("a script keeps what says when it runs, if it is in a file", () => {
  const page = join({
    "index.html": `<script defer src="a.js"></script><script defer>b()</script><script type="module">c()</script>`,
    "a.js": "a()",
  });
  assert.equal(
    page.html,
    script("a.js", "a()", " defer") +
      script("index.html", "b()") +
      script("index.html", "c()", ` type="module"`),
  );
});

test("a script that isn't run is left alone", () => {
  for (const html of [
    `<script type="application/json">{}</script>`,
    `<script> </script>`,
    `<script>never(closed)`,
    `<!-- <script>go()</script> -->`,
  ])
    assert.equal(join({ "index.html": html }).html, html);
});

test("a script's own page has it on its own lines", () => {
  const { html } = join({
    "index.html": "<p>1</p>\n<p>2</p>\n<script>\n  four()\n</script>",
  });
  assert.equal(
    html,
    `<p>1</p>\n<p>2</p>\n${script("index.html", "\n\n\n  four()\n")}`,
  );
});

test("a mistake's file is read from the script's address", () => {
  const { html } = join(
    {
      "a/index.html": `<script src="script.js"></script>`,
      "a/script.js": "go(1, 2)",
    },
    "a/index.html",
  );
  const address = /src="([^"]*)"/.exec(html)![1]!;
  assert.equal(scriptFile(address), "a/script.js");
  for (const other of [
    "",
    "about:srcdoc",
    "data:text/javascript,go()",
    "data:text/javascript;charset=utf-8;file=<b>,go()",
  ])
    assert.equal(scriptFile(other), null, other);
});

test("a file can't end the tag its words are put in", () => {
  const page = join({
    "index.html": `<link rel=stylesheet href=style.css><script src=script.js></script>`,
    "style.css": `p::before { content: "</style><b>" }`,
    "script.js": `say("</script><b>"); say('"><b>'); say("<!--<script>")`,
  });
  assert.deepEqual(
    readTags(page.html).map((tag) => tag.name),
    ["style", "style", "script", "script"],
  );
  assert.ok(page.html.includes(String.raw`content: "<\/style><b>"`));
});

test("a picture gets its real address, in HTML and in CSS", () => {
  const real = CAT.address;
  const page = join(
    {
      "a/index.html": `<img alt="Cat" src='../pictures/cat.png'><b style="background: url(../pictures/cat.png)"></b><style>b { background: url( "/pictures/cat.png" ) } /* url(no.png) */</style><link rel="stylesheet" href="/css/style.css">`,
      "css/style.css": "p { background: url('../pictures/cat.png') }",
    },
    "a/index.html",
  );
  assert.equal(
    page.html,
    `<img alt="Cat" src="${real}"><b style="background: url(&quot;${real}&quot;)"></b><style>b { background: url("${real}") } /* url(no.png) */</style><style>p { background: url("${real}") }</style>`,
  );
  assert.deepEqual(page.missing, []);
});

test("what is asked for and can't be had is listed once, and left as it was", () => {
  const html = `<link rel="stylesheet" href="Style.css"><img src="cat.png"><img src="cat.png"><img src="index.html"><img src="pictures/old.png"><script src="https://games.example/x.js"></script><script src="style.css"></script><!-- <img src="no.png"> --><a href="no.html">`;
  const page = join({ "index.html": html, "style.css": "" });
  assert.equal(page.html, html);
  assert.deepEqual(page.missing, [
    {
      by: "index.html",
      asked: "Style.css",
      why: 'There is no "Style.css" in the top folder. It is "style.css": capital letters count.',
    },
    {
      by: "index.html",
      asked: "cat.png",
      why: 'There is no "cat.png" in the top folder. There is one in "pictures/".',
    },
    {
      by: "index.html",
      asked: "index.html",
      why: "This needs a picture, and that isn't one.",
    },
    {
      by: "index.html",
      asked: "pictures/old.png",
      why: "That picture is gone.",
    },
    {
      by: "index.html",
      asked: "https://games.example/x.js",
      why: "That is on a real site. Use your own files.",
    },
    {
      by: "index.html",
      asked: "style.css",
      why: 'This needs a file that ends in ".js".',
    },
  ]);
});

test("a file that isn't a page is shown as a browser shows it", () => {
  const files = { "style.css": "a > b { } <b>&" };
  assert.equal(
    join(files, "style.css").html,
    "<pre>a > b { } &lt;b>&amp;</pre>",
  );
  assert.equal(
    join(files, "pictures/cat.png").html,
    `<img src="${CAT.address}" alt="">`,
  );
  assert.equal(join(files, "nothing.html").html, "");
});

test("a joined page starts with the rule that closes the network", () => {
  const page = join({
    "index.html": `<link rel="stylesheet" href="style.css"><img src="pictures/cat.png">`,
    "style.css": "",
  });
  const { srcdoc } = closedFrame(page.html, {
    mode: "running",
    id: "frame-one",
    code: "code-for-one",
    pictures: [CAT.address],
  });
  const inside = / srcdoc="([^"]*)"/
    .exec(srcdoc)![1]!
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");
  assert.match(
    inside,
    /^<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; [^"]*img-src https:\/\/pictures\.example\/cat\.png;/,
  );
  assert.ok(inside.endsWith(page.html));
});

test("a page says if it has something to run", () => {
  const has = (words: string) =>
    join({ "index.html": words, "a.js": "1" }).hasScripts;
  for (const words of [
    "<script>1</script>",
    '<script src="a.js"></script>',
    '<button onclick="go()">Go</button>',
  ])
    assert.equal(has(words), true, words);
  for (const words of [
    "<p>on</p>",
    "<!-- <script>1</script> -->",
    '<script src="lost.js"></script>',
    '<script type="application/json">{}</script>',
  ])
    assert.equal(has(words), false, words);
});
