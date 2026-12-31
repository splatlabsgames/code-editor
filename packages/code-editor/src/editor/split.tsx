"use client";

import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

/** The console's part of the box, of 1. */
const SHARE = 0.3;
const STEP = 0.05;
const LEAST = 0.1;
const MOST = 0.85;

/** The page over its console, with a bar between them to drag. */
export function Split({ page, tools }: { page: ReactNode; tools: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [share, setShare] = useState(SHARE);
  const [isDragging, setIsDragging] = useState(false);
  const move = (to: number) => setShare(Math.min(MOST, Math.max(LEAST, to)));

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = boxRef.current!.getBoundingClientRect();
    if (box.height) move((box.bottom - event.clientY) / box.height);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const to = {
      ArrowUp: share + STEP,
      ArrowDown: share - STEP,
      Home: MOST,
      End: LEAST,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    move(to);
  };
  const stop = () => setIsDragging(false);

  return (
    <div
      className="splat-code-split"
      // The page's frame would take the pointer from the bar (styles.css).
      data-dragging={isDragging ? "" : undefined}
      ref={boxRef}
      style={
        {
          "--splat-code-page-share": `${1 - share}fr`,
          "--splat-code-console-share": `${share}fr`,
        } as CSSProperties
      }
    >
      <div className="splat-code-split-page">{page}</div>
      <div
        className="splat-code-handle"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Make the console taller or shorter"
        aria-valuenow={Math.round(share * 100)}
        aria-valuemin={LEAST * 100}
        aria-valuemax={MOST * 100}
        tabIndex={0}
        onPointerDown={(event) => {
          // Safari would drag the bar's picture. And the code keeps the focus.
          event.preventDefault();
          // Held, so the drag goes on outside the bar.
          event.currentTarget.setPointerCapture(event.pointerId);
          setIsDragging(true);
        }}
        onPointerMove={onPointerMove}
        onPointerUp={stop}
        onPointerCancel={stop}
        onLostPointerCapture={stop}
        onKeyDown={onKeyDown}
      >
        <span className="splat-code-handle-grip" aria-hidden="true" />
      </div>
      {tools}
    </div>
  );
}
