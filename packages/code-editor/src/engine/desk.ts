/**
 * What is out on the desk: the tabs that are open, the file in the code box,
 * where the pretend browser is, and what is picked and open in the list of
 * files. Each change gives back a new desk.
 */
import {
  allFolders,
  endingOf,
  fileAt,
  filesIn,
  hasFolder,
  splitPath,
  type FileSet,
} from "./files";
import {
  moveVisits,
  NO_VISITS,
  pathNow,
  startRun,
  visitFile,
  type Visits,
} from "./visits";

export type Desk = {
  /** The paths of the open files, in the order of their tabs. */
  tabs: readonly string[];
  /** The one in the code box. */
  current: string | null;
  /** Where the pretend browser is, and has been. */
  visits: Visits;
  /** The folders that are open in the list of files. */
  folders: ReadonlySet<string>;
  /** The file or folder that is picked there. The top folder is "". */
  picked: string;
  /** What to do is in front of the code box, if there is anything to do. */
  todo: boolean;
};

/** What is done to a desk. Two in a row both count. */
export type DeskChange = (desk: Desk) => Desk;

const EMPTY: Desk = {
  tabs: [],
  current: null,
  visits: NO_VISITS,
  folders: new Set([""]),
  picked: "",
  todo: true,
};

const isPage = (path: string) => endingOf(path) === ".html";

/** Every folder that a path is in, with the top one. */
function foldersOver(path: string) {
  const over = [""];
  for (let at = path.indexOf("/"); at >= 0; at = path.indexOf("/", at + 1))
    if (at < path.length - 1) over.push(path.slice(0, at + 1));
  return over;
}

/** Picks a file or a folder, and opens the folders it is in. */
export function pick(desk: Desk, path: string): Desk {
  return {
    ...desk,
    folders: new Set([...desk.folders, ...foldersOver(path)]),
    picked: path,
  };
}

export function turnFolder(desk: Desk, folder: string, open: boolean): Desk {
  const folders = new Set(desk.folders);
  if (open) folders.add(folder);
  else folders.delete(folder);
  return { ...desk, folders };
}

/** The path of the page that shows, if its file is there. */
function shownPage(desk: Desk, set: FileSet) {
  const path = pathNow(desk.visits);
  return path !== null && fileAt(set, path) ? path : null;
}

/**
 * Shows the page that goes with a file: itself, if it is one. A stylesheet or
 * a script goes with the page in its own folder, or with the page there now.
 */
function showFor(desk: Desk, set: FileSet, path: string): Desk {
  const { folder } = splitPath(path);
  const now = shownPage(desk, set);
  const beside = `${folder}index.html`;
  const page = isPage(path)
    ? path
    : (now === null || splitPath(now).folder !== folder) && fileAt(set, beside)
      ? beside
      : now;
  return page === null
    ? desk
    : { ...desk, visits: visitFile(desk.visits, page) };
}

/**
 * A file was typed in. A page that is typed in shows. For another file, the
 * page that shows may use it from any folder, so it stays.
 */
export function typedIn(desk: Desk, set: FileSet, path: string): Desk {
  return isPage(path) || shownPage(desk, set) === null
    ? showFor(desk, set, path)
    : desk;
}

/** Opens a file in the code box. */
export function openFile(desk: Desk, set: FileSet, path: string): Desk {
  return {
    ...pick(showFor(desk, set, path), path),
    tabs: desk.tabs.includes(path) ? desk.tabs : [...desk.tabs, path],
    current: path,
    todo: false,
  };
}

/** Brings what to do to the front of the code box. */
export const showTodo = (desk: Desk): Desk => ({ ...desk, todo: true });

/** Runs the page that shows, or the one for what is in the code box. */
export function runPage(desk: Desk, set: FileSet): Desk {
  const shown =
    desk.current !== null && shownPage(desk, set) === null
      ? showFor(desk, set, desk.current)
      : desk;
  return { ...shown, visits: startRun(shown.visits, set) };
}

/** What the code box shows once these are the tabs that are left. */
function currentIn(desk: Desk, left: readonly string[]) {
  if (desk.current === null || left.includes(desk.current)) return desk.current;
  const at = desk.tabs.indexOf(desk.current);
  const next = desk.tabs.slice(at).find((tab) => left.includes(tab));
  return next ?? left.at(-1) ?? null;
}

/** Closes a tab. The next one along opens, or the last. */
export function closeTab(desk: Desk, set: FileSet, path: string): Desk {
  const tabs = desk.tabs.filter((tab) => tab !== path);
  const current = currentIn(desk, tabs);
  const closed = { ...desk, tabs, current };
  return current === null || current === desk.current
    ? closed
    : { ...openFile(closed, set, current), todo: desk.todo };
}

/** A file or a folder has a new path, and so has all that is in it. */
export function movedOn(desk: Desk, from: string, to: string): Desk {
  const moved = (path: string) =>
    path === from || (from.endsWith("/") && path.startsWith(from))
      ? to + path.slice(from.length)
      : path;
  return {
    tabs: desk.tabs.map(moved),
    current: desk.current && moved(desk.current),
    visits: moveVisits(desk.visits, moved),
    folders: new Set([...desk.folders].map(moved)),
    picked: moved(desk.picked),
    todo: desk.todo,
  };
}

/** The desk with nothing on it that isn't in the files any more. */
export function clearDesk(desk: Desk, set: FileSet): Desk {
  const here = (path: string) => fileAt(set, path) !== null;
  const tabs = desk.tabs.filter(here);
  const isThere =
    desk.picked === "" || desk.picked.endsWith("/")
      ? hasFolder(set, desk.picked)
      : here(desk.picked);
  const { folder } = splitPath(desk.picked);
  const current = currentIn(desk, tabs);
  return {
    ...desk,
    tabs,
    current,
    picked: isThere ? desk.picked : hasFolder(set, folder) ? folder : "",
  };
}

/**
 * A file or a folder was deleted. If the page that shows went with it, the
 * page for what is left in the code box takes its place.
 */
export function deletedFrom(desk: Desk, set: FileSet): Desk {
  const left = clearDesk(desk, set);
  const path = pathNow(left.visits);
  if (path === null || fileAt(set, path)) return left;
  return left.current === null
    ? { ...left, visits: NO_VISITS }
    : showFor(left, set, left.current);
}

/**
 * A desk with one file on it: this one, if it is there. If not, the first
 * `index.html` in its folder, or in any, or the first file. What to do is in
 * front of it.
 */
export function startDesk(set: FileSet, path = ""): Desk {
  const beside = path ? filesIn(set, splitPath(path).folder) : [];
  const files = beside.length ? beside : set.files;
  const first =
    fileAt(set, path) ??
    files.find((file) => splitPath(file.path).name === "index.html") ??
    files[0];
  return first ? showTodo(openFile(EMPTY, set, first.path)) : EMPTY;
}

/** A file, or a folder and what is in it, for a list of files. */
export type Listed = { path: string; name: string; inside?: Listed[] };

/** What is in a folder: the folders first, then the files. */
export function listFolder(set: FileSet, folder = ""): Listed[] {
  const inThis = (path: string) => splitPath(path).folder === folder;
  return [
    ...allFolders(set)
      .filter(inThis)
      .map((path) => ({
        path,
        name: splitPath(path).name.slice(0, -1),
        inside: listFolder(set, path),
      })),
    ...set.files
      .filter((file) => inThis(file.path))
      .map(({ path }) => ({ path, name: splitPath(path).name })),
  ];
}
