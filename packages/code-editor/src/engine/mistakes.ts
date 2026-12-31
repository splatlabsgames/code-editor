/**
 * A mistake in a script, in a child's words. Each browser has its own words
 * for one, written for people who make scripts for a living. These are the
 * mistakes a beginner makes, as Chrome, Safari and Firefox tell of them.
 */

const NAME = String.raw`[\w$.]+`;

/** Each has a shape for what a browser says, and what we say for it. */
const PLAIN: [RegExp, (...found: string[]) => string][] = [
  [
    new RegExp(
      `^ReferenceError: (?:(${NAME}) is not defined|Can't find variable: (${NAME}))`,
    ),
    (one, other) =>
      `There is nothing called ${one ?? other}. Is it spelled right? Words to show need quote marks around them.`,
  ],
  [
    /^ReferenceError: (?:Cannot access|can't access lexical declaration) '([\w$]+)' before initialization/,
    (name) =>
      `${name} is used before the line that makes it. Move that line up.`,
  ],
  [
    new RegExp(`^TypeError: (${NAME}) is not a function`),
    (name) =>
      `${name} is not something that can be called. Is it spelled right?`,
  ],
  [
    /^TypeError: (?:Assignment to constant variable|Attempted to assign to readonly property|invalid assignment to const)/,
    () =>
      "A const can't be given a new value. Use let for a value that changes.",
  ],
  [
    /^SyntaxError: (?:Identifier '([\w$]+)' has already been declared|Cannot declare a (?:let|const) variable twice: '([\w$]+)'|redeclaration of (?:let|const|var) ([\w$]+))/,
    (one, two, three) =>
      `The name ${one ?? two ?? three} is made twice. Write let or const only the first time. Did you make it once? Then the browser has that name already, so pick another.`,
  ],
  [
    /^TypeError: (?:Cannot (?:read|set) properties of null|null is not an object|.* is null$)/,
    () =>
      "The script looked for something on the page and didn't find it, then tried to use it. Check the name it looks for.",
  ],
  [
    /^TypeError: (?:Cannot (?:read|set) properties of undefined|undefined is not an object|.* is undefined$)/,
    () =>
      "The script tried to use something that has no value. Is a name spelled right? A list may be shorter than you think.",
  ],
  [
    /^TypeError: .* is not iterable/,
    () => "A loop with of needs a list to go through, and this isn't one.",
  ],
  [
    /^(?:RangeError: Maximum call stack size exceeded|InternalError: too much recursion)/,
    () => "A function calls itself again and again, and never stops.",
  ],
  [
    /^SyntaxError: (?:missing \) after argument list|.*Expected '\)' to end an argument list)/,
    () => "A ( is never closed. Look for a missing ), or a missing quote mark.",
  ],
  [
    /^SyntaxError: (?:Unexpected end of (?:input|script)|missing \} )/,
    () =>
      "The script ends too soon, so none of it ran. Look for a { that is never closed with }. It may be far above this line.",
  ],
  [
    /^SyntaxError: (?:Invalid or unexpected token|Unexpected EOF|Invalid character|illegal character|unterminated string|.*string literal contains an unescaped line break)/,
    () =>
      "The script can't be read here, so none of it ran. Look for a missing quote mark, or a curly quote that should be a straight one.",
  ],
  [
    /^SyntaxError: /,
    () =>
      "The script can't be read here, so none of it ran. Look for a missing bracket, quote mark or comma, on this line or the one before.",
  ],
];

/**
 * What a browser said of a mistake, in a child's words, or null for one that
 * has none here. The browser's own words still say the most to a grown-up,
 * so show both.
 */
export function plainMistake(words: string): string | null {
  for (const [shape, say] of PLAIN) {
    const found = shape.exec(words);
    if (found) return say(...found.slice(1));
  }
  return null;
}
