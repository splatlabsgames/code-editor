import assert from "node:assert/strict";
import { test } from "node:test";

import {
  fileAt,
  frameLook,
  goalsSeen,
  goalWords,
  LESSON_EXAMPLES,
  lessonDone,
  lessonGoals,
  lessonLooks,
  lessonProblems,
  lookReaches,
  NO_FILES,
  putFiles,
  putLessonBack,
  readFiles,
  startLesson,
  type Change,
  type Goal,
  type Lesson,
} from "../src/engine";
import { ANSWERS } from "../example/proof/answers";

const good = (change: Change) => {
  assert.ok(change.ok, change.ok ? "" : change.why);
  return change.set;
};

/** Whether a page, and the files with it, reach one goal. */
function reaches(goal: Goal, html: string) {
  const lesson = { ...LESSON_EXAMPLES[0]!, folder: "here/", goals: [goal] };
  const set = readFiles({
    files: [
      { path: "here/index.html", words: html },
      { path: "here/cat.html", words: "" },
      { path: "pictures/cat.png", picture: "cat.png" },
    ],
  });
  return lessonGoals(lesson, set)[0];
}

test("every example is well made, starts unsolved, and its answer solves it", () => {
  for (const lesson of LESSON_EXAMPLES) {
    assert.deepEqual(lessonProblems(lesson), [], lesson.id);
    const start = good(startLesson(NO_FILES, lesson));
    assert.equal(lessonDone(lessonGoals(lesson, start)), false, lesson.id);
    const answered = good(
      putFiles(
        start,
        ANSWERS[lesson.id]!.map((file) => ({
          ...file,
          path: lesson.folder + file.path,
        })),
      ),
    );
    // The goals about a drawn page need a real browser, so they aren't here.
    const drawn = lesson
      .goals!.map((goal, at) => ({ goal, at }))
      .filter(({ goal }) => goal.goal === "style" || goal.goal === "press");
    const reached = new Set(drawn.map(({ at }) => at));
    assert.ok(lessonDone(lessonGoals(lesson, answered, reached)), lesson.id);
  }
  const ids = LESSON_EXAMPLES.map((lesson) => lesson.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("a lesson's files are put in once, and put back when asked", () => {
  const lesson = LESSON_EXAMPLES[0]!;
  const page = `${lesson.folder}index.html`;
  const mine = { path: `${lesson.folder}mine.html`, words: "Mine" };
  const changed = good(
    putFiles(good(startLesson(NO_FILES, lesson)), [
      { path: page, words: "Changed" },
      mine,
    ]),
  );
  assert.equal(good(startLesson(changed, lesson)), changed);
  const back = good(putLessonBack(changed, lesson));
  assert.deepEqual(fileAt(back, page), {
    path: page,
    words: (lesson.files[0] as { words: string }).words,
  });
  assert.deepEqual(fileAt(back, mine.path), mine, "a child's own file stays");
});

test("a goal can ask for a file", () => {
  assert.equal(reaches({ goal: "file", path: "cat.html" }, ""), true);
  assert.equal(reaches({ goal: "file", path: "dog.html" }, ""), false);
});

test("a goal can ask for a tag, its words, and what it is in", () => {
  const h1: Goal = { goal: "tag", tag: "h1", text: "My pets" };
  assert.equal(reaches(h1, "<h1>  my\n <b>Pets</b>!</h1>"), true);
  assert.equal(reaches(h1, "<h2>My pets</h2>"), false);
  assert.equal(reaches(h1, "<!-- <h1>My pets</h1> -->"), false);
  assert.equal(reaches({ goal: "tag", tag: "br" }, "a<br>b"), true);
  const li: Goal = { goal: "tag", tag: "li", inside: "ul" };
  assert.equal(reaches(li, "<ul><b><li>One</b></ul>"), true);
  assert.equal(reaches(li, "<ul></ul><li>One</li>"), false);
});

test("a goal can ask for a link that goes somewhere", () => {
  const cat: Goal = { goal: "link", to: "cat.html" };
  assert.equal(reaches(cat, '<a href="cat.html">Cat</a>'), true);
  assert.equal(reaches(cat, '<a href="../here/cat.html#top">Cat</a>'), true);
  assert.equal(reaches(cat, '<a href="Cat.html">Cat</a>'), false);
  assert.equal(reaches(cat, '<a href="cat.html"></a>'), false, "not seen");
  const picture = '<img src="../pictures/cat.png" alt="Cat">';
  assert.equal(reaches(cat, `<a href="cat.html">${picture}</a>`), true);
  assert.equal(reaches({ goal: "link" }, '<a href="cat.html">Cat</a>'), true);
  assert.equal(reaches({ goal: "link" }, '<a href="index.html">Me</a>'), false);
});

test("a goal can ask for a picture with words", () => {
  const goal: Goal = { goal: "picture" };
  const picture = (rest: string) => reaches(goal, `<img ${rest}>`);
  assert.equal(picture('src="../pictures/cat.png" alt="My cat"'), true);
  assert.equal(picture('src="../pictures/cat.png" alt=" "'), false);
  assert.equal(picture('src="../pictures/cat.png"'), false);
  assert.equal(picture('src="cat.png" alt="My cat"'), false);
  assert.equal(picture('src="cat.html" alt="My cat"'), false);
});

test("a goal about a drawn page is asked of the page it is about", () => {
  const lesson: Lesson = {
    ...LESSON_EXAMPLES[0]!,
    folder: "here/",
    goals: [
      { goal: "file", path: "cat.html" },
      { goal: "style", on: "h1", style: "color", value: "tomato" },
      { goal: "style", on: "p", style: "font-size", page: "cat.html" },
      { goal: "press", press: "button", on: "p", text: "Hello" },
    ],
  };
  const looks = lessonLooks(lesson, "here/index.html");
  assert.deepEqual(looks, [
    { goal: 1, look: { on: "h1", style: "color", value: "tomato" } },
    { goal: 3, look: { on: "p", press: "button" } },
  ]);
  assert.deepEqual(
    lessonLooks(lesson, "here/cat.html").map((one) => one.goal),
    [2],
  );
  assert.deepEqual(lessonLooks(lesson, "index.html"), []);
  assert.deepEqual(frameLook("frame-one", [looks[0]!.look]), {
    splatFrame: "frame-one",
    ask: "look",
    looks: [looks[0]!.look],
  });
  const set = good(
    putFiles(NO_FILES, [{ path: "here/index.html", words: "" }]),
  );
  assert.deepEqual(lessonGoals(lesson, set, new Set([1, 3])), [
    false,
    true,
    false,
    true,
  ]);
});

test("what a look found reaches a goal, or doesn't", () => {
  const style = (rest: object): Goal =>
    ({ goal: "style", on: "h1", style: "color", ...rest }) as Goal;
  const [red, black] = ["rgb(255, 0, 0)", "rgb(0, 0, 0)"];
  assert.equal(lookReaches(style({ value: "red" }), [red, black, red]), true);
  assert.equal(
    lookReaches(style({ value: "red" }), [black, black, red]),
    false,
  );
  assert.equal(lookReaches(style({}), [red, black, black]), true);
  assert.equal(lookReaches(style({}), [black, black, black]), false);
  assert.equal(
    lookReaches(style({ style: "font-family", value: "Georgia" }), [
      '"Georgia", serif',
      "Times",
      "Georgia",
    ]),
    true,
  );
  const press: Goal = { goal: "press", press: "b", on: "p", text: "Hello" };
  assert.equal(lookReaches(press, ["", "hello, Sam", "yes"]), true);
  assert.equal(lookReaches(press, ["", "Hello", ""]), false, "not pressed");
  assert.equal(lookReaches(press, ["Hello", "Hello", "yes"]), false, "before");
  for (const facts of [[], ["yes"]])
    for (const goal of [press, style({})])
      assert.equal(lookReaches(goal, facts), false, "nothing was found");
});

test("each goal has words for a child", () => {
  const words = ([] as Goal[]).concat(
    { goal: "file", path: "cat.html" },
    { goal: "tag", tag: "h1" },
    { goal: "tag", tag: "li", inside: "ul", text: "Milk" },
    { goal: "link", to: "cat.html" },
    { goal: "link" },
    { goal: "picture" },
    { goal: "style", on: "h1", style: "color", value: "tomato" },
    { goal: "style", on: "body", style: "background-color" },
    { goal: "press", press: "button", on: "p", text: "Hello" },
    { goal: "picture", says: "Show your cat" },
  );
  assert.deepEqual(words.map(goalWords), [
    "There is a file called cat.html",
    "The page has <h1>",
    '<li> inside <ul> says "Milk"',
    "A link goes to cat.html",
    "A link goes to another of your files",
    "A picture shows, and its alt says what is in it",
    "The color of h1 is tomato",
    "A rule gives body a background color",
    'After a press on button, p says "Hello"',
    "Show your cat",
  ]);
});

test("a lesson that can't work is caught", () => {
  const lesson = LESSON_EXAMPLES[0]!;
  const problems = (change: Partial<Lesson>) =>
    lessonProblems({ ...lesson, ...change }).join(" ");
  assert.match(problems({ folder: "html" }), /can't be used|ends with/);
  assert.match(problems({ folder: "" }), /has a name/);
  assert.match(problems({ open: "about.html" }), /"about.html"/);
  assert.match(
    problems({ goals: [{ goal: "file", path: "index.html" }] }),
    /before anything/,
  );
  assert.match(
    problems({ files: [{ path: "My Page.html", words: "" }] }),
    /space/,
  );
  assert.match(
    problems({ files: [...lesson.files, ...lesson.files] }),
    /one path/,
  );
  assert.equal(problems({ goals: undefined }), "", "free play");
});

test("a style has to stay, and a press is made once", () => {
  const lesson: Lesson = {
    ...LESSON_EXAMPLES[2]!,
    folder: "here/",
    open: "index.html",
    goals: [
      { goal: "file", path: "index.html" },
      { goal: "style", on: "h1", style: "color", value: "red" },
      { goal: "press", press: "button", on: "p", text: "Hello" },
    ],
  };
  const red = ["red", "black", "red"];
  const page = "here/index.html";
  const both = goalsSeen(lesson, page, [red, ["", "Hello", "yes"]], new Set());
  assert.deepEqual([...both], [1, 2]);
  // The page is made again: the color is another, and nothing is pressed yet.
  const again = goalsSeen(
    lesson,
    page,
    [
      ["blue", "black", "red"],
      ["", "", ""],
    ],
    both,
  );
  assert.deepEqual([...again], [2]);
  // Another page says nothing about these goals, and half an answer is none.
  assert.deepEqual([...goalsSeen(lesson, "here/cat.html", [], both)], [1, 2]);
  assert.deepEqual([...goalsSeen(lesson, page, [red], new Set())], [1]);
  // A page that is gone shows nothing.
  assert.deepEqual(lessonGoals(lesson, NO_FILES, both), [false, false, false]);
});
