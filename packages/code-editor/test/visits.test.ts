import assert from "node:assert/strict";
import { test } from "node:test";

import {
  endRun,
  followLink,
  goBy,
  loadAgain,
  moveVisits,
  NO_FILES,
  NO_VISITS,
  partId,
  putFiles,
  sendForm,
  startRun,
  visitFile,
  visitNow,
  type SentForm,
  type Visits,
} from "../src/engine";

const change = putFiles(
  NO_FILES,
  ["pets/index.html", "pets/cat.html", "index.html"].map((path) => ({
    path,
    words: "",
  })),
);
assert.ok(change.ok);
const SET = change.set;
const START = visitFile(NO_VISITS, "pets/index.html");

const follow = (visits: Visits, asked: string) =>
  followLink(visits, SET, asked);
/** Where it is, as an address. */
function at(visits: Visits) {
  const now = visitNow(visits);
  if (now?.kind !== "file") return now?.address ?? null;
  return now.path + now.query + now.part;
}
const load = (visits: Visits) => visitNow(visits)!.load;

test("a link goes to its page, and Back and Forward go between them", () => {
  let visits = follow(START, "cat.html");
  assert.equal(at(visits), "pets/cat.html");
  visits = follow(visits, "../index.html");
  assert.equal(at(visits), "index.html");
  visits = goBy(visits, -2);
  assert.equal(at(visits), "pets/index.html");
  // Past the end, it stays.
  assert.equal(goBy(visits, -1), visits);
  assert.equal(at(goBy(visits, 2)), "index.html");
  // A new page takes the place of what was forward.
  visits = follow(goBy(visits, 1), "index.html");
  assert.equal(goBy(visits, 1), visits);
  assert.equal(at(goBy(visits, -1)), "pets/cat.html");
});

test("a file that isn't there is a place too, and so is a real site", () => {
  const lost = follow(START, "dog.html");
  assert.equal(at(lost), "pets/dog.html");
  assert.equal(at(goBy(lost, -1)), "pets/index.html");
  const real = follow(START, "https://real.example/a");
  assert.equal(at(real), "https://real.example/a");
  assert.equal(at(goBy(real, -1)), "pets/index.html");
  // There is no page there to follow a link from.
  assert.equal(follow(real, "cat.html"), real);
});

test("a link that is no page says so, until the next one", () => {
  const visits = follow(START, "mailto:sam@mail.example");
  assert.equal(at(visits), "pets/index.html");
  assert.match(visits.note, /doesn't go to a page/);
  assert.equal(follow(visits, "cat.html").note, "");
  assert.equal(visitFile(visits, "pets/index.html").note, "");
});

test("a part of the same page doesn't load it again", () => {
  const dogs = follow(START, "#big%20dogs");
  assert.equal(at(dogs), "pets/index.html#big%20dogs");
  assert.equal(partId("#big%20dogs"), "big dogs");
  assert.equal(partId("#100%"), "100%");
  assert.equal(load(dogs), load(START));
  assert.equal(load(follow(START, "index.html#cats")), load(START));
  assert.equal(at(goBy(dogs, -1)), "pets/index.html");
  // Pressed twice, it moves there again, and Back still goes back.
  const twice = follow(dogs, "#big%20dogs");
  assert.notEqual(visitNow(twice)!.turn, visitNow(dogs)!.turn);
  assert.equal(at(goBy(twice, -1)), "pets/index.html");
  // Another page's part, this page again, and Load again are all loads.
  for (const other of [
    follow(START, "cat.html#paws"),
    follow(START, ""),
    loadAgain(START),
  ])
    assert.notEqual(load(other), load(START));
  assert.equal(loadAgain(dogs).all.length, 2);
});

test("get puts what was sent in the address, and post doesn't", () => {
  const form: SentForm = {
    action: "cat.html?old=1",
    method: "get",
    sent: [
      { name: "name", value: "Sam & Jo" },
      { name: "age", value: "9" },
    ],
  };
  const got = sendForm(START, SET, form);
  assert.equal(at(got), "pets/cat.html?name=Sam+%26+Jo&age=9");
  const posted = sendForm(START, SET, { ...form, method: "post" });
  assert.equal(at(posted), "pets/cat.html?old=1");
  for (const visits of [got, posted]) {
    const now = visitNow(visits);
    assert.ok(now?.kind === "file");
    assert.deepEqual(now.sent?.sent, form.sent);
  }
  // With no action it comes back to its own page, loaded again.
  const same = sendForm(START, SET, { ...form, action: "", sent: [] });
  assert.equal(at(same), "pets/index.html");
  assert.notEqual(load(same), load(START));
  // A real site gets nothing.
  const real = sendForm(START, SET, { ...form, action: "//real.example/" });
  assert.equal(at(real), "https://real.example/");
  assert.doesNotMatch(JSON.stringify(visitNow(real)), /Sam/);
});

test("visits follow a file's new name, and there are not too many", () => {
  const moved = moveVisits(follow(START, "cat.html"), (path) =>
    path.replace("pets/", "cats/"),
  );
  assert.deepEqual(
    [at(moved), at(goBy(moved, -1))],
    ["cats/cat.html", "cats/index.html"],
  );
  let visits = START;
  for (let turn = 0; turn < 200; turn += 1) visits = follow(visits, "cat.html");
  assert.equal(visits.all.length, 50);
  assert.equal(visits.at, 49);
});

test("a run goes on from page to page, and ends when a file is opened", () => {
  const ran = startRun(START, SET);
  assert.equal(ran.run?.set, SET);
  assert.equal(load(ran), load(START));
  // Run again is another run.
  assert.notEqual(startRun(ran, SET).run?.id, ran.run?.id);
  const cat = follow(ran, "cat.html");
  for (const visits of [cat, goBy(cat, -1), loadAgain(cat), follow(ran, "#a")])
    assert.equal(visits.run, ran.run);
  assert.equal(visitFile(ran, "pets/index.html").run, ran.run);
  assert.equal(visitFile(ran, "index.html").run, null);
  const ended = endRun(cat, "Why");
  assert.deepEqual(
    [ended.run, ended.note, at(ended)],
    [null, "Why", "pets/cat.html"],
  );
});
