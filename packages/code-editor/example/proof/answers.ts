/** Files that reach every goal of each example lesson, by its id. */
import type { SiteFile } from "../../src/engine";

export const ANSWERS: Record<string, SiteFile[]> = {
  "two-pages": [
    {
      path: "index.html",
      words: `<!doctype html>
<title>My pets</title>
<h1>My pets</h1>
<p>I have a <a href="cat.html">cat</a>.</p>
`,
    },
    { path: "cat.html", words: "<h1>Whiskers</h1>\n" },
  ],
  "first-colors": [
    {
      path: "style.css",
      words: "h1 {\n  color: #ff6347;\n}\nbody {\n  background: linen;\n}\n",
    },
  ],
  "a-button": [
    {
      path: "script.js",
      words: `document.querySelector("button").addEventListener("click", () => {
  setTimeout(() => {
    document.querySelector("#answer").textContent = "Hello, you!";
  }, 200);
});
`,
    },
  ],
};
