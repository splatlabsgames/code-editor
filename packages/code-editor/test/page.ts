import { JSDOM } from "jsdom";
import type { ReactNode } from "react";

/**
 * A pretend page to draw on. React and CodeMirror read the page as they load,
 * so this file is imported before them.
 */
const { window } = new JSDOM("<!doctype html><body></body>", {
  url: "https://example.test/",
  pretendToBeVisual: true,
});

// jsdom lays nothing out, so nothing has a size or changes it.
class StillObserver {
  observe() {}
  disconnect() {}
}
window.Element.prototype.scrollIntoView = () => {};
window.Range.prototype.getClientRects = () =>
  [] as unknown[] as unknown as DOMRectList;
Object.assign(window, {
  matchMedia: () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }),
});
Object.assign(globalThis, {
  window,
  Window: window.Window,
  document: window.document,
  getComputedStyle: window.getComputedStyle.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
  cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  MutationObserver: window.MutationObserver,
  ResizeObserver: StillObserver,
  HTMLElement: window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
});

const React = await import("react");
export const { act } = React;
// Where @splatlabsgames/ui is source and not built, its JSX asks for this.
Object.assign(globalThis, { React });
const { createRoot } = await import("react-dom/client");

let shown: ReturnType<typeof createRoot> | null = null;

/** Draws `node` on an empty page. */
export async function draw(node: ReactNode) {
  await act(async () => {
    shown?.unmount();
    const room = window.document.createElement("div");
    window.document.body.replaceChildren(room);
    shown = createRoot(room);
    shown.render(node);
  });
}

export const all = (selector: string) => [
  ...window.document.querySelectorAll<HTMLElement>(selector),
];

/** What has this role or tag, and these words or this name. */
export function named(selector: string, name: string): HTMLElement {
  const found = all(selector).find(
    (one) =>
      (one.getAttribute("aria-label") ?? one.textContent!.trim()) === name,
  );
  if (!found) throw new Error(`There is no ${selector} called ${name}.`);
  return found;
}

export async function press(selector: string, name: string) {
  await act(async () => named(selector, name).click());
}

/** Types a name in the tree's box, and presses a key there. */
export async function typeName(text: string, key = "Enter") {
  const box =
    window.document.querySelector<HTMLInputElement>(".splat-tree input")!;
  await act(async () => {
    // React watches the box's own setter, so it is the one to use.
    Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      "value",
    )!.set!.call(box, text);
    box.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
  await act(async () => {
    box.dispatchEvent(
      new window.KeyboardEvent("keydown", { key, bubbles: true }),
    );
  });
}
