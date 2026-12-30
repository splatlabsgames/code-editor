import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";

import {
  addPicture,
  closedFrame,
  joinPage,
  NO_FILES,
  PICTURES,
  putFiles,
} from "../src/engine";

const { DOMParser } = new JSDOM("").window;

test("each of the package's own pictures is a whole drawing, with words", () => {
  for (const { name, address, words } of PICTURES) {
    assert.ok(addPicture(NO_FILES, "pictures/", name).ok, name);
    assert.match(words, /^An? /);
    const svg = decodeURIComponent(address.split(",")[1]!);
    const drawn = new DOMParser().parseFromString(svg, "image/svg+xml");
    assert.equal(drawn.documentElement.nodeName, "svg", name);
    assert.doesNotMatch(svg, /undefined|NaN/);
    // A frame takes its address as it is.
    closedFrame("", {
      mode: "typing",
      id: "frame-id",
      code: "frame-code",
      pictures: [address],
    });
  }
});

test("a page knows where its site's pictures are, for a script", () => {
  const change = putFiles(NO_FILES, [
    { path: "a/index.html", words: "" },
    { path: "a/pet.svg", picture: "cat.svg" },
    { path: "gone.svg", picture: "gone.svg" },
  ]);
  assert.ok(change.ok);
  const { pictures } = joinPage(change.set, "a/index.html", PICTURES);
  const cat = PICTURES.find((one) => one.name === "cat.svg")!;
  assert.deepEqual(pictures, { "a/pet.svg": cat.address });
  // Nothing in what it is told can end the helper's script.
  const { srcdoc } = closedFrame("", {
    mode: "running",
    id: "frame-id",
    code: "frame-code",
    site: { page: "a/index.html", pictures: { "a.svg": "</script>$&ID" } },
  });
  assert.match(srcdoc, /\\u003c\/script>\$&amp;ID/);
});
