/**
 * Reads the tags in a page of HTML, the way a browser does where it matters:
 * what is inside a comment, a script or a title is not a tag. It is for
 * finding things in a page, not for making one safe. The closed frame does
 * that, whatever this makes of the page.
 */

export type HtmlAttribute = {
  /** In small letters. */
  name: string;
  value: string;
  /** Where it is in the page, from its name to the end of its value. */
  start: number;
  end: number;
};

export type HtmlTag = {
  /** In small letters. */
  name: string;
  /** It ends an element: `</p>`. */
  closing: boolean;
  attributes: HtmlAttribute[];
  start: number;
  end: number;
};

/** What is inside these is words, whatever it looks like. */
const WORDS_INSIDE = [
  "script",
  "style",
  "textarea",
  "title",
  "iframe",
  "noembed",
  "noframes",
  "xmp",
];
/** And in these, `&amp;` stands for itself. */
const CODE_INSIDE = ["script", "style"];

/** These never have anything inside, so they have no closing tag. */
const EMPTY = [
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
];

const SIGNS: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
};

/** `Tom &amp; Jerry` as it is read: the signs everyone uses, and numbers. */
function readSigns(words: string) {
  return words.replace(
    /&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|(amp|lt|gt|quot|apos|nbsp));/gi,
    (all, hex?: string, number?: string, sign?: string) => {
      if (sign) return SIGNS[sign.toLowerCase()]!;
      const code = hex ? parseInt(hex, 16) : Number(number);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
    },
  );
}

/** Words as they go inside a tag's double quotes, or between tags. */
export const asHtml = (words: string) =>
  words
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");

/** One attribute, from where the last one ended. */
const ATTRIBUTE =
  /[\s/]*([^\s/>][^\s/>=]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>][^\s>]*)))?/y;

/** The tag that starts at `start`, or null if its end never comes. */
function readTag(html: string, start: number): HtmlTag | null {
  const named = /<(\/?)([a-z][^\s/>]*)/iy;
  named.lastIndex = start;
  const [, slash, name] = named.exec(html)!;
  const attributes: HtmlAttribute[] = [];
  let at = named.lastIndex;
  for (;;) {
    ATTRIBUTE.lastIndex = at;
    const found = ATTRIBUTE.exec(html);
    if (!found || found[1]!.startsWith("=")) break;
    const [all, typed, ...values] = found;
    const attribute = typed!.toLowerCase();
    const end = ATTRIBUTE.lastIndex;
    // The first of two with one name is the one that counts.
    if (!attributes.some((one) => one.name === attribute))
      attributes.push({
        name: attribute,
        value: readSigns(values.find((value) => value !== undefined) ?? ""),
        start: at + all.search(/[^\s/]/),
        end,
      });
    at = end;
  }
  // A quote that never closes takes in the rest of the page.
  if (/^\s*=\s*["']/.test(html.slice(at, at + 100))) return null;
  const end = html.indexOf(">", at);
  if (end < 0) return null;
  return {
    name: name!.toLowerCase(),
    closing: slash === "/",
    attributes,
    start,
    end: end + 1,
  };
}

/** Where a comment, or anything else that starts `<!`, `<?` or `</`, ends. */
function pastOther(html: string, start: number) {
  const [close, from] = html.startsWith("<!--", start)
    ? ["-->", start + 2]
    : [">", start];
  const end = html.indexOf(close, from);
  return end < 0 ? html.length : end + close.length;
}

/** Each tag and each run of words between two, in order. */
function readPieces(html: string): (HtmlTag | string)[] {
  const pieces: (HtmlTag | string)[] = [];
  const mark = /<(?=[a-z/!?])/gi;
  let at = 0;
  const words = (to: number, code = false) => {
    if (to > at)
      pieces.push(code ? html.slice(at, to) : readSigns(html.slice(at, to)));
  };
  while (at < html.length) {
    mark.lastIndex = at;
    const start = mark.exec(html)?.index ?? html.length;
    words(start);
    at = start;
    if (start === html.length) break;
    if (!/^<\/?[a-z]/i.test(html.slice(start, start + 3))) {
      at = pastOther(html, start);
      continue;
    }
    const tag = readTag(html, start);
    if (!tag) break;
    pieces.push(tag);
    at = tag.end;
    if (tag.closing || !WORDS_INSIDE.includes(tag.name)) continue;
    const close = new RegExp(`</${tag.name}(?=[\\s/>])`, "gi");
    close.lastIndex = at;
    const end = close.exec(html)?.index ?? html.length;
    words(end, CODE_INSIDE.includes(tag.name));
    at = end;
  }
  return pieces;
}

/** Every tag in a page, in order. */
export function readTags(html: string): HtmlTag[] {
  return readPieces(html).filter((piece) => typeof piece !== "string");
}

/**
 * Whether every tag that is opened is closed, and in the right order. A
 * browser puts in what is missing, so a page can look right without it. A
 * page with no tags has closed none.
 */
export function closesAll(html: string): boolean {
  const open: string[] = [];
  const tags = readTags(html);
  for (const { name, closing } of tags) {
    if (!closing && !EMPTY.includes(name)) open.push(name);
    if (closing && open.pop() !== name) return false;
  }
  return tags.length > 0 && open.length === 0;
}

/** Whether a page starts by saying it is HTML, in the way of today. */
export const hasDoctype = (html: string) =>
  /^\s*<!doctype\s+html\s*>/i.test(html);

export function attributeOf(
  { attributes }: Pick<HtmlTag, "attributes">,
  name: string,
): string | null {
  return attributes.find((one) => one.name === name)?.value ?? null;
}

export type HtmlElement = {
  name: string;
  attributes: HtmlAttribute[];
  /** The element it is in, or null. */
  inside: HtmlElement | null;
  /** The words in it, and in everything inside it. */
  text: string;
};

const BLOCKS =
  "address article aside blockquote div dl fieldset figure footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul".split(
    " ",
  );
const TABLE_PARTS = ["thead", "tbody", "tfoot"];

/**
 * The closing tags a browser puts in for you. When one of `starts` begins,
 * any of `ends` that is still open is over, unless one of `within` is
 * between them.
 */
const ENDED_BY = [
  { starts: BLOCKS, ends: ["p"], within: ["button", "td", "th"] },
  { starts: ["li"], ends: ["li"], within: ["ul", "ol"] },
  { starts: ["dt", "dd"], ends: ["dt", "dd"], within: ["dl"] },
  { starts: ["option"], ends: ["option"], within: ["select"] },
  { starts: ["td", "th"], ends: ["td", "th"], within: ["table"] },
  { starts: ["tr"], ends: ["tr"], within: ["table"] },
  { starts: TABLE_PARTS, ends: TABLE_PARTS, within: ["table"] },
];

/** Where the last open element with one of these names is, or -1. */
function lastOpen(open: readonly HtmlElement[], names: readonly string[]) {
  for (let at = open.length - 1; at >= 0; at--)
    if (names.includes(open[at]!.name)) return at;
  return -1;
}

/** Every element in a page, in order, and what each is in. */
export function readElements(html: string): HtmlElement[] {
  const elements: (HtmlElement & { from: number; to: number })[] = [];
  const open: typeof elements = [];
  let said = "";
  const endFrom = (at: number) => {
    for (const element of open.splice(at)) element.to = said.length;
  };
  for (const piece of readPieces(html)) {
    const last = open.at(-1);
    if (typeof piece === "string") {
      if (!last || !CODE_INSIDE.includes(last.name)) said += piece;
      continue;
    }
    if (piece.closing) {
      const at = lastOpen(open, [piece.name]);
      if (at >= 0) endFrom(at);
      continue;
    }
    for (const { starts, ends, within } of ENDED_BY) {
      if (!starts.includes(piece.name)) continue;
      const at = lastOpen(open, [...ends, ...within]);
      if (at >= 0 && ends.includes(open[at]!.name)) endFrom(at);
    }
    const element = {
      name: piece.name,
      attributes: piece.attributes,
      inside: open.at(-1) ?? null,
      text: "",
      from: said.length,
      to: said.length,
    };
    elements.push(element);
    if (!EMPTY.includes(piece.name)) open.push(element);
  }
  endFrom(0);
  return elements.map((element) =>
    Object.assign(element, { text: said.slice(element.from, element.to) }),
  );
}
