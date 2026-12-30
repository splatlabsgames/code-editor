import assert from "node:assert/strict";
import { test } from "node:test";

import {
  findPlace,
  missingWords,
  readFiles,
  shownAddress,
} from "../src/engine";

const SET = readFiles({
  files: [
    "index.html",
    "css/style.css",
    "html/chapter-1/index.html",
    "html/chapter-1/about.html",
    "html/chapter-2/cat.html",
  ]
    .map((path): object => ({ path, words: "" }))
    .concat({ path: "html/pictures/cat.png", picture: "cat.png" }),
  folders: ["empty/"],
});
const FROM = "html/chapter-1/index.html";
const opens = (asked: string, from = FROM) => {
  const place = findPlace(SET, from, asked);
  return place.kind === "file" ? place.path : place;
};

test("an address is read from the page that asks", () => {
  assert.equal(opens("about.html"), "html/chapter-1/about.html");
  assert.equal(opens("./about.html"), "html/chapter-1/about.html");
  assert.equal(opens("../pictures/cat.png"), "html/pictures/cat.png");
  assert.equal(opens("/css/style.css"), "css/style.css");
  assert.equal(opens("css/style.css", "index.html"), "css/style.css");
  // Up from the top is still the top, as on a real site.
  assert.equal(opens("../../../../index.html"), "index.html");
  assert.equal(opens("https://my-site.example/css/style.css"), "css/style.css");
  assert.equal(opens(""), FROM);
});

test("a folder's address opens its index.html", () => {
  assert.equal(opens("/"), "index.html");
  assert.equal(opens("/html/chapter-1/"), FROM);
  assert.equal(opens("../chapter-1"), FROM);
  assert.deepEqual(opens("../chapter-2/"), {
    kind: "missing",
    path: "html/chapter-2/index.html",
  });
  assert.deepEqual(opens("/empty"), {
    kind: "missing",
    path: "empty/index.html",
  });
});

test("what comes after the path is kept apart from it", () => {
  assert.deepEqual(findPlace(SET, FROM, "about.html?name=Sam#dogs"), {
    kind: "file",
    path: "html/chapter-1/about.html",
    query: "?name=Sam",
    part: "#dogs",
  });
  assert.deepEqual(findPlace(SET, FROM, "#dogs"), {
    kind: "file",
    path: FROM,
    query: "",
    part: "#dogs",
  });
  assert.equal(
    shownAddress("thanks.html", "?name=Sam"),
    "my-site.example/thanks.html?name=Sam",
  );
});

test("capitals count, and what isn't there is said in words", () => {
  const says = (asked: string) => {
    const place = findPlace(SET, FROM, asked);
    assert.equal(place.kind, "missing");
    return missingWords(SET, place.kind === "missing" ? place.path : "");
  };
  assert.equal(
    says("About.html"),
    'There is no "About.html" in "html/chapter-1/". It is "about.html": capital letters count.',
  );
  assert.equal(
    says("cat.html"),
    'There is no "cat.html" in "html/chapter-1/". There is one in "html/chapter-2/".',
  );
  assert.equal(says("/dog.html"), 'There is no "dog.html" in the top folder.');
  assert.equal(
    says("my%20page.html"),
    'There is no "my page.html" in "html/chapter-1/".',
  );
  assert.equal(
    says("100%.html"),
    'There is no "100%.html" in "html/chapter-1/".',
  );
});

test("a real site is not in the files, and some addresses are not places", () => {
  for (const real of [
    "https://games.example/",
    "http://games.example/about.html",
    "//games.example/about.html",
    "https://my-site.example.games.example/",
    "https://my-site.example:8080/",
  ])
    assert.equal(findPlace(SET, FROM, real).kind, "real-site", real);
  for (const other of [
    "mailto:sam@games.example",
    "javascript:alert(1)",
    "data:text/html,hi",
    "https://",
  ])
    assert.equal(findPlace(SET, FROM, other).kind, "other", other);
});
