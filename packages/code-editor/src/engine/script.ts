/**
 * Reads a script, without running it. A loop that never ends would freeze
 * the tab in some browsers, so each loop is given a call that counts its
 * turns (`guardLoops`), and the page's helper stops one that goes on too
 * long. And a lesson can ask what a script is made of (`scriptHas`).
 */
import type { SyntaxNode } from "@lezer/common";
import { parser } from "@lezer/javascript";

import { TURN } from "./names";

const LOOPS = ["ForStatement", "WhileStatement", "DoStatement"];

/** Every node in the script, and whether any of it can't be read. */
function read(words: string) {
  const nodes: SyntaxNode[] = [];
  let broken = false;
  parser.parse(words).iterate({
    enter(at) {
      if (at.type.isError) broken = true;
      nodes.push(at.node);
    },
  });
  return { nodes, broken };
}

/**
 * The script with a call at the start of each turn of each loop:
 * `__splatTurn("script.js", 4)`, with the line the loop starts on. No line is
 * added, so a mistake is still on the line the browser says. A script that
 * can't be read is left as it is: the browser won't run it.
 */
export function guardLoops(words: string, file: string): string {
  // Most scripts have no loop, and need no reading.
  if (!/\b(?:for|while|do)\b/.test(words)) return words;
  const { nodes, broken } = read(words);
  if (broken) return words;
  const puts: { at: number; put: string }[] = [];
  for (const node of nodes) {
    if (!LOOPS.includes(node.name)) continue;
    const body =
      node.name === "DoStatement"
        ? node.firstChild?.nextSibling
        : node.lastChild;
    if (!body) return words;
    const line = words.slice(0, node.from).split("\n").length;
    const call = `${TURN}(${JSON.stringify(file)},${line});`;
    if (body.name === "Block") puts.push({ at: body.from + 1, put: call });
    else
      puts.push({ at: body.from, put: `{${call}` }, { at: body.to, put: "}" });
  }
  // A loop in a loop: the outer one's end comes after the inner one's.
  puts.sort((one, other) => one.at - other.at);
  let out = "";
  let from = 0;
  for (const { at, put } of puts) {
    out += words.slice(from, at) + put;
    from = at;
  }
  return out + words.slice(from);
}

/** A part of a script that a lesson can ask for. */
export type ScriptPart =
  | "loop"
  | "function"
  | "list"
  | "if"
  | "else"
  | "let"
  | "const"
  /** Two things added with `+`, and not both of them typed-in values. */
  | "sum"
  /** A call of the function with this name: `setInterval`, `random`. */
  | "call";

const FUNCTIONS = [
  "FunctionDeclaration",
  "FunctionExpression",
  "ArrowFunction",
];
const VALUES = ["Number", "String", "TemplateString", "BooleanLiteral"];

/**
 * Whether a script has this in it, with this name if one is given. It is
 * read and not run, so a part that is never reached counts too.
 */
export function scriptHas(
  words: string,
  part: ScriptPart,
  name?: string,
): boolean {
  const { nodes } = read(words);
  const text = (node: SyntaxNode | null | undefined) =>
    node ? words.slice(node.from, node.to) : "";
  const named = (node: SyntaxNode | null | undefined) =>
    name === undefined || text(node) === name;
  /** The name a value is given: `const cluck = () => {}`. */
  const givenTo = (node: SyntaxNode) =>
    node.parent?.name === "VariableDeclaration"
      ? node.prevSibling?.prevSibling
      : null;
  return nodes.some((node) => {
    switch (part) {
      case "loop":
        return (
          LOOPS.includes(node.name) ||
          (node.name === "PropertyName" && text(node) === "forEach")
        );
      case "function":
        if (!FUNCTIONS.includes(node.name)) return false;
        return (
          name === undefined ||
          text(node.getChild("VariableDefinition")) === name ||
          text(givenTo(node)) === name
        );
      case "list":
        return node.name === "ArrayExpression";
      case "if":
        return node.name === "IfStatement";
      case "else":
        return node.name === "IfStatement" && node.getChild("else") !== null;
      case "let":
      case "const":
        return (
          node.name === "VariableDeclaration" &&
          node.getChild(part) !== null &&
          node.getChildren("VariableDefinition").some(named)
        );
      case "sum": {
        if (node.name !== "BinaryExpression") return false;
        const sign = node.getChild("ArithOp");
        const sides = [node.firstChild, node.lastChild];
        return (
          text(sign) === "+" &&
          sides.some((side) => side && !VALUES.includes(side.name))
        );
      }
      case "call": {
        if (node.name !== "CallExpression") return false;
        const called = node.firstChild;
        return called?.name === "MemberExpression"
          ? named(called.getChild("PropertyName"))
          : named(called);
      }
    }
  });
}
