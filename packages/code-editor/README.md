# @splatlabsgames/code-editor

A small code editor for kids, for your own web page. A child makes HTML, CSS
and JavaScript files, and sees the page they make in a pretend browser beside
the code.

- **Real files and folders.** New files, folders, names, tabs, and a set of
  pictures to choose from. Links between pages work, and so do Back, Forward
  and forms.
- **Real HTML, CSS and JavaScript.** The page shows as it is typed. Its scripts
  start when the child presses **Run**, and what they say or get wrong is
  listed with the file and the line.
- **Lessons.** Some files to start with, what to do, and goals that are checked
  off as the page reaches them.
- **Print.** The page, and nothing round it.

What a child types runs in a closed frame. It can't reach your page or the
network. It was made for kids at [Splat Labs](https://splatlabs.games).

> **Early days.** While the version starts with `0.`, any release may change
> the API.

## Install

```sh
npm install @splatlabsgames/code-editor @splatlabsgames/ui
```

It needs React 19 or newer. [`ui`](https://www.npmjs.com/package/@splatlabsgames/ui)
is the title bar, the buttons and the colors. Load both stylesheets once,
wherever your app loads its CSS:

```ts
import "@splatlabsgames/ui/styles.css";
import "@splatlabsgames/code-editor/styles.css";
```

## Quick start

Each `tsx` block in this README is a whole file. The tests run them all.

```tsx
import { CodeEditor, LESSON_EXAMPLES } from "@splatlabsgames/code-editor";

export default function FirstLesson() {
  return (
    <CodeEditor
      keepAs="my-files"
      lesson={LESSON_EXAMPLES[0]!}
      onPass={() => console.log("Every goal is reached.")}
    />
  );
}
```

The editor is as wide as the room you give it. With 900 pixels or more it has
three columns, with a bar to drag between the code and the page. The files can
be put away, which leaves a toolbar. On a phone it shows the files, the code or
the page, one at a time.

What to do in a lesson is a document, `todo.md`, in the first tab over the code.
It isn't one of the files, and it can't be closed. Free play has none.

| Prop       | What it is                                                                                      |
| ---------- | ----------------------------------------------------------------------------------------------- |
| `keepAs`   | Keeps the files in this browser, under this name. Another page with the same name has them too. |
| `files`    | The files. With `keepAs`, the ones to start with. Without it, yours to keep, with `onChange`.   |
| `onChange` | Called with all the files after each change.                                                    |
| `lesson`   | What to do, and the goals. Without one, it is free play.                                        |
| `about`    | What to do, in Markdown, in place of the lesson's own words, or with no lesson.                 |
| `open`     | With no lesson, the path of the file to open first.                                             |
| `sizes`    | **Phone** and **Wide** buttons on the pretend browser. A lesson can ask for them too.           |
| `canPrint` | `false` leaves **Print** out, for a place where nothing can print.                              |
| `onRun`    | Called at **Run**, just before the scripts start: the time to save.                             |
| `note`     | Your own words and buttons, over the code: that the files can't be saved, say. Null for none.   |
| `pictures` | The pictures a child can choose from. Without this, the package's own `PICTURES`.               |
| `title`    | The name in the title bar.                                                                      |
| `onUse`    | Called once, the first time the editor is used.                                                 |
| `onPass`   | Called when every goal is reached. If a lesson opens with them all reached, it is called then.  |
| `frame`    | For the box round it: your logo, your own buttons, or a class name.                             |

To see it, get [the code](https://github.com/splatlabsgames/code-editor), run
`pnpm install`, then `pnpm example`.

## A lesson of your own

A lesson is plain data. It has a folder of its own, so that many lessons can
share one set of files. When it opens and its folder is empty, its files are put
there. **Put this lesson's files back** does that again, and leaves the child's
other files alone.

```tsx
import { CodeEditor, type Lesson } from "@splatlabsgames/code-editor";

const lesson: Lesson = {
  id: "night-sky",
  name: "Night sky",
  about: "Make the page navy. Then add a heading that says Good night.",
  folder: "css/night-sky/",
  open: "index.html",
  closesTags: true,
  files: [
    {
      path: "index.html",
      words: '<link rel="stylesheet" href="style.css">\n<p>It is late.</p>\n',
    },
    { path: "style.css", words: "body {\n  color: white;\n}\n" },
  ],
  goals: [
    { goal: "style", on: "body", style: "background-color", value: "navy" },
    { goal: "tag", tag: "h1", text: "Good night" },
  ],
};

export default function NightSky() {
  return <CodeEditor keepAs="my-files" lesson={lesson} />;
}
```

Its `todo.md` shows the lesson's name, then `about`, then the goals. When a line
or two isn't enough, give it a `todo` as well, in Markdown, and that takes the
place of `about` there: steps in a list with numbers, a table, a block of code.
A tag in it is only words, and so is a link.

| Goal       | Reached when                                                                                        |
| ---------- | --------------------------------------------------------------------------------------------------- |
| `file`     | There is a file at `path`.                                                                          |
| `tag`      | The page has this `tag`. More can be asked of it, below.                                            |
| `link`     | A link goes `to` a file that is there. It can have to be `inside` a tag.                            |
| `picture`  | A picture shows, and its `alt` says something. `count` asks for more than one.                      |
| `closed`   | Every tag is closed, in the right order. A browser forgives this, and hides it.                     |
| `doctype`  | The page starts with `<!doctype html>`.                                                             |
| `style`    | The first thing that fits `on` has this `style`. With no `value`, any from a rule.                  |
| `press`    | After the child presses `press`, what fits `on` says `text`, and didn't before. Or more, below.     |
| `made`     | A script made it so: there are `count` of `on`, or it says `text`, or has `class`.                  |
| `alone`    | What fits `on` changes with nothing pressed, as a timer changes it.                                 |
| `said`     | A script said this with `console.log`: `text`, a `shape`, or so many `lines`.                       |
| `clean`    | The page's scripts ran, and told of no mistake.                                                     |
| `script`   | A script `has` a part in it: a `loop`, a `function`, a `list`. It is read, not run.                 |
| `sent`     | The child sent a form with something in the box called `name`.                                      |
| `row`      | The things that fit `on` are side by side. `gap`: with room between. `same`: as wide as each other. |
| `contrast` | The words of what fits `on` can be read on what is behind them.                                     |
| `fits`     | Nothing hangs out of the side of the page.                                                          |
| `rule`     | A stylesheet has a rule for `on`, and a line of it works.                                           |
| `works`    | Every line of the page's stylesheets works, and there is one at least.                              |

A `tag` can have to say some `text`, or anything at all (`text: true`). It can
have to be `inside` one tag and `outside` another, and to have settings:
`with: { lang: "en", id: true }`, where `true` is any value. `count` asks for
that many. A `sent` form can have to open the page `to`, with a `method`.

`style` and `press` are asked of the page as the browser drew it, so `#ff6347`
is as good as `tomato`. They are checked while their page shows. `GOAL_STYLES`
lists the styles. Capitals and extra spaces in `text` don't count. A goal is
about the file the lesson opens on (or `index.html`, if that is a stylesheet
or a script), unless it names another `page`. Each goal
has words of its own, or yours in `says`. `needsBrowser` says whether a goal is
one that a test can't check from the files alone.

A `style` can be asked of every match (`all: true`, and `count` for how many
there have to be), and a size can have to be so many pixels or more (`least`).
`row`, `contrast` and `fits` are asked of the drawn page too. `contrast` is the
usual rule for web pages: `READABLE`, 4.5 to 1, with `contrastOf` to work it
out. It is for plain colors, and says no to words on a picture.

`rule` and `works` are read from the stylesheets that the page links to, and
the browser is asked which lines it understands. So they can ask what the drawn
page can't show: `{ goal: "rule", on: ":hover" }` is any rule for a hover,
`on: "a:hover"` is that one, and `inside` is one of `RULE_PLACES`: `print`,
`screen` (a rule for one width of screen) or `less-motion`. A `style` there
counts its parts too: `padding` is reached by `padding-left`.

A lesson with `sizes: true` has **Phone** and **Wide** buttons. The page is
drawn as wide as one or the other (`PAGE_SIZES`), and made smaller to fit. A
drawn goal with `size: "phone"` is looked at only while **Phone** is pressed.
It keeps its mark under **Wide** until the lesson's files change: then it has
to be looked at again.

### Goals for scripts

These are about what happens in a run, so a mark on one is good for the script
it was seen with. Change the script, and it has to be run again (`runGoals`
lists them).

A `press` can ask for one of five things. Words: `text`, or a `shape` (a
regular expression, for words that aren't the same each time). A count:
`counts: 3` is reached when a number in `on` goes up by one at each of three
presses. A class: `class: "lit"`, and with `toggles: true` the next press takes
it off again. A move: `moves: true`. And words can depend on what the child
typed in a box first: `typed: { box: "#guess", is: "3" }`, or `not: "cluck"`
(anything else), or `empty: true`. The child does the typing and the pressing,
so a lesson with three of these makes them try all three.

`made` is for what a script puts in the page. `on` is a tag, an id or a class
(`li`, `#answer`, `.egg`, `p.egg`). The page's file is read too, and it must
not say the same: ten eggs typed in the HTML are not ten eggs made by a loop.

`alone` is reached when the words of `on` have changed twice with no press and
no key just before (`times` for another number). `down: true` asks for a number
that goes down, and `text` for words it comes to say.

`said` looks at the lines of `console.log` in the run: one that is `text` (the
whole line), one of a `shape`, or `lines: 3` for three or more. `goalsSaid`
works them out, as `goalsSeen` does for the drawn page.

`script` reads a file (`file`, or `script.js`) with `scriptHas`. `has` is one
of `loop`, `function`, `list`, `if`, `else`, `let`, `const`, `sum` (two things
added with `+`) or `call`. A `function`, `let`, `const` or `call` can have a
`name`.

`lessonProblems` says what is wrong with a lesson, in sentences.
`LESSON_EXAMPLES` has three to start from.

## Mistakes in a stylesheet

A browser says nothing about a mistake in CSS. It skips the line, or the whole
rule. So the editor says it, under the page, two seconds after the typing
stops: "style.css, line 4. The browser doesn't know a style called "colour". In
CSS it is spelled "color"." A missing `;`, `:`, `{` or `}` is found too, and
the rule that swallowed the one after it. There is nothing to turn on.

In the engine, `readCss` reads a stylesheet, `cssAsks` lists what to ask the
browser (`frameKnows`), and `cssMistakes` gives the mistakes with their lines.

## Keeping the files yourself

Leave out `keepAs`, and give the editor its files. `NO_FILES` is an empty set.
Clean whatever comes from outside with `readFiles`: it leaves out what isn't a
good file, and anything over the limits.

```tsx
import { useState } from "react";
import { CodeEditor, readFiles } from "@splatlabsgames/code-editor";

const saved = '{"files":[{"path":"index.html","words":"<h1>Hello</h1>"}]}';

export default function MyFiles() {
  const [files, setFiles] = useState(() => readFiles(JSON.parse(saved)));
  return <CodeEditor files={files} onChange={setFiles} />;
}
```

Do this for two editors on one page, too: give them the same `files`. With
`keepAs`, each would keep its own copy, and the last one to change would win.

To keep them on a server, save a moment after `onChange`, and again in `onRun`:
a script that never ends can freeze the whole tab. If it didn't
work, say so in `note`.

A set holds up to 200 files (`MOST_FILES`) and 1 MB (`BIGGEST_SET`). One file
holds up to 50 KB (`BIGGEST_FILE`). A name has up to 40 letters
(`LONGEST_NAME`), and folders go five deep (`DEEPEST_FOLDER`). A file of words
ends in one of `WORDS_ENDINGS`, and a picture in one of `PICTURE_ENDINGS`.

## Pictures of your own

A child picks from your set, and can't upload any. An `address` is a whole one,
with `https://`, or a `data:` one.

```tsx
import {
  CodeEditor,
  PICTURES,
  type SitePicture,
} from "@splatlabsgames/code-editor";

const pictures: SitePicture[] = [
  ...PICTURES,
  {
    name: "robot.png",
    address: "https://pictures.example/robot.png",
    words: "A small green robot",
  },
];

export default function WithRobot() {
  return <CodeEditor keepAs="my-files" pictures={pictures} />;
}
```

## Without React

`@splatlabsgames/code-editor/engine` is the rules alone: no React, and nothing
drawn. A test can use it to check a lesson.

```ts
import {
  goalWords,
  LESSON_EXAMPLES,
  lessonGoals,
  lessonProblems,
  NO_FILES,
  startLesson,
} from "@splatlabsgames/code-editor/engine";

const lesson = LESSON_EXAMPLES[0]!;
const start = startLesson(NO_FILES, lesson);
console.log(lessonProblems(lesson)); // []
console.log(lesson.goals!.map(goalWords));
if (start.ok) console.log(lessonGoals(lesson, start.set)); // [false, false, false]
```

## What a script says, and gets wrong

Under the page, in the pretend browser, is a console like a browser's own: a
**Console** tab, a count of the errors and warnings, and a button that clears
it. It lists what the page's scripts said with `console.log`, and their
mistakes, each with its file and line. Drag the bar between the page and the
console to give one of them more room.

- **A mistake is in a child's words first:** "script.js, line 2: There is
  nothing called scor. Is it spelled right?" The browser's own words come after
  it, smaller. `plainMistake` has the words, for what Chrome, Safari and Firefox
  say of the mistakes a beginner makes. Firefox's are from its documentation,
  and haven't been tried in it.
- **A loop that never ends is stopped.** Before a script runs, `guardLoops`
  puts a call at the start of each loop, without moving a line. A loop that goes
  on for a second with no rest is stopped, and the list says which line it is
  on. One that puts 5,000 things on the page is stopped sooner,
  before the page is too full to draw. So is every loop after it, until the next **Run**. A loop that is only
  long, such as three million turns of a sum, is left alone. A loop in an
  `onclick`, or in a link that starts with `javascript:`, is guarded in the same
  way, also in one that a script puts in the page while it runs. A page that you
  show with `closedFrame` yourself says `loops` for those: post it `frameLoops`.
- **`alert` shows a box of the editor's own,** under the page, and the script
  goes on. `prompt` and `confirm` give `null` and `false`, and the list says to
  use a typing box on the page.

## The closed frame

A child's page is in a frame with `sandbox`, inside another one, with a rule
that lets nothing load but its own files and your pictures.

- **It can't read your page,** its cookies or what it keeps, and it can't take
  the tab to another address. A link to a real site goes nowhere.
- **Nothing in it goes on the network,** with one gap: in Chrome and Safari,
  `<link rel="preconnect">` can open a connection to another site. Nothing can be
  sent or read on it, but that site sees that somebody knocked.
- **A script that never ends** is stopped by the editor, if a loop is what
  doesn't end (above). One that gets past that can be stopped in Chrome. In
  Firefox and Safari it freezes the tab. The files are kept before each run,
  and the script waits for **Run** the next time.
- **A goal is for learning, not for keeping score.** A script in the page could
  say that a goal is reached. Don't give away anything of worth for one.
- **If your site has a Content-Security-Policy,** it holds inside the frame too.
  It has to allow `'unsafe-inline'` scripts and styles, `data:` scripts, and your
  pictures, on the pages that have the editor.

## Good to know

- **The page's address is made up.** It starts with `https://my-site.example/`
  (`SITE`), which no real site can have. The browser leaves its `https://` out.
- **The keyboard is enough.** The Tab key moves code along. To leave the box,
  press Esc and then Tab.
- **Server rendering works.** The editor is a client component, and carries its
  own `"use client"` line.
- **Three looks.** The editor follows `ui`'s Standard, Calm and High contrast
  looks.
- **Printing in Safari** hasn't been tried yet.

MIT, by Splat Labs Games.
