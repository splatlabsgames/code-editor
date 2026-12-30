"use client";

import { useRef, useState } from "react";
import {
  faBolt,
  faCode,
  faFolderTree,
  faImage,
  faPalette,
} from "@fortawesome/free-solid-svg-icons";
import { Button, Drawer, Says, Tree, type TreeItem } from "@splatlabsgames/ui";

import {
  addFile,
  addFolder,
  addPicture,
  deletedFrom,
  endingOf,
  fileAt,
  filesIn,
  listFolder,
  loadAgain,
  movedOn,
  openFile,
  pick,
  putLessonBack,
  remove,
  rename,
  splitPath,
  turnFolder,
  type Change,
  type Desk,
  type DeskChange,
  type FileSet,
  type Lesson,
  type Listed,
  type SitePicture,
} from "../engine";
import { PicturePicker } from "./picture-picker";

const ICONS = { ".html": faCode, ".css": faPalette, ".js": faBolt };

/** The top folder's row. Its path is "", which would be no id at all. */
const TOP = "/";
/** The row of something new. No path has a "?" in it. */
const NEW = "?new";

/** In place of a path: the lesson's files, to be put back. */
const BACK = "?back";

const pathOf = (id: string) => (id === TOP ? "" : id);
const idOf = (path: string) => path || TOP;

function rowsOf(listed: readonly Listed[]): TreeItem[] {
  return listed.map(({ path, name, inside }) => ({
    id: path,
    name,
    items: inside && rowsOf(inside),
    icon: ICONS[endingOf(path) as keyof typeof ICONS] ?? faImage,
  }));
}

/** The rows with a nameless one at the top of `folder`. */
function withNew(rows: TreeItem[], folder: string, isFolder: boolean) {
  const row: TreeItem = {
    id: NEW,
    name: "",
    items: isFolder ? [] : undefined,
  };
  const put = (each: TreeItem): TreeItem =>
    each.id === idOf(folder)
      ? { ...each, items: [row, ...(each.items ?? [])] }
      : { ...each, items: each.items?.map(put) };
  return rows.map(put);
}

/** What is being named: something new in a folder, or something there. */
type Naming = { problem?: string } & (
  { path: string } | { folder: string; kind: "file" | "folder" }
);

const count = (files: number) => (files === 1 ? "1 file" : `${files} files`);

/** What goes when this is deleted, in a child's words. */
function goes(set: FileSet, path: string) {
  const { name } = splitPath(path);
  if (!path.endsWith("/")) return `This deletes "${name}".`;
  const inside = filesIn(set, path).length;
  const folder = `This deletes the folder "${name.slice(0, -1)}"`;
  return inside ? `${folder} and ${count(inside)} in it.` : `${folder}.`;
}

/** What is put back, in a child's words. */
function comesBack({ files }: Lesson) {
  const names = files.map((file) => file.path);
  const last = names.pop()!;
  return names.length
    ? `This puts ${names.join(", ")} and ${last} back as they were at the start.`
    : `This puts ${last} back as it was at the start.`;
}

export function Explorer({
  set,
  desk,
  pictures,
  lesson,
  onPutBack,
  onDesk,
  onSet,
  onOpen,
}: {
  set: FileSet;
  desk: Desk;
  /** The ones to choose from. With none, there is no button for it. */
  pictures: readonly SitePicture[];
  lesson: Lesson | undefined;
  /** The lesson starts again: its files are as they were. */
  onPutBack: () => void;
  onDesk: (change: DeskChange) => void;
  /** The files are changed, and the desk with them. */
  onSet: (set: FileSet, change: DeskChange) => void;
  /** A file was picked, to open. */
  onOpen: (path: string) => void;
}) {
  const [naming, setNaming] = useState<Naming | null>(null);
  /** The path whose Delete button was pressed once, or `BACK`. */
  const [asking, setAsking] = useState<string | null>(null);
  /** The pictures to add are out. */
  const [isPicking, setIsPicking] = useState(false);
  /** Why a picture can't be added. */
  const [refused, setRefused] = useState("");
  const toolsRef = useRef<HTMLDivElement>(null);
  const { picked } = desk;
  const isTop = picked === "";
  /** Where something new goes: the picked folder, or the picked file's. */
  const folder =
    isTop || picked.endsWith("/") ? picked : splitPath(picked).folder;

  const top: TreeItem = {
    id: TOP,
    name: "My files",
    items: rowsOf(listFolder(set)),
  };
  const isNew = naming !== null && "kind" in naming;
  const rows = isNew
    ? withNew([top], naming.folder, naming.kind === "folder")
    : [top];

  const startNew = (kind: "file" | "folder") => {
    onDesk((now) => turnFolder(now, folder, true));
    setNaming({ folder, kind });
  };

  /** Puts a change in place, or says beside the name why it can't be. */
  const finish = (
    change: Change,
    after: (now: Desk, next: FileSet) => Desk,
  ) => {
    if (!change.ok) {
      setNaming(naming && { ...naming, problem: change.why });
      return;
    }
    setNaming(null);
    const next = change.set;
    onSet(next, (now) => after(now, next));
  };

  const name = (typed: string) => {
    if (!naming) return;
    if ("path" in naming) {
      const from = naming.path;
      const to = `${splitPath(from).folder}${typed}${from.endsWith("/") ? "/" : ""}`;
      finish(rename(set, from, typed), (now) => movedOn(now, from, to));
    } else if (naming.kind === "folder")
      finish(addFolder(set, naming.folder, typed), (now) =>
        turnFolder(
          pick(now, `${naming.folder}${typed}/`),
          `${naming.folder}${typed}/`,
          true,
        ),
      );
    else
      finish(addFile(set, naming.folder, typed), (now, next) =>
        openFile(now, next, naming.folder + typed),
      );
  };

  const stopPicking = () => {
    setIsPicking(false);
    setRefused("");
    toolsRef.current?.querySelector<HTMLElement>("[aria-expanded]")?.focus();
  };
  const add = (picture: string) => {
    const path = folder + picture;
    const there = fileAt(set, path);
    if (there && "picture" in there) {
      stopPicking();
      return onOpen(path);
    }
    const change = addPicture(set, folder, picture);
    if (!change.ok) return setRefused(change.why);
    stopPicking();
    onSet(change.set, (now) => openFile(now, change.set, path));
  };

  const isSure = asking === picked && !isTop;

  const putBack = (lesson: Lesson) => {
    if (asking !== BACK) return setAsking(BACK);
    setAsking(null);
    const change = putLessonBack(set, lesson);
    if (!change.ok) return setRefused(change.why);
    setRefused("");
    onPutBack();
    onSet(change.set, (now) => {
      const open = openFile(now, change.set, lesson.folder + lesson.open);
      // Loaded anew, so that its goals are looked at again.
      return { ...open, visits: loadAgain(open.visits) };
    });
  };

  return (
    <Drawer title="Files" icon={faFolderTree} className="splat-code-files">
      <div
        className="splat-code-tools"
        role="group"
        aria-label="Change files"
        ref={toolsRef}
      >
        <Button onClick={() => startNew("file")}>New file</Button>
        <Button onClick={() => startNew("folder")}>New folder</Button>
        {pictures.length ? (
          <Button
            className="splat-code-add-picture"
            aria-expanded={isPicking}
            onClick={() => (isPicking ? stopPicking() : setIsPicking(true))}
          >
            Add a picture
          </Button>
        ) : null}
        <Button disabled={isTop} onClick={() => setNaming({ path: picked })}>
          Rename
        </Button>
        <Button
          look={isSure ? "danger" : "plain"}
          disabled={isTop}
          onBlur={() => setAsking(null)}
          onClick={() => {
            if (!isSure) return setAsking(picked);
            setAsking(null);
            const left = remove(set, picked);
            onSet(left, (now) => deletedFrom(now, left));
          }}
        >
          {isSure ? "Sure? Delete" : "Delete"}
        </Button>
        {lesson ? (
          <Button
            className="splat-code-put-back"
            look={asking === BACK ? "danger" : "plain"}
            onBlur={() => setAsking(null)}
            onClick={() => putBack(lesson)}
          >
            {asking === BACK
              ? "Sure? Put them back"
              : "Put this lesson's files back"}
          </Button>
        ) : null}
      </div>
      <Says good={refused ? false : undefined}>
        {isSure
          ? goes(set, picked)
          : lesson && asking === BACK
            ? comesBack(lesson)
            : refused}
      </Says>
      {isPicking ? (
        <PicturePicker
          set={set}
          folder={folder}
          pictures={pictures}
          onPick={add}
          onClose={stopPicking}
        />
      ) : null}
      <div className="splat-code-tree">
        <Tree
          label="Files"
          items={rows}
          open={new Set([...desk.folders].map(idOf))}
          picked={idOf(picked)}
          naming={
            naming && {
              id: "path" in naming ? naming.path : NEW,
              problem: naming.problem,
            }
          }
          onTurn={(id, open) =>
            onDesk((now) => turnFolder(now, pathOf(id), open))
          }
          onPick={(id) => {
            const path = pathOf(id);
            setAsking(null);
            if (path === "" || path.endsWith("/"))
              onDesk((now) => pick(now, path));
            else onOpen(path);
          }}
          onName={(_, typed) => name(typed)}
          onStopNaming={() => setNaming(null)}
        />
      </div>
    </Drawer>
  );
}
