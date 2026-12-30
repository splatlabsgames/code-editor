/**
 * What an address in a child's page means. The files are a pretend site, and
 * its addresses work as a real site's do: capitals count, `../` goes up a
 * folder, and a folder's own address opens its `index.html`.
 */
import { fileAt, hasFolder, splitPath, type FileSet } from "./files";

const HOST = "my-site.example";
export const SITE = `https://${HOST}/`;

export type Place =
  | {
      kind: "file";
      path: string;
      /** What is after the path, with its mark: `?name=Sam`, or "". */
      query: string;
      /** The part of the page to show, with its mark: `#dogs`, or "". */
      part: string;
    }
  /** It would be in the files, and isn't. `path` is where. */
  | { kind: "missing"; path: string }
  /** On another site. Nothing here goes there. */
  | { kind: "real-site"; address: string }
  /** Not a place to go: an email address, or a script. */
  | { kind: "other" };

function whole(asked: string, from: string): URL | null {
  try {
    return new URL(asked, SITE + from);
  } catch {
    return null;
  }
}

function decoded(words: string) {
  try {
    return decodeURIComponent(words);
  } catch {
    // A % that means nothing. No file has one in its name, so it's missing.
    return words;
  }
}

/** The id that a `#part` of an address asks for. */
export const partId = (part: string) => decoded(part.slice(1));

/** What `asked` means, written in the file at `from`. */
export function findPlace(set: FileSet, from: string, asked: string): Place {
  const url = whole(asked, from);
  if (!url) return { kind: "other" };
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return { kind: "other" };
  if (url.host !== HOST) return { kind: "real-site", address: url.href };
  const typed = decoded(url.pathname.slice(1));
  // A server sends "pets" on to "pets/" when that is a folder.
  const folder = typed === "" || typed.endsWith("/") ? typed : `${typed}/`;
  const path =
    folder === typed || (!fileAt(set, typed) && hasFolder(set, folder))
      ? `${folder}index.html`
      : typed;
  return fileAt(set, path)
    ? { kind: "file", path, query: url.search, part: url.hash }
    : { kind: "missing", path };
}

/** A file's address as the pretend browser shows it. */
export const shownAddress = (path: string, query = "") =>
  `${HOST}/${path}${query}`;

/**
 * Says that a file isn't there, and what may be wrong: a capital letter, or
 * the wrong folder. Those are the two mistakes everyone makes.
 */
export function missingWords(set: FileSet, path: string): string {
  const { folder, name } = splitPath(path);
  const where = folder ? `in "${folder}"` : "in the top folder";
  const says = `There is no "${name}" ${where}.`;
  const small = path.toLowerCase();
  if (small !== path && fileAt(set, small))
    return `${says} It is "${splitPath(small).name}": capital letters count.`;
  const others = set.files.filter((file) => splitPath(file.path).name === name);
  if (others.length !== 1) return says;
  const other = splitPath(others[0]!.path).folder;
  return `${says} There is one ${other ? `in "${other}"` : "in the top folder"}.`;
}
