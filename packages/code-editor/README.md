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
three columns. On a phone it shows the files, the code or the page, one at a
time.

| Prop       | What it is                                                                                      |
| ---------- | ----------------------------------------------------------------------------------------------- |
| `keepAs`   | Keeps the files in this browser, under this name. Another page with the same name has them too. |
| `files`    | The files. With `keepAs`, the ones to start with. Without it, yours to keep, with `onChange`.   |
| `onChange` | Called with all the files after each change.                                                    |
| `lesson`   | What to do, and the goals. Without one, it is free play.                                        |
| `about`    | What to do, in place of the lesson's own words, or with no lesson.                              |
| `open`     | With no lesson, the path of the file to open first.                                             |
| `canPrint` | `false` leaves **Print** out, for a place where nothing can print.                              |
| `onRun`    | Called at **Run**, just before the scripts start: the time to save.                             |
| `bar`      | Your own words and buttons for the bar under the editor: whether the files are saved, say.      |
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

| Goal      | Reached when                                                                       |
| --------- | ---------------------------------------------------------------------------------- |
| `file`    | There is a file at `path`.                                                         |
| `tag`     | The page has this `tag`, with this `text` if you give one, `inside` another tag.   |
| `link`    | A link goes `to` a file that is there.                                             |
| `picture` | A picture shows, and its `alt` says something.                                     |
| `style`   | The first thing that fits `on` has this `style`. With no `value`, any from a rule. |
| `press`   | After the child presses `press`, what fits `on` says `text`, and didn't before.    |

`style` and `press` are asked of the page as the browser drew it, so `#ff6347`
is as good as `tomato`. They are checked while their page shows. `GOAL_STYLES`
lists the styles. Capitals and extra spaces in `text` don't count. A goal is
about the file the lesson opens on, unless it names another `page`. Each goal
has words of its own, or yours in `says`.

`lessonProblems` says what is wrong with a lesson, in sentences.
`LESSON_EXAMPLES` has three to start from.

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
a script that never ends can freeze the whole tab. Say how it went in `bar`.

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

## The closed frame

A child's page is in a frame with `sandbox`, inside another one, with a rule
that lets nothing load but its own files and your pictures.

- **It can't read your page,** its cookies or what it keeps, and it can't take
  the tab to another address. A link to a real site goes nowhere.
- **Nothing in it goes on the network,** with one gap: in Chrome and Safari,
  `<link rel="preconnect">` can open a connection to another site. Nothing can be
  sent or read on it, but that site sees that somebody knocked.
- **A script that never ends** can be stopped in Chrome. In Firefox and Safari it
  freezes the tab. The files are kept before each run, and the script waits for
  **Run** the next time.
- **A goal is for learning, not for keeping score.** A script in the page could
  say that a goal is reached. Don't give away anything of worth for one.
- **If your site has a Content-Security-Policy,** it holds inside the frame too.
  It has to allow `'unsafe-inline'` scripts and styles, `data:` scripts, and your
  pictures, on the pages that have the editor.

## Good to know

- **The page's address is made up.** It starts with `https://my-site.example/`
  (`SITE`), which no real site can have.
- **The keyboard is enough.** The Tab key moves code along. To leave the box,
  press Esc and then Tab.
- **Server rendering works.** The editor is a client component, and carries its
  own `"use client"` line.
- **Three looks.** The editor follows `ui`'s Standard, Calm and High contrast
  looks.
- **Printing in Safari** hasn't been tried yet.

MIT, by Splat Labs Games.
