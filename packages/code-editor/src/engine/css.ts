/**
 * Reads a stylesheet the way a child typed it, to say what is wrong with it.
 * A browser says nothing about a mistake in CSS: it skips the line, or the
 * whole rule, and draws the page without it.
 *
 * What is missing (a `}`, a `;`, a `:`) is found here. Whether a style's name
 * and value mean anything is asked of the browser (`frameKnows`), since only
 * it knows them all.
 */

/** One `name: value` in a rule. */
export type CssLine = {
  /** In small letters. */
  name: string;
  /** Without `!important`. */
  value: string;
  /** The line it starts on, from 1. */
  line: number;
  /** False if the way it is written loses it, whatever it says. */
  written: boolean;
  /** False where a browser has other names: in `@font-face`, say. */
  asked: boolean;
};

export type CssRule = {
  /** What it styles: each part between commas, in small letters. */
  on: string[];
  /** The `@media` and the like around it, outermost first, in small letters. */
  inside: string[];
  line: number;
  lines: CssLine[];
};

export type CssMistake = { line: number; words: string };

export type Sheet = { rules: CssRule[]; mistakes: CssMistake[] };

/**
 * What the browser says of a style and its value: `y` for yes, `n` if it
 * doesn't know the name, `v` if it knows the name and not the value.
 * Undefined until it has answered.
 */
export type Known = (name: string, value: string) => string | undefined;

/** Capitals and extra spaces don't count. */
const loose = (words: string) =>
  words.trim().replace(/\s+/g, " ").toLowerCase();

/** Notes are made spaces, so every place stays where it was. */
function withoutNotes(css: string, mistakes: CssMistake[]) {
  return css.replace(
    /\/\*[\s\S]*?(\*\/|$)/g,
    (note, end: string, at: number) => {
      if (!end)
        mistakes.push({
          line: lineAt(css, at),
          words:
            "This note is never closed with */, so all that comes after it is a note.",
        });
      return note.replace(/[^\n]/g, " ");
    },
  );
}

function lineAt(words: string, index: number) {
  let line = 1;
  for (let at = 0; at < index; at++) if (words[at] === "\n") line++;
  return line;
}

/** At-rules that hold rules. Any other holds styles with names of its own. */
const HOLDS_RULES =
  /^@(media|supports|layer|container|scope|starting-style|document)\b/;
const FRAMES = /^@(-\w+-)?keyframes\b/;

type Open =
  | { kind: "rule"; line: number; rule: CssRule; asked: boolean }
  | { kind: "group"; line: number; inside: string }
  | { kind: "frames"; line: number };

const STARTS_A_STYLE = /^-{0,2}[a-z][\w-]*\s*:/i;

/** The styles in what stands between two `;`, which should be one. */
function readStyles(
  words: string,
  line: number,
  asked: boolean,
  mistakes: CssMistake[],
): CssLine[] {
  // A new line that starts like a style is one: the `;` before it is missing.
  const pieces: { words: string; line: number }[] = [];
  words.split("\n").forEach((each, at) => {
    const last = pieces.at(-1);
    if (!each.trim()) return;
    if (last && !(STARTS_A_STYLE.test(each.trim()) && last.words.includes(":")))
      last.words += `\n${each}`;
    else pieces.push({ words: each.trim(), line: line + at });
  });
  const isRun = pieces.length > 1;
  pieces.slice(0, -1).forEach((piece) =>
    mistakes.push({
      line: piece.line + piece.words.split("\n").length - 1,
      words:
        "Is a ; missing at the end of this line? Without it, the next line is lost too.",
    }),
  );
  return pieces.flatMap((piece) => {
    const colon = piece.words.indexOf(":");
    const short = loose(piece.words).slice(0, 40);
    if (colon < 0) {
      mistakes.push({
        line: piece.line,
        words: `"${short}" needs a : between the style and its value.`,
      });
      return [];
    }
    const name = loose(piece.words.slice(0, colon));
    const value = piece.words
      .slice(colon + 1)
      .replace(/!\s*important\s*$/i, "")
      .trim();
    const isName = /^[-\w]+$/.test(name);
    if (!isName)
      mistakes.push({
        line: piece.line,
        words: `"${name.slice(0, 40)}" isn't the name of a style.`,
      });
    else if (!value)
      mistakes.push({
        line: piece.line,
        words: `${name} has no value after the :`,
      });
    const written = !isRun && isName && value !== "";
    return [{ name, value, line: piece.line, written, asked }];
  });
}

/** The parts of a rule's first line, between its commas. */
const partsOf = (prelude: string) =>
  prelude
    .split(/,(?![^()]*\))/)
    .map(loose)
    .filter(Boolean);

/** A stylesheet's rules, and what is wrong with how it is written. */
export function readCss(typed: string): Sheet {
  const mistakes: CssMistake[] = [];
  const css = withoutNotes(typed, mistakes);
  const rules: CssRule[] = [];
  const open: Open[] = [];
  /** Where the words that wait for a `{`, a `;` or a `}` start. */
  let from = 0;
  /** A `{` was missing, so the `}` that comes next closes nothing. */
  let isLost = false;

  const waiting = (to: number) => {
    const words = css.slice(from, to);
    const blank = words.length - words.trimStart().length;
    return { words: words.trim(), line: lineAt(css, from + blank) };
  };
  const inside = () =>
    open.flatMap((each) => (each.kind === "group" ? [each.inside] : []));
  /** What waits goes to the rule it is in, if it is in one. */
  const addStyles = (top: Open | undefined, to: number) => {
    const { words, line } = waiting(to);
    if (top?.kind === "rule")
      top.rule.lines.push(...readStyles(words, line, top.asked, mistakes));
    else if (words && !words.startsWith("@")) {
      mistakes.push({
        line,
        words: "This isn't inside a rule. Is a { missing?",
      });
      isLost = true;
    }
  };
  const startRule = (prelude: string, line: number) => {
    const rule = { on: partsOf(prelude), inside: inside(), line, lines: [] };
    rules.push(rule);
    open.push({ kind: "rule", line, rule, asked: true });
  };
  /** A rule that no goal can ask for: a step of an animation, a font. */
  const startOther = (prelude: string, line: number, asked: boolean) => {
    const rule = { on: [], inside: [...inside(), prelude], line, lines: [] };
    rules.push(rule);
    open.push({ kind: "rule", line, rule, asked });
  };

  for (let at = 0; at < css.length; at++) {
    const letter = css[at]!;
    if (letter === '"' || letter === "'") {
      // To the quote that ends it, or the end of its line.
      at++;
      while (at < css.length && css[at] !== letter && css[at] !== "\n")
        at += css[at] === "\\" ? 2 : 1;
    } else if (/^url\(\s*[^"'\s]/i.test(css.slice(at, at + 8))) {
      // An address with no quotes round it can hold anything.
      while (at < css.length && css[at] !== ")" && css[at] !== "\n") at++;
    } else if (letter === ";") {
      addStyles(open.at(-1), at);
      from = at + 1;
    } else if (letter === "}") {
      const top = open.pop();
      if (top) addStyles(top, at);
      else if (isLost) isLost = false;
      else
        mistakes.push({
          line: lineAt(css, at),
          words: "This } closes nothing. Is there one too many?",
        });
      from = at + 1;
    } else if (letter === "{") {
      let { words, line } = waiting(at);
      const top = open.at(-1);
      if (top?.kind === "rule" && !/^[&@]/.test(words)) {
        // A rule in a rule: the first one was never closed. What waits is
        // its last style, and then the next rule's first line.
        mistakes.push({
          line: top.line,
          words:
            "This rule is never closed with a }, so the rule after it is lost.",
        });
        const cut = words.lastIndexOf("\n") + 1;
        const styles = words.slice(0, cut);
        top.rule.lines.push(...readStyles(styles, line, true, mistakes));
        line += styles.split("\n").length - 1;
        words = words.slice(cut);
        open.pop();
      }
      const prelude = loose(words);
      const around = open.at(-1);
      if (FRAMES.test(prelude)) open.push({ kind: "frames", line });
      else if (HOLDS_RULES.test(prelude))
        open.push({ kind: "group", line, inside: prelude });
      else if (prelude.startsWith("@")) startOther(prelude, line, false);
      else {
        if (!prelude)
          mistakes.push({
            line,
            words: "A rule says what it styles before its {.",
          });
        if (around?.kind === "frames") startOther("", line, true);
        else startRule(prelude, line);
      }
      from = at + 1;
    }
  }

  const { words, line } = waiting(css.length);
  const last = open.at(-1);
  if (last?.kind === "rule")
    last.rule.lines.push(...readStyles(words, line, last.asked, mistakes));
  else if (words && !words.startsWith("@"))
    mistakes.push({
      line,
      words: "This isn't a rule yet. A rule has a { and a }.",
    });
  for (const each of open)
    mistakes.push({
      line: each.line,
      words:
        each.kind === "rule"
          ? "This rule is never closed with a }."
          : "This is never closed with a }.",
    });
  return { rules, mistakes: byLine(mistakes) };
}

const byLine = (mistakes: CssMistake[]) =>
  [...mistakes].sort((one, other) => one.line - other.line);

/** Every style in a sheet, with the steps of animations and the like. */
const everyLine = (sheet: Sheet) => sheet.rules.flatMap((rule) => rule.lines);

/** Most styles to ask a browser about, for one page. */
const MOST_ASKED = 400;

/** What to ask the browser about (`frameKnows`): each style, once. */
export function cssAsks(sheets: readonly Sheet[]): [string, string][] {
  const asks = new Map<string, [string, string]>();
  for (const { name, value, written, asked } of sheets.flatMap(everyLine))
    if (written && asked) asks.set(`${name}\n${value}`, [name, value]);
  return [...asks.values()].slice(0, MOST_ASKED);
}

/** Whether a line does anything, as far as is known. */
export const lineWorks = (line: CssLine, known: Known) =>
  line.written && (!line.asked || known(line.name, line.value) === "y");

/** Words that are spelled another way where CSS was made. */
const SPELLED = [
  [/colour/g, "color"],
  [/centre/g, "center"],
  [/grey/g, "gray"],
] as const;

function hint(wrong: string) {
  for (const [other, right] of SPELLED)
    if (other.test(wrong))
      return ` In CSS it is spelled "${wrong.replace(other, right)}".`;
  return "";
}

/**
 * All that is wrong with a sheet, by line: how it is written, and the styles
 * that the browser says it doesn't know.
 */
export function cssMistakes(sheet: Sheet, known: Known): CssMistake[] {
  const unknown = everyLine(sheet).flatMap(
    ({ name, value, line, written, asked }) => {
      const answer = written && asked ? known(name, value) : undefined;
      if (answer === "n")
        return [
          {
            line,
            words: `The browser doesn't know a style called "${name}".${hint(name)}`,
          },
        ];
      // "grey" is a color, so only a wrong value gets a hint.
      const spelled = /colour|centre/.test(value) ? hint(value) : "";
      if (answer === "v")
        return [
          {
            line,
            words: `The browser doesn't understand "${value.slice(0, 40)}" for ${name}.${spelled}`,
          },
        ];
      return [];
    },
  );
  return byLine([...sheet.mistakes, ...unknown]);
}

/** Where a rule can be: for paper, for a size of screen, for less motion. */
export const RULE_PLACES = {
  print: /^@media\b.*\bprint\b/,
  screen: /^@media\b.*width/,
  "less-motion": /^@media\b.*prefers-reduced-motion/,
} as const;
export type RulePlace = keyof typeof RULE_PLACES;

/** What to find in a stylesheet. */
export type RuleAsk = {
  /** What it styles: `.card`, `a:hover`. `:hover` alone is anything's. */
  on: string;
  /** A style it sets, or one of its parts: `padding` is `padding-left` too. */
  style?: string;
  value?: string;
  /** In an `@media` of this kind. With none, in no `@media` at all. */
  inside?: RulePlace;
};

const isFor = (part: string, on: string) =>
  part === on || (on.startsWith(":") && part.endsWith(on));

const setsStyle = (name: string, style: string) =>
  name === style ||
  // A border's corners are a style of their own.
  (name.startsWith(`${style}-`) &&
    !(style === "border" && name.endsWith("radius")));

/** Whether some rule is what was asked for, with a line that works. */
export function hasRule(
  sheets: readonly Sheet[],
  { on, style, value, inside }: RuleAsk,
  known: Known,
): boolean {
  const wanted = loose(on);
  return sheets.some((sheet) =>
    sheet.rules.some(
      (rule) =>
        rule.on.some((part) => isFor(part, wanted)) &&
        // One for paper, say, is not a rule for every day.
        (inside
          ? rule.inside.some((each) => RULE_PLACES[inside].test(each))
          : rule.inside.length === 0) &&
        rule.lines.some(
          (line) =>
            lineWorks(line, known) &&
            (!style || setsStyle(line.name, style)) &&
            (value === undefined || loose(line.value) === loose(value)),
        ),
    ),
  );
}

/** Whether every line of every sheet works, and there is one at least. */
export function allWorks(sheets: readonly Sheet[], known: Known): boolean {
  const lines = sheets.flatMap(everyLine);
  return (
    lines.length > 0 &&
    sheets.every((sheet) => sheet.mistakes.length === 0) &&
    lines.every((line) => lineWorks(line, known))
  );
}
