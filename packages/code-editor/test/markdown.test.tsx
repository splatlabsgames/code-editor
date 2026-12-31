import { all, draw } from "./page";

import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { Markdown } from "../src/editor/markdown";

afterEach(() => draw(null));

/** What Markdown is drawn as. */
async function drawn(...lines: string[]) {
  await draw(
    <article>
      <Markdown words={lines.join("\n")} />
    </article>,
  );
  return all("article")[0]!.innerHTML;
}

test("headings, strong words and code", async () => {
  assert.equal(
    await drawn(
      "# Say `hello`",
      "",
      "Put a **big** and *slanted* `<h1>` \\*here\\*,",
      "on 1 line.",
      "",
      "## Steps",
      "### More",
    ),
    "<h3>Say <code>hello</code></h3>" +
      "<p>Put a <strong>big</strong> and <em>slanted</em> <code>&lt;h1&gt;</code> *here*,\non 1 line.</p>" +
      "<h4>Steps</h4><h5>More</h5>",
  );
});

test("lists, in each other too, and a quote", async () => {
  assert.equal(
    await drawn("1. One", "2. Two", "   - in two", "", "> A **hint**"),
    "<ol><li><p>One</p></li><li><p>Two</p><ul><li><p>in two</p></li></ul></li></ol>" +
      "<blockquote><p>A <strong>hint</strong></p></blockquote>",
  );
});

test("a block of code is just as it was typed, and a table has a head", async () => {
  assert.equal(
    await drawn(
      "```css",
      "h1 {",
      "  color: red;",
      "",
      "}",
      "```",
      "",
      "| You | Me |",
      "| --- | --- |",
      "| `a` | b |",
    ),
    "<pre><code>h1 {\n  color: red;\n\n}</code></pre>" +
      '<table><tbody><tr><th scope="col">You</th><th scope="col">Me</th></tr>' +
      "<tr><td><code>a</code></td><td>b</td></tr></tbody></table>",
  );
});

test("a tag is only words, and so is a link", async () => {
  assert.equal(
    await drawn(
      "Hi <script>alert(1)</script> [the moon](https://moon.example)",
      "",
      "<img src=x onerror=alert(1)>",
    ),
    "<p>Hi &lt;script&gt;alert(1)&lt;/script&gt; the moon</p>" +
      "&lt;img src=x onerror=alert(1)&gt;",
  );
});
