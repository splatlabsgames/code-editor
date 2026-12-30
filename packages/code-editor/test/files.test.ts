import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addFile,
  addFolder,
  addPicture,
  allFolders,
  BIGGEST_FILE,
  fileAt,
  fileNameProblem,
  filesIn,
  folderNameProblem,
  hasFolder,
  LONGEST_NAME,
  MOST_FILES,
  move,
  NO_FILES,
  readFiles,
  remove,
  rename,
  writeFile,
  type Change,
  type FileSet,
} from "../src/engine";

const good = (change: Change) => {
  assert.ok(change.ok, change.ok ? "" : change.why);
  return change.set;
};
const why = (change: Change) => {
  assert.ok(!change.ok);
  return change.why;
};
const paths = (set: FileSet) => [
  ...set.files.map((file) => file.path),
  ...set.folders,
];

const PETS = readFiles({
  files: [
    { path: "html/chapter-1/index.html", words: "<h1>Pets</h1>" },
    { path: "html/chapter-1/style.css", words: "" },
    { path: "pictures/cat.png", picture: "cat.png" },
  ],
  folders: ["my-site/"],
});

test("a file name that breaks a rule is refused, and a good one is offered", () => {
  const ends = 'A file name here ends in ".html", ".css" or ".js".';
  for (const [typed, says] of [
    ["", "Give the file a name."],
    ["  ", "Give the file a name."],
    ["my page.html", `A file name can't have a space. Try "my-page.html".`],
    ["page.html ", `A file name can't have a space. Try "page.html".`],
    ["Index.html", `A file name has small letters only. Try "index.html".`],
    ["index.HTML", `A file name has small letters only. Try "index.html".`],
    [
      "café!.html",
      `A file name can have small letters, numbers, - and _. Try "cafe.html".`,
    ],
    [
      "a.b.html",
      `A file name can have small letters, numbers, - and _. Try "a-b.html".`,
    ],
    [
      "../up.html",
      `A file name can have small letters, numbers, - and _. Try "up.html".`,
    ],
    ["index", `${ends} Try "index.html".`],
    ["index.", `${ends} Try "index.html".`],
    ["game.exe", `${ends} Try "game.html".`],
    [".html", 'Put a name in front of ".html".'],
    [
      `${"a".repeat(36)}.html`,
      `A file name has up to ${LONGEST_NAME} letters.`,
    ],
  ])
    assert.equal(fileNameProblem(typed!), says, typed);
  for (const typed of [
    "index.html",
    "style-2.css",
    "my_script.js",
    `${"a".repeat(35)}.html`,
  ])
    assert.equal(fileNameProblem(typed), null, typed);
});

test("every name that is offered can be used", () => {
  for (const typed of [
    "My Page.html",
    "ÅÄÖ.css",
    "-- a --.js",
    "x.y.z",
    "?!",
  ]) {
    const offered = /Try "(.*)"\.$/.exec(fileNameProblem(typed)!)?.[1];
    if (offered) assert.equal(fileNameProblem(offered), null, offered);
  }
  assert.equal(
    folderNameProblem("My Site"),
    `A folder name can't have a space. Try "my-site".`,
  );
  assert.equal(folderNameProblem("chapter-1"), null);
  assert.ok(folderNameProblem("a.b"));
  assert.ok(folderNameProblem("a/b"));
});

test("a file goes in a folder, once", () => {
  const set = good(addFile(PETS, "my-site/", "index.html"));
  assert.deepEqual(fileAt(set, "my-site/index.html"), {
    path: "my-site/index.html",
    words: "",
  });
  assert.deepEqual(set.folders, [], "a folder with a file isn't empty");
  assert.equal(
    why(addFile(set, "my-site/", "index.html")),
    '"index.html" is already in this folder.',
  );
  assert.equal(PETS.files.length, 3, "the set it came from is as it was");
});

test("a picture keeps its ending, and must be one", () => {
  const set = good(addPicture(PETS, "my-site/", "dog.jpg", "rex.jpg"));
  assert.deepEqual(fileAt(set, "my-site/rex.jpg"), {
    path: "my-site/rex.jpg",
    picture: "dog.jpg",
  });
  assert.ok(why(addPicture(PETS, "", "dog.jpg", "dog.png")));
  assert.ok(why(addPicture(PETS, "", "dog.html")));
  assert.equal(
    why(rename(PETS, "pictures/cat.png", "cat.html")),
    'A file name here ends in ".png". Try "cat.png".',
  );
  assert.ok(why(rename(PETS, "html/chapter-1/index.html", "index.png")));
});

test("folders are made, and go only so deep", () => {
  let set = NO_FILES;
  let folder = "";
  for (const name of ["a", "b", "c", "d", "e"]) {
    set = good(addFolder(set, folder, name));
    folder += `${name}/`;
  }
  assert.deepEqual(set.folders, ["a/b/c/d/e/"]);
  assert.deepEqual(allFolders(set), [
    "a/",
    "a/b/",
    "a/b/c/",
    "a/b/c/d/",
    "a/b/c/d/e/",
  ]);
  assert.match(why(addFolder(set, folder, "f")), /5 deep/);
  assert.ok(good(addFile(set, folder, "index.html")));
  assert.match(why(addFolder(set, "", "a")), /"a" is already/);
  // A folder can't be moved to where what is in it would be too deep.
  set = good(addFolder(set, "", "z"));
  assert.match(why(move(set, "a/", "z/")), /5 deep/);
});

test("a folder is renamed and moved with everything in it", () => {
  const renamed = good(rename(PETS, "html/chapter-1/", "pets"));
  assert.deepEqual(paths(renamed), [
    "html/pets/index.html",
    "html/pets/style.css",
    "pictures/cat.png",
    "my-site/",
  ]);
  const moved = good(move(PETS, "html/chapter-1/", "my-site/"));
  assert.deepEqual(paths(moved), [
    "my-site/chapter-1/index.html",
    "my-site/chapter-1/style.css",
    "pictures/cat.png",
    "html/",
  ]);
  assert.match(why(move(PETS, "html/", "html/chapter-1/")), /inside itself/);
  assert.match(why(rename(PETS, "html/", "pictures")), /"pictures" is already/);
  assert.match(why(move(PETS, "html/", "nowhere/")), /isn't there/);
  assert.match(why(move(PETS, "nothing.html", "html/")), /isn't there/);
  assert.match(why(rename(PETS, "nothing/", "thing")), /isn't there/);
  assert.equal(good(rename(PETS, "html/", "html")), PETS, "no change");
});

test("one name that starts like another is not the same folder", () => {
  const set = readFiles({
    files: [
      { path: "chapter-1/index.html", words: "" },
      { path: "chapter-10/index.html", words: "" },
    ],
  });
  assert.deepEqual(paths(remove(set, "chapter-1/")), ["chapter-10/index.html"]);
  assert.equal(hasFolder(set, "chapter/"), false);
});

test("a file or a folder is deleted, and the folder it was in stays", () => {
  const noCat = remove(PETS, "pictures/cat.png");
  assert.deepEqual(noCat.folders, ["my-site/", "pictures/"]);
  assert.equal(filesIn(PETS, "html/").length, 2);
  assert.deepEqual(paths(remove(PETS, "html/")), [
    "pictures/cat.png",
    "my-site/",
  ]);
  assert.deepEqual(paths(remove(PETS, "my-site/")), [
    "html/chapter-1/index.html",
    "html/chapter-1/style.css",
    "pictures/cat.png",
  ]);
  assert.equal(remove(PETS, "nothing.html"), PETS);
});

test("what is typed is kept, up to a size", () => {
  const path = "html/chapter-1/index.html";
  const typed = good(writeFile(PETS, path, "one\r\ntwo\0"));
  assert.deepEqual(fileAt(typed, path), { path, words: "one\ntwo" });
  assert.ok(good(writeFile(PETS, path, "x".repeat(BIGGEST_FILE))));
  assert.match(
    why(writeFile(PETS, path, "x".repeat(BIGGEST_FILE + 1))),
    /50 KB/,
  );
  // A letter such as é takes the room of two.
  assert.ok(why(writeFile(PETS, path, "é".repeat(BIGGEST_FILE / 2 + 1))));
  assert.ok(why(writeFile(PETS, "pictures/cat.png", "words")));
  assert.ok(why(writeFile(PETS, "nothing.html", "words")));
});

test("there is room for so many files, and so much in them", () => {
  const many = readFiles({
    files: Array.from({ length: MOST_FILES }, (_, at) => ({
      path: `many/page-${at}.html`,
      words: "",
    })),
  });
  assert.equal(many.files.length, MOST_FILES);
  assert.match(why(addFile(many, "", "more.html")), /all used/);
  assert.match(why(addFolder(many, "", "more")), /all used/);
  assert.ok(good(rename(many, "many/", "lots")));
  let full = NO_FILES;
  const words = "x".repeat(BIGGEST_FILE);
  for (let at = 0; at < 20; at++)
    full = good(addFile(full, "", `page-${at}.html`, words));
  assert.match(why(addFile(full, "", "last.html", words)), /full/);
  assert.ok(good(writeFile(full, "page-1.html", "")));
});

test("anything at all makes a set that keeps every rule", () => {
  for (const nothing of [null, 4, "files", [], {}, { files: 4, folders: {} }])
    assert.deepEqual(readFiles(nothing), NO_FILES);
  const set = readFiles({
    files: [
      null,
      "index.html",
      { path: "index.html", words: "the first" },
      { path: "index.html", words: "the second" },
      { path: "/index.html", words: "" },
      { path: "../up.html", words: "" },
      { path: "a//b.html", words: "" },
      { path: "a/b/c/d/e/f/deep.html", words: "" },
      { path: "My Page.html", words: "" },
      { path: "game.exe", words: "" },
      { path: "folder/", words: "" },
      { path: "cat.png", words: "not a picture" },
      { path: "page.html", picture: "cat.png" },
      { path: "dog.png", picture: "https://pictures.example/dog.png" },
      { path: "sun.png", picture: "sun.png", more: "left out" },
      { path: "big.html", words: "x".repeat(BIGGEST_FILE + 1) },
      { path: "half.html", words: "a\ud800b" },
      { path: "__proto__", words: "" },
    ],
    folders: [4, "", "/", "a", "Big/", "empty/", "empty/", "my-site/pets/"],
  });
  assert.deepEqual(set, {
    files: [
      { path: "half.html", words: "a\ufffdb" },
      { path: "index.html", words: "the first" },
      { path: "sun.png", picture: "sun.png" },
    ],
    folders: ["empty/", "my-site/pets/"],
  });
  assert.deepEqual(readFiles(set), set, "a good set is as it was");
  assert.deepEqual(readFiles(JSON.parse(JSON.stringify(PETS))), PETS);
  const lots = readFiles({
    files: Array.from({ length: 300 }, (_, at) => ({
      path: `p${at}.html`,
      words: "x".repeat(10_000),
    })),
    folders: Array.from({ length: 300 }, (_, at) => `f${at}/`),
  });
  assert.equal(lots.files.length, 104);
  assert.equal(lots.files.length + lots.folders.length, MOST_FILES);
});
