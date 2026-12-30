// Lessons to start with. Use them as they are, or copy one and change it.

import type { Lesson } from "./lessons";

/** A page with its title, whatever else is in its head, and its body. */
const page = (title: string, head: string[], body: string[]) => ({
  path: "index.html",
  words: `<!doctype html>
<html lang="en">
  <head>
${[`<title>${title}</title>`, ...head].map((line) => `    ${line}\n`).join("")}  </head>
  <body>
${body.map((line) => `    ${line}\n`).join("")}  </body>
</html>
`,
});

export const LESSON_EXAMPLES: readonly Lesson[] = [
  {
    id: "two-pages",
    name: "Two pages",
    about:
      "Give the page a big heading that says My pets. Then make a second page called cat.html, and a link that goes to it.",
    folder: "html/two-pages/",
    open: "index.html",
    files: [page("My pets", [], ["<p>I have a cat.</p>"])],
    goals: [
      { goal: "tag", tag: "h1", text: "My pets" },
      { goal: "file", path: "cat.html" },
      { goal: "link", to: "cat.html" },
    ],
  },
  {
    id: "first-colors",
    name: "First colors",
    about:
      "Make the heading tomato. Then give the whole page a background color you like.",
    folder: "css/first-colors/",
    open: "style.css",
    closesTags: true,
    files: [
      page(
        "Soup of the day",
        ['<link rel="stylesheet" href="style.css">'],
        ["<h1>Soup of the day</h1>", "<p>Today it is tomato.</p>"],
      ),
      { path: "style.css", words: "h1 {\n  color: black;\n}\n" },
    ],
    goals: [
      {
        goal: "style",
        page: "index.html",
        on: "h1",
        style: "color",
        value: "tomato",
      },
      {
        goal: "style",
        page: "index.html",
        on: "body",
        style: "background-color",
      },
    ],
  },
  // aislop-ignore-next-line code-quality/duplicate-block -- lessons are lists of the same few parts, and each says something else in them
  {
    id: "a-button",
    name: "A button that answers",
    about:
      "The button does nothing yet. Make the page say Hello when it is pressed.",
    folder: "javascript/a-button/",
    open: "script.js",
    closesTags: true,
    files: [
      page(
        "A button",
        ['<script src="script.js" defer></script>'],
        ["<button>Say something</button>", '<p id="answer"></p>'],
      ),
      {
        path: "script.js",
        words: `const button = document.querySelector("button");
const answer = document.querySelector("#answer");

button.addEventListener("click", () => {
  // Put the words in the page here.
});
`,
      },
    ],
    goals: [
      {
        goal: "press",
        page: "index.html",
        press: "button",
        on: "#answer",
        text: "Hello",
        says: "Press the button, and the page says Hello",
      },
    ],
  },
];
