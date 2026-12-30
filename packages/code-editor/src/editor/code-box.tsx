"use client";

// The code box. It is CodeMirror, with our colors, and without what would
// type for the child: no list of words to pick from, no closed brackets.

import { useLayoutEffect, useRef } from "react";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import {
  Annotation,
  EditorState,
  Transaction,
  type StateEffect,
} from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { tags } from "@lezer/highlight";

import { endingOf } from "../engine";

/** Each kind of word has a class, and styles.css gives it a color. */
const WORDS = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [tags.tagName, tags.angleBracket], class: "splat-code-tag" },
    {
      tag: [tags.attributeName, tags.propertyName, tags.className],
      class: "splat-code-attribute",
    },
    {
      tag: [tags.string, tags.attributeValue, tags.regexp],
      class: "splat-code-string",
    },
    {
      tag: [tags.keyword, tags.operatorKeyword, tags.modifier],
      class: "splat-code-keyword",
    },
    {
      tag: [tags.number, tags.unit, tags.bool, tags.null, tags.color],
      class: "splat-code-number",
    },
    { tag: [tags.comment, tags.documentMeta], class: "splat-code-comment" },
    { tag: tags.invalid, class: "splat-code-wrong" },
  ]),
);

const LOOK = EditorView.theme({
  "&": {
    height: "100%",
    color: "var(--splat-ink)",
    backgroundColor: "var(--splat-paper)",
    fontSize: "15px",
  },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    fontFamily:
      'ui-monospace, "Cascadia Code", Menlo, Consolas, "DejaVu Sans Mono", monospace',
    lineHeight: "1.6",
  },
  ".cm-content": { padding: "8px 0", caretColor: "var(--splat-ink)" },
  ".cm-cursor": { borderLeftColor: "var(--splat-ink)", borderLeftWidth: "2px" },
  ".cm-gutters": {
    color: "var(--splat-ink-quiet)",
    backgroundColor: "var(--splat-tint)",
    borderRight: "1px solid var(--splat-edge-soft)",
  },
  ".cm-activeLine, .cm-activeLineGutter": {
    backgroundColor: "var(--splat-code-line)",
  },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
    { backgroundColor: "var(--splat-code-selected)" },
  "&.cm-focused .cm-matchingBracket": {
    backgroundColor: "var(--splat-accent-soft)",
    outline: "1px solid var(--splat-accent)",
  },
});

function languageOf(path: string, closesTags: boolean) {
  switch (endingOf(path)) {
    case ".css":
      return css();
    case ".js":
      return javascript();
    default:
      return html({ autoCloseTags: closesTags });
  }
}

/** How long after Escape the Tab key still leaves the box. */
const LEAVE_WITHIN = 10_000;

/** Words that came from outside the box, and weren't typed in it. */
const fromOutside = Annotation.define<boolean>();

type Props = {
  /** The file in the box. Each has its own undo, and its own place. */
  path: string;
  words: string;
  /** A tag that is opened gets its end. If not, it is the child's to type. */
  closesTags: boolean;
  /** The id of what says how to leave the box with the keyboard. */
  hint: string;
  /** Whether the file can hold these words. If not, they aren't typed. */
  canHold: (words: string) => boolean;
  onType: (words: string) => void;
};

/** A file that was in the box, to put back as it was left. */
type Left = { state: EditorState; scroll: StateEffect<unknown> };

export function CodeBox(props: Props) {
  const { path, words } = props;
  const placeRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const shown = useRef<string | null>(null);
  const left = useRef(new Map<string, Left>());
  // The newest callbacks, for a box that is made only once.
  const now = useRef(props);
  useLayoutEffect(() => {
    now.current = props;
  });

  useLayoutEffect(() => {
    const view = new EditorView({ parent: placeRef.current! });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
      shown.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const view = viewRef.current!;

    const start = () =>
      EditorState.create({
        doc: words,
        extensions: [
          lineNumbers(),
          history(),
          drawSelection(),
          indentOnInput(),
          indentUnit.of("  "),
          bracketMatching(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          // A long line goes on to the next row, so nothing is off the side.
          EditorView.lineWrapping,
          languageOf(path, now.current.closesTags),
          WORDS,
          LOOK,
          EditorView.contentAttributes.of({
            "aria-label": `The code in ${path}`,
            "aria-describedby": now.current.hint,
          }),
          EditorView.domEventHandlers({
            keydown(event, box) {
              if (event.key !== "Escape" || event.isComposing) return false;
              // It is used here, so it doesn't also shut an expanded widget.
              box.setTabFocusMode(LEAVE_WITHIN);
              return true;
            },
          }),
          keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorState.changeFilter.of(
            (change) =>
              change.annotation(fromOutside) === true ||
              now.current.canHold(change.newDoc.toString()),
          ),
          EditorView.updateListener.of((update) => {
            if (
              update.docChanged &&
              !update.transactions.some((one) => one.annotation(fromOutside))
            )
              now.current.onType(update.state.doc.toString());
          }),
        ],
      });

    if (shown.current !== path) {
      if (shown.current !== null)
        left.current.set(shown.current, {
          state: view.state,
          scroll: view.scrollSnapshot(),
        });
      const back = left.current.get(path);
      shown.current = path;
      view.setState(back?.state ?? start());
      if (back) view.dispatch({ effects: back.scroll });
    }
    if (view.state.doc.toString() !== words)
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: words },
        annotations: [fromOutside.of(true), Transaction.addToHistory.of(false)],
      });
  }, [path, words]);

  return <div className="splat-code-box" ref={placeRef} />;
}
