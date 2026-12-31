"use client";

import { Fragment, useMemo, type ReactNode } from "react";
import type { SyntaxNode } from "@lezer/common";
import { parser as plainParser, Table } from "@lezer/markdown";

const parser = plainParser.configure([Table]);

/** What is written round the words, and not read. */
const isMark = (name: string) =>
  name.endsWith("Mark") ||
  name === "CodeInfo" ||
  name === "TableDelimiter" ||
  name === "URL" ||
  name === "LinkTitle";

/** What holds other blocks. What is between those is only empty lines. */
const HOLDERS = new Set([
  "Document",
  "OrderedList",
  "BulletList",
  "ListItem",
  "Blockquote",
  "Table",
  "TableHeader",
  "TableRow",
]);

/** What is in a node: its words, with each node in it drawn. */
function inside(node: SyntaxNode, words: string): ReactNode[] {
  const drawn: ReactNode[] = [];
  const isHolder = HOLDERS.has(node.name);
  let at = node.from;
  const say = (to: number) => {
    if (!isHolder && to > at) drawn.push(words.slice(at, to));
  };
  for (let one = node.firstChild; one; one = one.nextSibling) {
    say(one.from);
    if (!isMark(one.name))
      drawn.push(<Fragment key={one.from}>{draw(one, words)}</Fragment>);
    at = one.to;
  }
  say(node.to);
  return drawn;
}

/** The words of a heading start after a space. */
function heading(node: SyntaxNode, words: string) {
  const [first, ...rest] = inside(node, words);
  return [typeof first === "string" ? first.trimStart() : first, ...rest];
}

function draw(node: SyntaxNode, words: string): ReactNode {
  switch (node.name) {
    // It is in a page that has headings of its own, over it.
    case "ATXHeading1":
      return <h3>{heading(node, words)}</h3>;
    case "ATXHeading2":
      return <h4>{heading(node, words)}</h4>;
    case "ATXHeading3":
      return <h5>{heading(node, words)}</h5>;
    case "Paragraph":
      return <p>{inside(node, words)}</p>;
    case "OrderedList":
      return <ol>{inside(node, words)}</ol>;
    case "BulletList":
      return <ul>{inside(node, words)}</ul>;
    case "ListItem":
      return <li>{inside(node, words)}</li>;
    case "Blockquote":
      return <blockquote>{inside(node, words)}</blockquote>;
    case "FencedCode": {
      const code = node.getChild("CodeText");
      return (
        <pre>
          <code>{code && words.slice(code.from, code.to)}</code>
        </pre>
      );
    }
    case "Table":
      return (
        <table>
          <tbody>{inside(node, words)}</tbody>
        </table>
      );
    case "TableHeader":
      return (
        <tr>
          {node.getChildren("TableCell").map((cell) => (
            <th key={cell.from} scope="col">
              {inside(cell, words)}
            </th>
          ))}
        </tr>
      );
    case "TableRow":
      return <tr>{inside(node, words)}</tr>;
    case "TableCell":
      return <td>{inside(node, words)}</td>;
    case "InlineCode":
      return <code>{inside(node, words)}</code>;
    case "StrongEmphasis":
      return <strong>{inside(node, words)}</strong>;
    case "Emphasis":
      return <em>{inside(node, words)}</em>;
    case "Escape":
      return words.slice(node.from + 1, node.to);
    // A link is only its words, since it could go nowhere. And a tag that is
    // typed in the words is words.
    default:
      return inside(node, words);
  }
}

/** Markdown as a page: headings, lists, tables, code and strong words. */
export function Markdown({ words }: { words: string }) {
  return useMemo(() => inside(parser.parse(words).topNode, words), [words]);
}
