/**
 * A child's files, and the rules they keep. The names are the kind that work
 * on a real web server, so a site made here would work on one.
 *
 * Nothing here changes a set of files. Each change gives back a new one, or
 * says in a child's words why it can't be made.
 */

/** A page, a stylesheet or a script. */
export type WordsFile = { path: string; words: string };
/** A picture: the name of one in the set the page around the editor gives. */
export type PictureFile = { path: string; picture: string };
export type SiteFile = WordsFile | PictureFile;

/**
 * A file's path has no slash in front: `html/chapter-1/index.html`. A
 * folder's ends with one: `html/chapter-1/`. The top folder is "".
 */
export type FileSet = {
  files: readonly SiteFile[];
  /** Folders with nothing in them. Any other is there because of its files. */
  folders: readonly string[];
};

export type Change = { ok: true; set: FileSet } | { ok: false; why: string };

export const NO_FILES: FileSet = { files: [], folders: [] };

export const WORDS_ENDINGS = [".html", ".css", ".js"] as const;
export const PICTURE_ENDINGS = [
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".svg",
] as const;

export const LONGEST_NAME = 40;
/** Files, and folders with nothing in them. */
export const MOST_FILES = 200;
export const BIGGEST_FILE = 50 * 1024;
export const BIGGEST_SET = 1024 * 1024;
export const DEEPEST_FOLDER = 5;

const refused = (why: string): Change => ({ ok: false, why });

/** A path's own name, and the folder it is in. */
export function splitPath(path: string) {
  const at = path.lastIndexOf("/", path.length - 2) + 1;
  return { folder: path.slice(0, at), name: path.slice(at) };
}

const isFolder = (path: string) => path === "" || path.endsWith("/");

/** `.html` for `index.html`, and "" for a name with none. */
export function endingOf(path: string) {
  return /\.[^./]*$/.exec(path)?.[0] ?? "";
}

const oneOf = (list: readonly string[], value: string) => list.includes(value);
const isPictureName = (path: string) => oneOf(PICTURE_ENDINGS, endingOf(path));

/** The nearest name that could be used, or "" if there is nothing to go on. */
function plainName(typed: string) {
  return typed
    .normalize("NFKD")
    .replace(/\p{Mark}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function badLetters(typed: string, what: string) {
  if (/\s/.test(typed)) return `${what} can't have a space.`;
  if (/[A-Z]/.test(typed)) return `${what} has small letters only.`;
  if (/[^a-z0-9_-]/.test(typed))
    return `${what} can have small letters, numbers, - and _.`;
  return null;
}

const trying = (why: string, name: string) =>
  name ? `${why} Try "${name}".` : why;

/** Why a folder can't have this name, or null if it can. */
export function folderNameProblem(typed: string): string | null {
  if (!typed.trim()) return "Give the folder a name.";
  if (typed.length > LONGEST_NAME)
    return `A folder name has up to ${LONGEST_NAME} letters.`;
  const why = badLetters(typed, "A folder name");
  return why && trying(why, plainName(typed));
}

/** Why a file can't have this name, or null if it can. */
export function fileNameProblem(
  typed: string,
  endings: readonly string[] = WORDS_ENDINGS,
): string | null {
  if (!typed.trim()) return "Give the file a name.";
  if (typed.length > LONGEST_NAME)
    return `A file name has up to ${LONGEST_NAME} letters.`;
  const dot = typed.lastIndexOf(".");
  const name = dot < 0 ? typed : typed.slice(0, dot);
  const ending = dot < 0 ? "" : typed.slice(dot).trim().toLowerCase();
  const plain = plainName(name);
  if (!oneOf(endings, ending)) {
    const list = endings.map((one) => `"${one}"`);
    const last = list.pop();
    return trying(
      `A file name here ends in ${list.length ? `${list.join(", ")} or ${last}` : last}.`,
      plain && `${plain}${endings[0]}`,
    );
  }
  if (!name.trim()) return `Put a name in front of "${ending}".`;
  const why =
    badLetters(name, "A file name") ??
    badLetters(typed.slice(dot + 1), "A file name");
  return why && trying(why, plain && `${plain}${ending}`);
}

/** Why there can't be a folder with this path, or null if there can. */
function folderProblem(path: string): string | null {
  if (path === "") return null;
  if (!path.endsWith("/")) return "A folder's path ends with a slash.";
  const names = path.slice(0, -1).split("/");
  if (names.length > DEEPEST_FOLDER)
    return `Folders can go ${DEEPEST_FOLDER} deep, one inside another.`;
  for (const name of names) {
    const why = folderNameProblem(name);
    if (why) return why;
  }
  return null;
}

function fileProblem(file: SiteFile): string | null {
  const { folder, name } = splitPath(file.path);
  if ("words" in file)
    return folderProblem(folder) ?? fileNameProblem(name, WORDS_ENDINGS);
  if (fileNameProblem(file.picture, PICTURE_ENDINGS))
    return "There is no picture with that name.";
  return (
    folderProblem(folder) ?? fileNameProblem(name, [endingOf(file.picture)])
  );
}

const encoder = new TextEncoder();
const sizeOf = (file: SiteFile) =>
  "words" in file ? encoder.encode(file.words).length : 0;

/**
 * Words as they are kept: one kind of line end, and nothing a database can't
 * hold (an empty letter, or half of one).
 */
function cleanWords(words: string) {
  return words
    .replace(/\r\n?/g, "\n")
    .replaceAll("\0", "")
    .replace(/\p{Surrogate}/gu, "\ufffd");
}

/** Every folder there is, but the top one, in order. */
export function allFolders(set: FileSet): string[] {
  const folders = new Set<string>();
  const paths = [...set.folders, ...set.files.map((file) => file.path)];
  for (const path of paths)
    for (let at = path.indexOf("/"); at >= 0; at = path.indexOf("/", at + 1))
      folders.add(path.slice(0, at + 1));
  return [...folders].sort();
}

export function fileAt(set: FileSet, path: string): SiteFile | null {
  return set.files.find((file) => file.path === path) ?? null;
}

export function hasFolder(set: FileSet, folder: string) {
  return (
    folder === "" ||
    set.folders.some((path) => path.startsWith(folder)) ||
    set.files.some((file) => file.path.startsWith(folder))
  );
}

/** Every file in a folder, and in the folders inside it. */
export function filesIn(set: FileSet, folder: string): SiteFile[] {
  return set.files.filter((file) => file.path.startsWith(folder));
}

/** In order, and with a folder named only if nothing is in it. */
function tidy(files: readonly SiteFile[], folders: readonly string[]): FileSet {
  const named = [...new Set(folders)].filter(
    (folder) =>
      folder !== "" &&
      !files.some((file) => file.path.startsWith(folder)) &&
      !folders.some((other) => other !== folder && other.startsWith(folder)),
  );
  return {
    files: [...files].sort((a, b) => (a.path < b.path ? -1 : 1)),
    folders: named.sort(),
  };
}

/** The set, if it is not too much to keep. */
function within(set: FileSet): Change {
  if (set.files.length + set.folders.length > MOST_FILES)
    return refused(
      `There is room for ${MOST_FILES} files, and they are all used. Delete one you don't need.`,
    );
  if (set.files.reduce((size, file) => size + sizeOf(file), 0) > BIGGEST_SET)
    return refused("Your files are full. Delete one you don't need.");
  return { ok: true, set };
}

/** Puts a file in, over any that is there. */
function put(set: FileSet, file: SiteFile): Change {
  const why = fileProblem(file);
  if (why) return refused(why);
  const kept =
    "words" in file ? { ...file, words: cleanWords(file.words) } : file;
  if (sizeOf(kept) > BIGGEST_FILE)
    return refused(
      `A file can hold ${BIGGEST_FILE / 1024} KB, and this is more.`,
    );
  const others = set.files.filter((one) => one.path !== file.path);
  return within(tidy([...others, kept], set.folders));
}

/** Puts every one of these in, over any that is there, or none of them. */
export function putFiles(set: FileSet, files: readonly SiteFile[]): Change {
  let change: Change = { ok: true, set };
  for (const file of files) {
    change = put(change.set, file);
    if (!change.ok) return change;
  }
  return change;
}

const taken = (name: string) =>
  refused(`"${name.replace("/", "")}" is already in this folder.`);

/** Adds a page, a stylesheet or a script. Its ending says which it is. */
export function addFile(
  set: FileSet,
  folder: string,
  name: string,
  words = "",
): Change {
  const why = fileNameProblem(name);
  if (why) return refused(why);
  if (fileAt(set, folder + name)) return taken(name);
  return put(set, { path: folder + name, words });
}

/** Adds one of the pictures to a folder, under its own name or another. */
export function addPicture(
  set: FileSet,
  folder: string,
  picture: string,
  name = picture,
): Change {
  if (fileAt(set, folder + name)) return taken(name);
  return put(set, { path: folder + name, picture });
}

export function addFolder(set: FileSet, folder: string, name: string): Change {
  const why = folderNameProblem(name);
  if (why) return refused(why);
  const path = `${folder}${name}/`;
  const deep = folderProblem(path);
  if (deep) return refused(deep);
  if (hasFolder(set, path)) return taken(name);
  return within(tidy(set.files, [...set.folders, path]));
}

/** What is in a file now, as it is typed. */
export function writeFile(set: FileSet, path: string, words: string): Change {
  const file = fileAt(set, path);
  if (!file || !("words" in file)) return refused("That file isn't there.");
  return put(set, { path, words });
}

/** The set with a file or a folder at another path, and all that is in it. */
function repath(set: FileSet, from: string, to: string): Change {
  if (from === to) return { ok: true, set };
  if (
    !isFolder(from) ? !fileAt(set, from) : from === "" || !hasFolder(set, from)
  )
    return refused(`That ${isFolder(from) ? "folder" : "file"} isn't there.`);
  if (isFolder(from) ? hasFolder(set, to) : fileAt(set, to))
    return taken(splitPath(to).name);
  if (isFolder(from) && to.startsWith(from))
    return refused("A folder can't go inside itself.");
  const moved = (path: string) =>
    path === from || (isFolder(from) && path.startsWith(from))
      ? to + path.slice(from.length)
      : path;
  const files = set.files.map((file) => ({ ...file, path: moved(file.path) }));
  const folders = set.folders.map(moved);
  for (const file of files) {
    const why = fileProblem(file);
    if (why) return refused(why);
  }
  for (const folder of folders) {
    const why = folderProblem(folder);
    if (why) return refused(why);
  }
  // The folder it came out of stays, even with nothing left in it.
  return within(tidy(files, [...folders, splitPath(from).folder]));
}

/** Gives a file or a folder another name. A file stays the kind it is. */
export function rename(set: FileSet, path: string, name: string): Change {
  const { folder } = splitPath(path);
  if (isFolder(path)) {
    const why = folderNameProblem(name);
    return why ? refused(why) : repath(set, path, `${folder}${name}/`);
  }
  const why = fileNameProblem(
    name,
    isPictureName(path) ? [endingOf(path)] : WORDS_ENDINGS,
  );
  return why ? refused(why) : repath(set, path, folder + name);
}

/** Puts a file or a folder in another folder. */
export function move(set: FileSet, path: string, folder: string): Change {
  if (!hasFolder(set, folder)) return refused("That folder isn't there.");
  return repath(set, path, folder + splitPath(path).name);
}

/** Takes out a file, or a folder and everything in it. */
export function remove(set: FileSet, path: string): FileSet {
  const stays = (one: string) =>
    isFolder(path) ? !one.startsWith(path) : one !== path;
  const files = set.files.filter((file) => stays(file.path));
  const folders = set.folders.filter(stays);
  if (
    files.length === set.files.length &&
    folders.length === set.folders.length
  )
    return set;
  return tidy(files, [...folders, splitPath(path).folder]);
}

const listIn = (data: unknown, key: string): unknown[] => {
  const list =
    typeof data === "object" && data
      ? (data as Record<string, unknown>)[key]
      : null;
  return Array.isArray(list) ? list : [];
};

function readFile(data: unknown): SiteFile | null {
  if (typeof data !== "object" || !data) return null;
  const { path, words, picture } = data as Record<string, unknown>;
  if (typeof path !== "string") return null;
  if (typeof words === "string") return { path, words };
  return typeof picture === "string" ? { path, picture } : null;
}

/**
 * Makes a set of files out of anything at all: what a browser kept, or what
 * one sent. Whatever breaks a rule is left out, and the set that comes back
 * keeps them all. Of two files with one path, the first is kept.
 */
export function readFiles(data: unknown): FileSet {
  const files = new Map<string, SiteFile>();
  let room = BIGGEST_SET;
  for (const one of listIn(data, "files")) {
    if (files.size === MOST_FILES) break;
    const file = readFile(one);
    if (!file || files.has(file.path) || fileProblem(file)) continue;
    const kept =
      "words" in file ? { ...file, words: cleanWords(file.words) } : file;
    const size = sizeOf(kept);
    if (size > BIGGEST_FILE || size > room) continue;
    room -= size;
    files.set(kept.path, kept);
  }
  const folders = listIn(data, "folders")
    .slice(0, MOST_FILES)
    .filter(
      (folder): folder is string =>
        typeof folder === "string" && !folderProblem(folder),
    );
  const set = tidy([...files.values()], folders);
  return {
    files: set.files,
    folders: set.folders.slice(0, MOST_FILES - set.files.length),
  };
}
