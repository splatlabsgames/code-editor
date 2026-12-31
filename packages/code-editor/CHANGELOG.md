# Changelog

All notable changes to `@splatlabsgames/code-editor` are listed here. While the
version starts with `0.`, any release may change the API.

## Unreleased

## 0.3.0 (2026-12-31)

- **The bar under the editor is gone**, and the `bar` setting with it. What a
  page has to tell a child, such as files that can't be saved, goes in `note`,
  which is over the code. How many goals are reached shows in the list of goals.
- The editor fills its frame, with no second border inside it.
- **What to do is a document, `todo.md`**, in a tab beside the open files,
  and not in a drawer over them. The tab can't be closed, and it counts the
  goals: `todo.md · 2 of 3`. With no lesson and no `about` there is no such tab.
  A lesson has a new setting for its words, `todo`, and `about` can have
  Markdown too: headings, lists, tables, quotes and code.
- **The files slide away** to the left, and leave a toolbar: **Files**, **New
  file**, **New folder** and **Add a picture**.
- **A bar between the code and the page** is dragged, or moved with the arrow
  keys, to give one of them more room.
- **The browser can fill the window**, with its console and nothing else: the
  round button after the address. The same button or Esc puts it back.
- The address is one line, however long it is. Its folders are shortened
  first, so the end can be read. `https://` shows only for a real website.
- The buttons for files are under the list of files. In three columns a long
  list scrolls by itself, and the buttons stay in view.

## 0.2.2 (2026-12-31)

- **A loop is stopped wherever it is typed in a page**: in an `onload` of a
  script or a stylesheet, and in a link that starts with `javascript:`. And in
  an `onclick`, or such a link, that a script puts in the page while it runs.
  For that the page says `loops`, and `frameLoops` is the answer to post.

## 0.2.1 (2026-12-31)

- **A loop in an `onclick` is stopped too**, or in any other `on…` setting of a
  tag, and the console says which line of the page it is on. Before, only the
  loops in scripts were.

## 0.2.0 (2026-12-31)

How it looks:

- **A console.** What a page's scripts say is in a pretend developer console,
  under the page in the pretend browser: a **Console** tab, a count of the
  errors and the warnings, and a button that clears the list. Every page has
  it. The bar between the page and the console is dragged, or moved with the
  arrow keys, to give one of them more room.
- What to do in a lesson is in a drawer over the files, and can be shut. In
  three columns, the files' drawer is as tall as the code and the page.
- The line under the code box about the Tab key is for screen readers only.

For scripts:

- **A loop that never ends is stopped**, after a second, in every browser, and
  the list under the page says which line it is on (`guardLoops`). Before, it
  froze the tab in Firefox and Safari. A loop that fills the page is stopped
  after 5,000 things, since a fuller page takes many seconds to draw.
- **A script's mistake is told in plain words**, with the browser's own after
  them (`plainMistake`).
- **`alert` shows a box of the editor's own.** `prompt` and `confirm` say to
  use a typing box on the page. Before, all three did nothing.
- New goals: `said` (a script said this with `console.log`), `clean` (it ran
  with no mistakes), `made` (a script put this in the page, and the file
  didn't), `alone` (the page changes with nothing pressed) and `script` (the
  script has a loop, a function, a list: `scriptHas`).
- `press` can ask for words of a `shape`, a number that `counts` up, a `class`
  that is put on (and `toggles` off), a thing that `moves`, and words for what
  was `typed` in a box.
- A mark on a goal about a run is taken off when the script is changed
  (`runGoals`). Before, a `press` kept its mark whatever was typed after.
- On a phone, the **Page** button counts the mistakes that are listed there.

More goals for a lesson, for pages of HTML:

- `tag` can ask for any words (`text: true`), for settings (`with`), for how
  many (`count`), and that a tag is not inside another (`outside`).
- `link` can ask for one `inside` a tag, and `picture` for how many.
- `closed`: every tag is closed, in the right order.
- `doctype`: the page starts with `<!doctype html>`.
- `sent`: the child sent a form, and the server got something by this name.
- `needsBrowser` says which goals a test can't check from the files.

For stylesheets:

- **Mistakes in a stylesheet are told**, under the page, in plain words with
  the line: a missing `;`, `:`, `{` or `}`, and a style or a value that the
  browser doesn't know. `readCss`, `cssAsks` and `cssMistakes` do it.
- **`sizes`**, on the editor or a lesson: **Phone** and **Wide** buttons, which
  draw the page 375 or 900 pixels wide (`PAGE_SIZES`) and fit it in.
- New goals: `rule` (the stylesheet has a rule for this, also for `:hover`,
  `@media print`, a width of screen or less motion), `works` (every line
  works), `row` (these are side by side), `contrast` (the words can be read)
  and `fits` (nothing hangs out of the side).
- `style` knows `font-weight`, `text-align`, `line-height`, `border-radius`,
  `display` and `gap`, and can ask for every match (`all`, `count`) and for a
  size of so many pixels or more (`least`). A drawn goal can be for one `size`.
- The page looks again when its room changes.

## 0.1.1 (2026-12-30)

The first release made from GitHub. The code is the same as 0.1.0's.

## 0.1.0 (2026-12-30)

A small code editor for kids, from Splat Labs.

- `CodeEditor`: files and folders, a box to type HTML, CSS and JavaScript in,
  and a pretend browser that shows the page they make.
- What a child types runs in a closed frame, and only after **Run**.
- Lessons: files to start with, what to do, and goals that are checked off.
  `LESSON_EXAMPLES` has three.
- Links, Back, Forward and forms between the child's own pages.
- `PICTURES`: eight plain pictures to choose from. A site can give its own.
- **Print**, for the page alone.
- `./engine`: the rules, without React.
