import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const src = new URL("../src/", import.meta.url);
const plain = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const css = plain(readFileSync(new URL("styles.css", src), "utf8"));
const parts = plain(
  readFileSync(
    createRequire(import.meta.url).resolve("@splatlabsgames/ui/styles.css"),
    "utf8",
  ),
);
const sources = readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => readFileSync(new URL(file, src), "utf8"));

test("no style or color here can change the page it is on", () => {
  for (const [, selectors] of css.matchAll(/([^{}]+)\{[^{}]*:[^{}]*\}/g))
    for (const one of selectors!.split(/,(?![^(]*\))/))
      assert.match(one.trim(), /\.splat-code/, one.trim());
  for (const [name] of css.matchAll(/--[\w-]+/g))
    assert.match(name, /^--splat-/);
});

test("every style is for something that is drawn", () => {
  const drawn = sources.join();
  for (const [, name] of css.matchAll(/\.(splat-code[\w-]*)/g))
    assert.match(drawn, new RegExp(`${name}(?![\\w-])`), name);
});

/** The variables set by the first rule with this selector. */
function variables(from: string, selector: string) {
  const at = from.indexOf(`${selector} {`);
  assert.notEqual(at, -1, selector);
  const rule = from.slice(from.indexOf("{", at) + 1, from.indexOf("}", at));
  return Object.fromEntries(
    [...rule.matchAll(/(--[\w-]+):\s*(#\w+);/g)].map((one) => [one[1], one[2]]),
  ) as Record<string, string>;
}

/** How light a color is, as WCAG counts it. */
function light(color: string) {
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const part = parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

function contrast(one: string, other: string) {
  const [dark, bright] = [light(one), light(other)].sort((a, b) => a - b);
  return (bright! + 0.05) / (dark! + 0.05);
}

test("code can be read in every look, wherever it is", () => {
  const standard = {
    ...variables(parts, ":where(:root, [data-splat-look])"),
    ...variables(css, ".splat-code"),
  };
  const strong = {
    ...standard,
    ...variables(parts, ':where([data-splat-look="contrast"])'),
    ...variables(css, ':where([data-splat-look="contrast"]) .splat-code'),
  };
  for (const [colors, least] of [
    [standard, 4.5],
    [strong, 7],
  ] as const) {
    const words = Object.keys(colors).filter(
      (name) =>
        /^--splat-code-/.test(name) &&
        !["--splat-code-line", "--splat-code-selected"].includes(name),
    );
    assert.equal(words.length, 6);
    for (const name of [...words, "--splat-ink"])
      for (const behind of ["--splat-paper", "--splat-code-line"]) {
        const found = contrast(colors[name]!, colors[behind]!);
        assert.ok(found >= least, `${name} on ${behind}: ${found.toFixed(1)}`);
      }
    // Picked words are only there for a moment, and still can be read.
    for (const name of words)
      assert.ok(
        contrast(colors[name]!, colors["--splat-code-selected"]!) >= 3.5,
        name,
      );
  }
  assert.deepEqual(
    variables(css, ":where(:root:not([data-splat-look])) .splat-code"),
    variables(css, ':where([data-splat-look="contrast"]) .splat-code'),
  );
});

test("the page's frame is closed, and nothing here goes on the network", () => {
  const code = sources.join("\n");
  for (const never of [
    "fetch(",
    "XMLHttpRequest",
    "WebSocket",
    "sendBeacon",
    "dangerouslySetInnerHTML",
    "innerHTML",
    "eval(",
    "new Function",
    "window.open",
  ])
    assert.ok(!code.includes(never), never);
  // Each frame is made in one place, and closed before it has a page.
  assert.equal(code.split('createElement("iframe")').length, 2);
  assert.ok(
    code.indexOf('setAttribute("sandbox", sandbox)') <
      code.indexOf("frame.srcdoc = srcdoc"),
  );
  assert.doesNotMatch(code, /<iframe[^>]*src=\{/);
});
