/**
 * Joins a page to its files. A closed frame has no address and no network, so
 * a page in one can't fetch its own stylesheet. The words of its stylesheets
 * and scripts are put in the page before it goes in the frame, and its
 * pictures get their real addresses.
 *
 * A script goes in as a `data:` address with the whole script in it. Safari
 * won't say which line of a page's own script a mistake is on, and it will
 * for one with an address. The browser also still runs each script when it
 * should: a `defer` one waits, and they keep their order.
 */
import { findPlace, missingWords } from "./addresses";
import { endingOf, fileAt, splitPath, type FileSet } from "./files";
import {
  asHtml,
  attributeOf,
  readElements,
  readTags,
  type HtmlAttribute,
  type HtmlTag,
} from "./html";
import { SCRIPT_START } from "./names";
import { guardLoops } from "./script";

/** A picture a child can use. */
export type SitePicture = {
  /** A file name, such as `cat.png`. */
  name: string;
  /** Where it is: the whole address, or a `data:` one. */
  address: string;
  /** What is in it, in a few words. */
  words: string;
};

/** Something the page asks for and doesn't get. */
export type NotJoined = {
  /** The file that asks for it. */
  by: string;
  /** The address, as it was typed. */
  asked: string;
  /** Why, in a child's words. */
  why: string;
};

export type JoinedPage = {
  /** For `closedFrame`. */
  html: string;
  missing: NotJoined[];
  /** Something in it only works in a run. */
  hasScripts: boolean;
  /**
   * The real address of each picture in the files, by its path. A script may
   * ask for any of them.
   */
  pictures: Record<string, string>;
};

const wordsAt = (set: FileSet, path: string) => {
  const file = fileAt(set, path);
  return file && "words" in file ? file.words : null;
};

/** Every address in CSS, but not one in a comment. */
const CSS_ADDRESS =
  /\/\*[\s\S]*?(?:\*\/|$)|url\(\s*(?:"([^"\n]*)"|'([^'\n]*)'|([^\s"'()]+))\s*\)/gi;

/** Gets what a page asks for, and lists what can't be had. */
function joiner(set: FileSet, pictures: readonly SitePicture[]) {
  const missing: NotJoined[] = [];
  const found = { scripts: false };

  function miss(by: string, asked: string, why: string) {
    if (!missing.some((one) => one.by === by && one.asked === asked))
      missing.push({ by, asked, why });
    return null;
  }

  /** The path of what `by` asks for. */
  function find(by: string, asked: string): string | null {
    const place = findPlace(set, by, asked);
    switch (place.kind) {
      case "file":
        return place.path;
      case "missing":
        return miss(by, asked, missingWords(set, place.path));
      case "real-site":
        return miss(by, asked, "That is on a real site. Use your own files.");
      case "other":
        return null;
    }
  }

  /** The words of the stylesheet or script that `by` asks for. */
  function code(by: string, asked: string, ending: ".css" | ".js") {
    const path = find(by, asked);
    if (path === null) return null;
    const words = endingOf(path) === ending ? wordsAt(set, path) : null;
    if (words === null)
      return miss(by, asked, `This needs a file that ends in "${ending}".`);
    return { path, words };
  }

  /** The real address of the picture that `by` asks for. */
  function picture(by: string, asked: string) {
    const path = find(by, asked);
    if (path === null) return null;
    const file = fileAt(set, path)!;
    if (!("picture" in file))
      return miss(by, asked, "This needs a picture, and that isn't one.");
    const found = pictures.find((one) => one.name === file.picture);
    return found?.address ?? miss(by, asked, "That picture is gone.");
  }

  /** CSS with the real addresses of its pictures. */
  function css(by: string, words: string) {
    return words.replace(
      CSS_ADDRESS,
      (all, double?: string, single?: string, plain?: string) => {
        const asked = double ?? single ?? plain;
        const address = asked ? picture(by, asked) : null;
        return address ? `url("${address}")` : all;
      },
    );
  }

  return { missing, found, code, picture, css };
}

type Joiner = ReturnType<typeof joiner>;

/** CSS with nothing in it that would end its tag. */
const inStyle = (words: string) => words.replace(/<\/(?=style)/gi, "<\\/");

/** A script as an address, with the name of the file it is from. */
const scriptAddress = (path: string, words: string) =>
  `${SCRIPT_START}${encodeURIComponent(path)},${encodeURIComponent(words)}`;

/**
 * The file that a browser means by the address of a script, so a mistake can
 * be put as "script.js, line 4". The line the browser gives is the file's
 * own. Null for one that isn't from a file.
 */
export function scriptFile(address: string): string | null {
  if (!address.startsWith(SCRIPT_START)) return null;
  const name = /^[\w%.-]+(?=,)/.exec(address.slice(SCRIPT_START.length))?.[0];
  return name ? name.replaceAll("%2F", "/") : null;
}

const rels = (tag: HtmlTag) =>
  (attributeOf(tag, "rel") ?? "").toLowerCase().split(/\s+/);

const isStylesheet = (tag: HtmlTag) =>
  tag.name === "link" &&
  rels(tag).includes("stylesheet") &&
  !rels(tag).includes("alternate");

const LINK_ONLY = ["rel", "href", "type", "integrity", "crossorigin"];
const FILE_ONLY = ["src", "integrity", "crossorigin"];
/** These mean nothing on a script that is in the page itself. */
const NOT_INLINE = ["defer", "async"];

/** The kinds of script a browser runs. Any other is words for a script. */
const RUNS = ["", "module", "text/javascript", "application/javascript"];

/** How the address of a link that is a script starts. */
const SCRIPT_LINK = /^\s*javascript:/i;

const linesIn = (words: string) => words.split("\n").length - 1;

function joinHtml(joining: Joiner, path: string, html: string): string {
  const pieces: string[] = [];
  let at = 0;
  /** Puts `words` in place of the page's own, from `start` to `end`. */
  const swap = (start: number, end: number, words: string) => {
    pieces.push(html.slice(at, start), words);
    at = end;
  };

  /** A script in an attribute, which can have a loop as any other can. */
  function inTag(words: string, start: number) {
    joining.found.scripts = true;
    // The lines before it are there only while its loops are given theirs.
    const before = linesIn(html.slice(0, start));
    return guardLoops("\n".repeat(before) + words, path).slice(before);
  }

  function scriptLink(address: string, start: number) {
    const typed = address.replace(SCRIPT_LINK, "");
    let words = typed;
    try {
      words = decodeURIComponent(typed);
    } catch {
      // A "%" that is only a "%".
    }
    const guarded = inTag(words, start);
    return guarded === words
      ? address
      : `javascript:${encodeURIComponent(guarded)}`;
  }

  /** What an attribute has to say in the frame. */
  function realValue(tag: HtmlTag, { name, value, start }: HtmlAttribute) {
    if (/^on[a-z]+$/.test(name)) return inTag(value, start);
    if (name === "href" && SCRIPT_LINK.test(value))
      return scriptLink(value, start);
    if (name === "style") return joining.css(path, value);
    if (name === "src" && tag.name === "img")
      return joining.picture(path, value) ?? value;
    return value;
  }

  /** An attribute as it was typed, or with what it has to say instead. */
  function realAttribute(tag: HtmlTag, one: HtmlAttribute) {
    const real = realValue(tag, one);
    return real === one.value
      ? html.slice(one.start, one.end)
      : `${one.name}="${asHtml(real)}"`;
  }

  /** A tag's own attributes, without the ones named. */
  const kept = (tag: HtmlTag, without: readonly string[]) =>
    tag.attributes
      .filter((one) => !without.includes(one.name))
      .map((one) => ` ${realAttribute(tag, one)}`)
      .join("");

  /** For a tag that stays as it is. */
  function attributes(tag: HtmlTag) {
    for (const one of tag.attributes)
      swap(one.start, one.end, realAttribute(tag, one));
  }

  function stylesheet(tag: HtmlTag) {
    const asked = attributeOf(tag, "href");
    const file = asked && joining.code(path, asked, ".css");
    if (!file) return attributes(tag);
    const words = inStyle(joining.css(file.path, file.words));
    const start = `<style${kept(tag, LINK_ONLY)}>`;
    swap(tag.start, tag.end, `${start}${words}</style>`);
  }

  function script(tag: HtmlTag, close: HtmlTag) {
    const type = (attributeOf(tag, "type") ?? "").trim().toLowerCase();
    if (!RUNS.includes(type)) return;
    const asked = attributeOf(tag, "src");
    const words = html.slice(tag.end, close.start);
    if (asked === null && !words.trim()) return;
    // Lines with nothing on them put a page's own script on its own lines.
    const file =
      asked === null
        ? { path, words: "\n".repeat(linesIn(html.slice(0, tag.end))) + words }
        : joining.code(path, asked, ".js");
    // It may have something to do when it doesn't load.
    if (!file) return attributes(tag);
    joining.found.scripts = true;
    const without = asked === null ? [...FILE_ONLY, ...NOT_INLINE] : FILE_ONLY;
    // Firefox says what a mistake is only with "crossorigin".
    const start = `<script${kept(tag, without)} crossorigin`;
    // Each loop counts its turns, so one that never ends can be stopped.
    const address = scriptAddress(file.path, guardLoops(file.words, file.path));
    swap(tag.start, close.end, `${start} src="${address}"></script>`);
  }

  const tags = readTags(html);
  tags.forEach((tag, index) => {
    if (tag.closing) return;
    const next = tags[index + 1];
    if (isStylesheet(tag)) stylesheet(tag);
    // One that is never closed doesn't run, on a real site or here.
    else if (tag.name === "script" && next) script(tag, next);
    else attributes(tag);
    if (tag.name === "style") {
      const end = next?.start ?? html.length;
      swap(tag.end, end, joining.css(path, html.slice(tag.end, end)));
    }
  });
  return pieces.join("") + html.slice(at);
}

function pictureAddresses(set: FileSet, pictures: readonly SitePicture[]) {
  const real = new Map(pictures.map((one) => [one.name, one.address]));
  return Object.fromEntries(
    set.files.flatMap((file) => {
      const address = "picture" in file && real.get(file.picture);
      return address ? [[file.path, address]] : [];
    }),
  );
}

/** What a browser shows when it is sent to a file that isn't a page. */
function plainFile(joining: Joiner, set: FileSet, path: string): string {
  const words = wordsAt(set, path);
  if (words !== null) return `<pre>${asHtml(words)}</pre>`;
  const address = fileAt(set, path) && joining.picture(path, `/${path}`);
  return address ? `<img src="${asHtml(address)}" alt="">` : "";
}

/**
 * The file at `path`, joined to the files it asks for and ready for a closed
 * frame. A file that isn't a page is shown as a browser shows one.
 */
export function joinPage(
  set: FileSet,
  path: string,
  pictures: readonly SitePicture[] = [],
): JoinedPage {
  const joining = joiner(set, pictures);
  const page = endingOf(path) === ".html" ? wordsAt(set, path) : null;
  const html =
    page === null
      ? plainFile(joining, set, path)
      : joinHtml(joining, path, page);
  return {
    html,
    missing: joining.missing,
    hasScripts: joining.found.scripts,
    pictures: pictureAddresses(set, pictures),
  };
}

/** The paths of the stylesheets that the page at `path` asks for and gets. */
export function sheetsOf(set: FileSet, path: string): string[] {
  const page = endingOf(path) === ".html" ? wordsAt(set, path) : null;
  return readTags(page ?? "").flatMap((tag) => {
    const asked =
      tag.closing || !isStylesheet(tag) ? null : attributeOf(tag, "href");
    const place = asked === null ? null : findPlace(set, path, asked);
    return place?.kind === "file" &&
      endingOf(place.path) === ".css" &&
      wordsAt(set, place.path) !== null
      ? [place.path]
      : [];
  });
}

/** What a browser's tab says for a file: a page's title, or its address. */
export function tabTitle(set: FileSet, path: string): string {
  const words = endingOf(path) === ".html" ? wordsAt(set, path) : null;
  const title = words
    ? readElements(words).find((one) => one.name === "title")?.text
    : null;
  return title?.trim().replace(/\s+/g, " ") || splitPath(path).name;
}
