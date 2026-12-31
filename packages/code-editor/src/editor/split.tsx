"use client";

import {
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

const STEP = 0.05;

/**
 * A bar between two things, to drag: it is dragged, or moved with the arrow
 * keys, to give one of them more room. It goes right between the two.
 */
export function Handle({
  label,
  share,
  onShare,
  least,
  most,
  sideways = false,
}: {
  label: string;
  /** What the thing after the bar has of the room, of 1. */
  share: number;
  onShare: (share: number) => void;
  least: number;
  most: number;
  /** The two are side by side, and not one over the other. */
  sideways?: boolean;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const move = (to: number) => onShare(Math.min(most, Math.max(least, to)));

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const bar = event.currentTarget;
    if (!bar.hasPointerCapture(event.pointerId)) return;
    const before = bar.previousElementSibling!.getBoundingClientRect();
    const after = bar.nextElementSibling!.getBoundingClientRect();
    const [room, left] = sideways
      ? [after.right - before.left, after.right - event.clientX]
      : [after.bottom - before.top, after.bottom - event.clientY];
    if (room > 0) move(left / room);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const to = {
      [sideways ? "ArrowLeft" : "ArrowUp"]: share + STEP,
      [sideways ? "ArrowRight" : "ArrowDown"]: share - STEP,
      Home: most,
      End: least,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    move(to);
  };
  const stop = () => setIsDragging(false);

  return (
    <div
      className="splat-code-handle"
      role="separator"
      aria-orientation={sideways ? "vertical" : "horizontal"}
      aria-label={label}
      aria-valuenow={Math.round(share * 100)}
      aria-valuemin={least * 100}
      aria-valuemax={most * 100}
      tabIndex={0}
      // The page's frame would take the pointer from the bar (styles.css).
      data-dragging={isDragging ? "" : undefined}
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
  );
}

/** The console's part of the box, of 1. */
const SHARE = 0.3;

/** The page over its console, with a bar between them to drag. */
export function Split({ page, tools }: { page: ReactNode; tools: ReactNode }) {
  const [share, setShare] = useState(SHARE);
  return (
    <div
      className="splat-code-split"
      style={
        {
          "--splat-code-page-share": `${1 - share}fr`,
          "--splat-code-console-share": `${share}fr`,
        } as CSSProperties
      }
    >
      <div className="splat-code-split-page">{page}</div>
      <Handle
        label="Make the console taller or shorter"
        share={share}
        onShare={setShare}
        least={0.1}
        most={0.85}
      />
      {tools}
    </div>
  );
}
