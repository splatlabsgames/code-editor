import assert from "node:assert/strict";
import { test } from "node:test";

import {
  fileAt,
  frameLook,
  contrastOf,
  goalsRuled,
  goalsSaid,
  goalsSeen,
  goalsSent,
  goalWords,
  LESSON_EXAMPLES,
  lessonDone,
  lessonGoals,
  lessonLooks,
  lessonProblems,
  lookReaches,
  needsBrowser,
  NO_FILES,
  otherSizeGoals,
  pageSheets,
  putFiles,
  putLessonBack,
  readFiles,
  runGoals,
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
      .filter(({ goal }) => needsBrowser(goal));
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

test("a goal can ask for any words, for settings, and for how many", () => {
  const words: Goal = { goal: "tag", tag: "p", text: true };
  assert.equal(reaches(words, "<p><b>Hi</b></p>"), true);
  assert.equal(reaches(words, "<p>&nbsp; </p>"), false);
  const lang: Goal = { goal: "tag", tag: "html", with: { lang: true } };
  assert.equal(reaches(lang, '<html lang="en">'), true);
  assert.equal(reaches(lang, '<html lang="">'), false);
  assert.equal(reaches(lang, "<html>"), false);
  const box: Goal = {
    goal: "tag",
    tag: "input",
    with: { id: "name", name: "name" },
  };
  assert.equal(reaches(box, "<input name=name id='name'>"), true);
  assert.equal(reaches(box, '<input id="name">'), false);
  assert.equal(reaches(box, '<input id="name"><input name="name">'), false);
  const steps: Goal = {
    goal: "tag",
    tag: "li",
    text: true,
    inside: "ol",
    count: 2,
  };
  assert.equal(reaches(steps, "<ol><li>One<li>Two</ol>"), true);
  assert.equal(reaches(steps, "<ol><li>One</li><li></li></ol>"), false);
  assert.equal(reaches(steps, "<ol><li>One</ol><ul><li>Two</ul>"), false);
  const out: Goal = { goal: "tag", tag: "p", outside: "h1" };
  assert.equal(reaches(out, "<h1>My lab</h1><p>Eggs</p>"), true);
  assert.equal(reaches(out, "<h1>My lab<p>Eggs</p>"), false);
});

test("a goal can ask that every tag is closed, in the right order", () => {
  const closed = (html: string) => reaches({ goal: "closed" }, html);
  assert.equal(closed("<!doctype html><P>a<br>b <img src=x></p>"), true);
  assert.equal(closed("<p>Tom <b>and <i>Jerry</i></b></p><!-- <p> -->"), true);
  assert.equal(closed("<script>if (a <b) c();</script>"), true);
  // A browser makes the same page of each of these as of a good one.
  assert.equal(closed("<p>One<p>Two"), false);
  assert.equal(closed("<ul><li>One</ul>"), false);
  assert.equal(closed("<h1>One</h2>"), false);
  assert.equal(closed("<b><i>One</b></i>"), false);
  assert.equal(closed("<p>One</p></p>"), false);
  assert.equal(closed("<title>One<h1>Two</h1>"), false);
  assert.equal(closed("Hello"), false, "no tags");
  // A bracket or a quote is missing.
  assert.equal(closed("<div><p>One</p</div>"), false);
  assert.equal(closed('<p><a href="cat.html>Cat</a></p>'), false);
});

test("a goal can ask for the line a page starts with", () => {
  const starts = (html: string) => reaches({ goal: "doctype" }, html);
  assert.equal(starts("\n<!DOCTYPE  html>\n<html>"), true);
  assert.equal(starts("<html><!doctype html>"), false);
  assert.equal(starts("<!doctype>"), false);
  assert.equal(starts("<doctype html>"), false);
});

test("a goal can ask that a form was sent", () => {
  const lesson = (goal: Partial<Goal>): Lesson => ({
    ...LESSON_EXAMPLES[0]!,
    folder: "here/",
    goals: [
      { goal: "file", path: "index.html" },
      { goal: "sent", name: "pet", ...goal } as Goal,
    ],
  });
  const set = readFiles({
    files: [
      { path: "here/index.html", words: "" },
      { path: "here/thanks.html", words: "" },
    ],
  });
  const send = (goal: Partial<Goal>, form = {}, path = "here/index.html") => {
    const sent = [
      { name: "toy", value: "" },
      { name: "pet", value: "Cat" },
    ];
    const all = { action: "thanks.html", method: "get", sent, ...form };
    const made = lesson(goal);
    const reached = goalsSent(made, set, path, all as never, new Set());
    return lessonGoals(made, set, reached)[1];
  };
  assert.equal(send({}), true);
  assert.equal(send({}, { action: "" }), true, "to the page it is on");
  assert.equal(send({ name: "toy" }), false, "empty");
  assert.equal(send({ name: "Pet" }), false);
  assert.equal(send({ to: "thanks.html" }), true);
  assert.equal(send({ to: "thanks.html" }, { action: "" }), false);
  assert.equal(send({}, { action: "nothing.html" }), false, "not there");
  assert.equal(send({}, { action: "https://real.example/" }), false);
  assert.equal(send({ method: "post" }), false);
  assert.equal(send({ method: "post" }, { method: "post" }), true);
  assert.equal(send({}, {}, "here/thanks.html"), false, "another page's form");
  assert.equal(send({ page: "thanks.html" }, {}, "here/thanks.html"), true);
  // It is sent once. The page made again doesn't undo it.
  const once = goalsSeen(lesson({}), "here/index.html", [], new Set([1]));
  assert.deepEqual([...once], [1]);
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
  const menu: Goal = { ...cat, inside: "nav" };
  assert.equal(reaches(menu, '<nav><a href="cat.html">Cat</a></nav><p>'), true);
  assert.equal(reaches(menu, '<nav></nav><a href="cat.html">Cat</a>'), false);
});

test("a goal can ask for a picture with words", () => {
  const goal: Goal = { goal: "picture" };
  const picture = (rest: string) => reaches(goal, `<img ${rest}>`);
  assert.equal(picture('src="../pictures/cat.png" alt="My cat"'), true);
  assert.equal(picture('src="../pictures/cat.png" alt=" "'), false);
  assert.equal(picture('src="../pictures/cat.png"'), false);
  assert.equal(picture('src="cat.png" alt="My cat"'), false);
  assert.equal(picture('src="cat.html" alt="My cat"'), false);
  const one = '<img src="../pictures/cat.png" alt="My cat">';
  assert.equal(reaches({ goal: "picture", count: 2 }, one + one), true);
  assert.equal(reaches({ goal: "picture", count: 2 }, one + "<img>"), false);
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
    { goal: "tag", tag: "p", text: true, outside: "h1" },
    { goal: "tag", tag: "img", with: { width: true, alt: "Sun" } },
    { goal: "tag", tag: "li", inside: "ol", count: 3 },
    { goal: "link", to: "cat.html", inside: "nav" },
    { goal: "picture", count: 3 },
    { goal: "closed" },
    { goal: "doctype" },
    { goal: "sent", name: "pet" },
    { goal: "sent", name: "pet", method: "post", to: "thanks.html" },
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
    "The page has <p> that is not inside <h1>, with words",
    'The page has <img> with width and alt="Sun"',
    "The page has 3 of <li> inside <ol>",
    "A link inside <nav> goes to cat.html",
    "3 pictures show, and the alt of each says what is in it",
    "Every tag is closed, in the right order",
    "The page starts with <!doctype html>",
    'Send the form. The server gets "pet"',
    'Send the form with post. The server gets "pet", and it opens thanks.html',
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

test("a style can be asked of every one, and a size can have a least", () => {
  const all: Goal = {
    goal: "style",
    on: ".card",
    style: "display",
    all: true,
    count: 3,
  };
  const three = (is: string) => [is, "block\nblock\nblock", "\n\n"];
  assert.equal(lookReaches(all, three("flex\nflex\nflex")), true);
  assert.equal(lookReaches(all, three("flex\nblock\nflex")), false);
  assert.equal(lookReaches(all, ["flex\nflex", "block\nblock", "\n"]), false);
  const big: Goal = { goal: "style", on: "p", style: "font-size", least: 18 };
  assert.equal(lookReaches(big, ["18px", "16px", ""]), true);
  assert.equal(lookReaches(big, ["17.5px", "16px", ""]), false);
  assert.equal(goalWords(big), "The letter size of p is 18px or more");
  assert.deepEqual(
    lessonLooks(
      { ...LESSON_EXAMPLES[0]!, goals: [all] },
      "html/two-pages/index.html",
    )[0]!.look,
    { on: ".card", style: "display", value: "", all: true },
  );
});

test("things are side by side, or not", () => {
  const row = (rest: object = {}): Goal => ({ goal: "row", on: "a", ...rest });
  const side = "0 10 100 40\n110 10 210 40\n220 12 320 42";
  assert.equal(lookReaches(row(), [side]), true);
  assert.equal(
    lookReaches(row({ count: 3, gap: true, same: true }), [side]),
    true,
  );
  assert.equal(lookReaches(row({ count: 4 }), [side]), false);
  // One under another.
  assert.equal(lookReaches(row(), ["0 0 100 30\n0 30 100 60"]), false);
  // Touching is side by side, but it is no gap. One over another is neither.
  const touching = "0 0 100 30\n100 0 200 30";
  assert.equal(lookReaches(row(), [touching]), true);
  assert.equal(lookReaches(row({ gap: true }), [touching]), false);
  assert.equal(lookReaches(row(), ["0 0 100 30\n50 0 150 30"]), false);
  assert.equal(
    lookReaches(row({ same: true }), ["0 0 100 30\n110 0 300 30"]),
    false,
  );
  // One that isn't shown, or one alone.
  assert.equal(lookReaches(row(), ["0 0 100 30\n0 0 0 0"]), false);
  assert.equal(lookReaches(row(), ["0 0 100 30"]), false);
  assert.equal(lookReaches(row(), [""]), false);
  assert.equal(
    goalWords(row({ count: 3, gap: true })),
    "3 of a are side by side, with a gap between them",
  );
});

test("words can be read on what is behind them, or not", () => {
  const [white, black] = ["rgb(255, 255, 255)", "rgb(0, 0, 0)"];
  assert.equal(Math.round(contrastOf(black, white)!), 21);
  assert.equal(contrastOf(white, white), 1);
  // Gray #767676 on white is the palest that passes.
  assert.ok(contrastOf("rgb(118, 118, 118)", white)! >= 4.5);
  assert.ok(contrastOf("rgb(120, 120, 120)", white)! < 4.5);
  // Half-clear black on white is gray.
  assert.ok(contrastOf("rgba(0, 0, 0, 0.5)", white)! < 4.5);
  assert.equal(contrastOf(black, "picture"), null);
  const goal: Goal = { goal: "contrast", on: "p" };
  assert.equal(lookReaches(goal, ["rgb(0, 0, 128)", white]), true);
  assert.equal(lookReaches(goal, ["rgb(255, 255, 0)", white]), false);
  assert.equal(lookReaches(goal, [black, "picture"]), false);
  assert.equal(lookReaches(goal, []), false);
});

test("a goal for one size is looked at only at that size, and keeps its mark", () => {
  const lesson: Lesson = {
    ...LESSON_EXAMPLES[0]!,
    folder: "here/",
    sizes: true,
    goals: [
      { goal: "fits", size: "phone" },
      { goal: "row", on: ".card", count: 3, size: "wide" },
      { goal: "style", on: "h1", style: "color" },
    ],
  };
  assert.deepEqual(lessonProblems(lesson), []);
  assert.match(
    lessonProblems({ ...lesson, sizes: false }).join(" "),
    /needs `sizes`/,
  );
  const page = "here/index.html";
  assert.deepEqual(
    lessonLooks(lesson, page, "phone").map((one) => one.look),
    [{ fits: true }, { on: "h1", style: "color", value: "" }],
  );
  assert.deepEqual(
    lessonLooks(lesson, page).map((one) => one.goal),
    [2],
  );
  const color = ["red", "black", ""];
  const phone = goalsSeen(
    lesson,
    page,
    [["375", "375"], color],
    new Set(),
    "phone",
  );
  assert.deepEqual([...phone], [0, 2]);
  // Wide: the row is seen, and the phone's goal is left as it was.
  const row = ["0 0 90 9\n100 0 190 9\n200 0 290 9"];
  const wide = goalsSeen(lesson, page, [row, color], phone, "wide");
  assert.deepEqual([...wide].sort(), [0, 1, 2]);
  // Back on the phone, something hangs out.
  const out = goalsSeen(lesson, page, [["375", "520"], color], wide, "phone");
  assert.deepEqual([...out].sort(), [1, 2]);
  assert.equal(
    goalWords(lesson.goals![0]!),
    "Nothing hangs out of the side of the page (press Phone)",
  );
  // What nothing looks at, at each size.
  assert.deepEqual(otherSizeGoals(lesson, "phone"), [1]);
  assert.deepEqual(otherSizeGoals(lesson, "wide"), [0]);
  assert.deepEqual(otherSizeGoals(lesson), [0, 1]);
});

test("a goal can ask for a rule in the page's stylesheets", () => {
  const lesson: Lesson = {
    ...LESSON_EXAMPLES[0]!,
    folder: "here/",
    goals: [
      { goal: "rule", on: ".card", style: "padding" },
      {
        goal: "rule",
        on: "nav",
        style: "display",
        value: "none",
        inside: "print",
      },
      { goal: "works" },
      { goal: "rule", on: "h1", page: "cat.html" },
    ],
  };
  const page = "here/index.html";
  const files = (css: string) =>
    good(
      putFiles(NO_FILES, [
        {
          path: page,
          words:
            '<link rel="stylesheet" href="style.css"><link rel="stylesheet" href="gone.css">',
        },
        { path: "here/style.css", words: css },
        { path: "here/other.css", words: ".card { padding: 1px }" },
      ]),
    );
  const ruled = (
    css: string,
    known: Parameters<typeof goalsRuled>[3] = () => "y",
  ) => {
    const sheets = pageSheets(files(css), page);
    assert.deepEqual(
      sheets.map((one) => one.path),
      ["here/style.css"],
    );
    return [
      ...goalsRuled(
        lesson,
        page,
        sheets.map((one) => one.sheet),
        known,
        new Set([3]),
      ),
    ];
  };
  assert.deepEqual(ruled(".card { padding: 10px }"), [3, 0, 2]);
  assert.deepEqual(
    ruled(".card { padding: 10px }\n@media print { nav { display: none } }"),
    [3, 0, 1, 2],
  );
  assert.deepEqual(ruled("nav { display: none }\n.card { margin: 0 "), [3]);
  // The browser doesn't know the line, or hasn't said yet.
  assert.deepEqual(
    ruled(".card { padding: 10px }", () => "v"),
    [3],
  );
  assert.deepEqual(
    ruled(".card { padding: 10px }", () => undefined),
    [3],
  );
  // They have to stay.
  const sheets = pageSheets(files(""), page).map((one) => one.sheet);
  assert.deepEqual(
    [...goalsRuled(lesson, page, sheets, () => "y", new Set([0, 2]))],
    [],
  );
  assert.equal(lesson.goals!.every(needsBrowser), true);
  assert.deepEqual(lesson.goals!.map(goalWords), [
    "A rule for .card sets padding",
    "For paper, a rule for nav sets display to none",
    "Every line of the stylesheet works",
    "A rule for h1 is there, and works",
  ]);
  assert.deepEqual(lessonGoals(lesson, files(""), new Set([0])), [
    true,
    false,
    false,
    false,
  ]);
});

test("a press can ask for a shape, a count, a class, a move, and what was typed", () => {
  const press = { goal: "press", press: "button", on: "p" } as const;
  const past = (...steps: [string, string][]) => JSON.stringify(steps);
  const reaches = (goal: Goal, ...facts: string[]) => lookReaches(goal, facts);

  const shape: Goal = { ...press, shape: "^Hello, \\w+!$" };
  assert.equal(reaches(shape, "", " Hello,  Sam! ", "yes", "[]"), true);
  assert.equal(reaches(shape, "", "Hello, !", "yes", "[]"), false);

  const counts: Goal = { ...press, counts: 3 };
  const said = (...all: string[]) =>
    past(...all.map((one): [string, string] => ["", one]));
  assert.equal(reaches(counts, "0", "3", "yes", said("1", "2", "3")), true);
  assert.equal(
    reaches(
      counts,
      "Eggs: 4",
      "Eggs: 7",
      "yes",
      said("Eggs: 5", "Eggs: 6", "Eggs: 7"),
    ),
    true,
  );
  assert.equal(
    reaches(counts, "0", "3", "yes", said("3", "3", "3")),
    false,
    "set, not counted",
  );
  assert.equal(
    reaches(counts, "0", "2", "yes", said("1", "2")),
    false,
    "too few presses",
  );
  assert.equal(
    reaches(counts, "0", "4", "yes", said("2", "4", "6")),
    false,
    "by two",
  );
  assert.equal(
    reaches(counts, "0", "3", "", said("1", "2", "3")),
    false,
    "not pressed",
  );

  const lit: Goal = { ...press, class: "lit" };
  const toggles: Goal = { ...lit, toggles: true };
  assert.equal(reaches(lit, "", "yes", "yes", said("yes")), true);
  assert.equal(
    reaches(lit, "yes", "yes", "yes", said("yes")),
    false,
    "it had it before",
  );
  assert.equal(
    reaches(toggles, "", "yes", "yes", said("yes")),
    false,
    "one press",
  );
  assert.equal(reaches(toggles, "", "", "yes", said("yes", "")), true);
  assert.equal(reaches(toggles, "", "", "yes", said("", "")), false);

  const moves: Goal = { ...press, moves: true };
  assert.equal(reaches(moves, "10 10", "40 90", "yes", said("40 90")), true);
  assert.equal(reaches(moves, "10 10", "10 10", "yes", said("10 10")), false);

  const low: Goal = {
    ...press,
    text: "Too low",
    typed: { box: "#guess", is: "3" },
  };
  const other: Goal = {
    ...press,
    text: "Wrong",
    typed: { box: "#guess", not: "cluck" },
  };
  const none: Goal = {
    ...press,
    text: "Type a word",
    typed: { box: "#guess", empty: true },
  };
  const tries = past(
    ["3", "Too low"],
    ["cluck", "Come in"],
    ["moo", "Wrong word"],
    [" ", "Type a word"],
  );
  for (const goal of [low, other, none])
    assert.equal(reaches(goal, "", "", "yes", tries), true);
  assert.equal(
    reaches(low, "", "Too low", "yes", past(["9", "Too low"])),
    false,
    "another guess",
  );
  assert.equal(
    reaches(other, "", "", "yes", past(["cluck", "Wrong"], ["", "Wrong"])),
    false,
  );
  assert.equal(reaches(low, "", "", "yes", "not a list"), false);

  assert.deepEqual(
    [shape, counts, toggles, moves, low].map(
      (goal) =>
        lessonLooks(
          { ...LESSON_EXAMPLES[0]!, folder: "here/", goals: [goal] },
          "here/index.html",
        )[0]?.look,
    ),
    [
      { on: "p", press: "button" },
      { on: "p", press: "button" },
      { on: "p", press: "button", klass: "lit" },
      { on: "p", press: "button", place: true },
      { on: "p", press: "button", typed: "#guess" },
    ],
  );
});

test("a goal can ask what a timer did, and what a script made", () => {
  const list = (...all: string[]) => [JSON.stringify(all)];
  const alone: Goal = { goal: "alone", on: "#clock" };
  assert.equal(lookReaches(alone, list("9", "8")), true);
  assert.equal(lookReaches(alone, list("9")), false);
  const down: Goal = { goal: "alone", on: "#clock", down: true, times: 3 };
  assert.equal(lookReaches(down, list("10", "9", "8", "7")), true);
  assert.equal(lookReaches(down, list("7", "8", "9", "10")), false);
  assert.equal(lookReaches(down, list("10", "9", "8")), false);
  const over: Goal = { goal: "alone", on: "p", text: "Game over" };
  assert.equal(lookReaches(over, list("Go!", "game over. You got 4")), true);
  assert.equal(lookReaches(over, list("Go!")), false);

  const lesson: Lesson = {
    ...LESSON_EXAMPLES[0]!,
    folder: "here/",
    open: "script.js",
    files: [
      {
        path: "index.html",
        words: '<h1>Hello</h1><p class="egg"></p><ul></ul>',
      },
      { path: "script.js", words: "" },
    ],
    goals: [
      { goal: "made", on: ".egg", count: 10 },
      { goal: "made", on: "h1", text: "Welcome" },
      { goal: "made", on: "p.egg", class: "gold" },
      { goal: "made", on: "li" },
      { goal: "alone", on: "h1" },
    ],
  };
  assert.deepEqual(lessonProblems(lesson), []);
  const page = "here/index.html";
  const start = good(startLesson(NO_FILES, lesson));
  const run = [
    ["10", "", ""],
    ["1", "Welcome to the farm", ""],
    ["10", "", "yes"],
    ["3", "Milk", ""],
    list("a", "b"),
  ];
  const seen = goalsSeen(lesson, page, run, new Set());
  assert.deepEqual([...seen], [0, 1, 2, 3, 4]);
  assert.deepEqual(lessonGoals(lesson, start, seen), [
    true,
    true,
    true,
    true,
    true,
  ]);
  // The page as its file has it, with no script run: nothing is made.
  const still = [
    ["1", "", ""],
    ["1", "Hello", ""],
    ["1", "", ""],
    ["0", "", ""],
    list(),
  ];
  assert.deepEqual(
    [...goalsSeen(lesson, page, still, seen)],
    [4],
    "what a timer did stays",
  );
  // Typed into the page's file, it is not what a script made.
  const faked = good(
    putFiles(start, [
      {
        path: page,
        words: `<h1>Welcome</h1>${'<p class="egg gold"></p>'.repeat(10)}<ul><li>Milk</ul>`,
      },
    ]),
  );
  assert.deepEqual(lessonGoals(lesson, faked, seen), [
    false,
    false,
    false,
    false,
    true,
  ]);
  assert.deepEqual(runGoals(lesson), [0, 1, 2, 3, 4]);
  assert.match(
    lessonProblems({
      ...lesson,
      goals: [{ goal: "made", on: "ul > li" }],
    }).join(),
    /a tag, an id or a class/,
  );
  assert.match(
    lessonProblems({
      ...lesson,
      goals: [{ goal: "press", press: "b", on: "p" }],
    }).join(),
    /asks for one thing/,
  );
  assert.match(
    lessonProblems({
      ...lesson,
      goals: [{ goal: "press", press: "b", on: "p", shape: "(" }],
    }).join(),
    /not a shape/,
  );
});

test("a goal can ask what a script said, and what it is made of", () => {
  const lesson: Lesson = {
    ...LESSON_EXAMPLES[0]!,
    folder: "here/",
    open: "script.js",
    files: [
      { path: "index.html", words: "" },
      { path: "script.js", words: "" },
    ],
    goals: [
      { goal: "said", text: "12" },
      { goal: "said", shape: "^My name is \\w+ and I am \\d+$" },
      { goal: "said", lines: 3 },
      { goal: "clean" },
      { goal: "script", has: "sum" },
      { goal: "script", has: "function", name: "cluck", file: "other.js" },
    ],
  };
  const page = "here/index.html";
  const line = (words: string, how: "log" | "mistake" = "log") => ({
    how,
    words,
    file: null,
    line: null,
  });
  const said = (ran: boolean, ...lines: ReturnType<typeof line>[]) => [
    ...goalsSaid(lesson, page, lines, ran, new Set([0, 1, 2, 3])),
  ];
  assert.deepEqual(
    said(true, line(" 12 "), line("My name is Sam and I am 9"), line("x")),
    [0, 1, 2, 3],
  );
  assert.deepEqual(
    said(true, line("120"), line("my name is Sam and I am nine")),
    [3],
    "the whole line",
  );
  assert.deepEqual(
    said(true, line("12"), line("scor is not defined", "mistake")),
    [0],
  );
  assert.deepEqual(said(false), [], "no run");
  assert.deepEqual(
    [...goalsSaid(lesson, "here/cat.html", [], false, new Set([0]))],
    [0],
    "another page",
  );

  const start = good(startLesson(NO_FILES, lesson));
  const all = new Set([0, 1, 2, 3]);
  assert.deepEqual(lessonGoals(lesson, start, all), [
    true,
    true,
    true,
    true,
    false,
    false,
  ]);
  const typed = good(
    putFiles(start, [
      { path: "here/script.js", words: "console.log(a + b);" },
      { path: "here/other.js", words: "function cluck() {}" },
    ]),
  );
  assert.deepEqual(lessonGoals(lesson, typed, all), [
    true,
    true,
    true,
    true,
    true,
    true,
  ]);
  assert.ok(lesson.goals!.slice(0, 4).every(needsBrowser));
  assert.ok(!lesson.goals!.slice(4).some(needsBrowser));
  assert.deepEqual(runGoals(lesson), [0, 1, 2, 3]);
  assert.deepEqual(lesson.goals!.map(goalWords), [
    'The script says "12"',
    "The script says the right words",
    "The script says 3 lines",
    "The script runs, and has no mistakes",
    "The script adds with +",
    "The script has a function called cluck",
  ]);
});

test("the goals for scripts have words for a child", () => {
  const press = { goal: "press", press: "button", on: "#answer" } as const;
  const words = ([] as Goal[]).concat(
    { ...press, shape: "x" },
    { ...press, counts: 3 },
    { ...press, class: "lit", toggles: true },
    { ...press, moves: true },
    { ...press, text: "Too low", typed: { box: "#guess", is: "3" } },
    { ...press, text: "Wrong", typed: { box: "#guess", not: "cluck" } },
    { ...press, text: "Type a word", typed: { box: "#guess", empty: true } },
    { goal: "alone", on: "#clock", down: true },
    { goal: "alone", on: "#clock" },
    { goal: "alone", on: "#clock", text: "Game over" },
    { goal: "made", on: "li", count: 4 },
    { goal: "made", on: "h1", text: "Welcome" },
    { goal: "made", on: ".card", class: "gold" },
    { goal: "script", has: "loop" },
    { goal: "script", has: "call", name: "setInterval" },
  );
  assert.deepEqual(words.map(goalWords), [
    "After a press on button, #answer says the right words",
    "Each press on button adds 1 to the number in #answer. Press it 3 times",
    'A press on button gives #answer the class "lit", and the next press takes it off',
    "A press on button moves #answer",
    'With "3" typed in the box, a press on button makes #answer say "Too low"',
    'With anything else typed in the box, a press on button makes #answer say "Wrong"',
    'With nothing typed in the box, a press on button makes #answer say "Type a word"',
    "The number in #clock counts down by itself",
    "#clock changes by itself",
    'With nothing pressed, #clock comes to say "Game over"',
    "The script puts 4 of li on the page",
    'The script makes h1 say "Welcome"',
    'The script gives .card the class "gold"',
    "The script has a loop",
    "The script calls setInterval",
  ]);
});
