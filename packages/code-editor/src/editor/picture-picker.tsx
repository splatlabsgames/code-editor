"use client";

import { useEffect, useRef } from "react";
import { Button, PictureChoice, PictureChoices } from "@splatlabsgames/ui";

import { fileAt, splitPath, type FileSet, type SitePicture } from "../engine";

/** The pictures a child can add to a folder. The ones in it are marked. */
export function PicturePicker({
  set,
  folder,
  pictures,
  onPick,
  onClose,
}: {
  set: FileSet;
  /** Where the picked one goes. */
  folder: string;
  pictures: readonly SitePicture[];
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector("button")?.focus();
  }, []);
  const where = folder
    ? `"${splitPath(folder).name.slice(0, -1)}"`
    : "My files";

  return (
    <div
      className="splat-code-picker"
      ref={ref}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        // It shuts this, and not the whole window (Expand).
        event.preventDefault();
        onClose();
      }}
    >
      <p>Pick a picture to put in {where}.</p>
      <div className="splat-code-picker-list">
        <PictureChoices label="Pictures" columns="auto">
          {pictures.map(({ name, address, words }) => {
            const there = fileAt(set, folder + name);
            return (
              <PictureChoice
                key={name}
                label={name}
                help={words}
                // The words under it say what it is.
                picture={<img src={address} alt="" loading="lazy" />}
                selected={there !== null && "picture" in there}
                onSelect={() => onPick(name)}
              />
            );
          })}
        </PictureChoices>
      </div>
      <Button onClick={onClose}>Cancel</Button>
    </div>
  );
}
