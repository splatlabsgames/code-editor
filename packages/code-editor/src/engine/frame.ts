/**
 * The closed frame a child's page runs in. The page can't reach the page
 * around it, or the network. `example/proof` tries to get out of it.
 *
 * It is a frame inside a frame. One is not enough: a page's own rule can stop
 * it loading things, but not going to another address, with whatever it wants
 * to tell that address on the end. The rule of the frame around it can.
 */
import { SITE } from "./addresses";
import { HELPER, KEEPER } from "./helper";
import { scriptFile } from "./join";
import { guardLoops } from "./script";

/**
 * `typing`: the page shows, and none of its scripts run.
 * `running`: its scripts run.
 * `printing`: none run, and the page can be printed.
 */
export type FrameMode = "typing" | "running" | "printing";

export type ClosedFrame = {
  /** The frame's `sandbox`. */
  sandbox: string;
  /** The frame's `srcdoc`. */
  srcdoc: string;
};

/**
 * Never `allow-same-origin`: with it, a page could read the site's cookies
 * and take its own frame off. Forms are allowed so the helper hears of them
 * (a frame that may not send one never says that it tried), and
 * `form-action` stops them being sent. Only the print frame may open a
 * window of the browser's own, and no script of the page's runs there.
 */
const SANDBOX: Record<FrameMode, string> = {
  typing: "allow-scripts allow-forms",
  running: "allow-scripts allow-forms",
  printing: "allow-scripts allow-modals",
};

/** A code used once, or a frame's id: nothing that could end a quote. */
const PLAIN = /^[\w-]{8,}$/;
/** An address that can stand in the rule as it is. */
const PICTURE = /^(?:https?:\/\/|data:image\/)[^\s;,'"<>]+/;

function pictureSources(pictures: readonly string[]): string {
  const sources = pictures.map((address) => {
    if (!PICTURE.test(address))
      throw new Error(`Not a whole address of a picture: ${address}`);
    return address.startsWith("data:") ? "data:" : address.split(/[?#]/)[0]!;
  });
  const bad = sources.find((source) => /[\s;,'"<>]/.test(source));
  if (bad) throw new Error(`Not a plain address of a picture: ${bad}`);
  return [...new Set(sources)].join(" ") || "'none'";
}

function rule(mode: FrameMode, code: string, pictures: readonly string[]) {
  return [
    "default-src 'none'",
    `script-src ${mode === "running" ? "'unsafe-inline' data:" : `'nonce-${code}'`}`,
    // A worker is let in by the rule for scripts, unless it has its own.
    "worker-src 'none'",
    "style-src 'unsafe-inline'",
    `img-src ${pictureSources(pictures)}`,
    "frame-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join("; ");
}

const quoted = (words: string) =>
  words.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

/**
 * A page of HTML, closed in. What the page says never has to be read or
 * cleaned: the rule and the helper come before all of it.
 */
export function closedFrame(
  html: string,
  {
    mode,
    id,
    code,
    pictures = [],
    site = { page: "", pictures: {} },
  }: {
    mode: FrameMode;
    /** Tells this frame's messages from another's. New for each frame. */
    id: string;
    /** Lets the helper's script run and no other. New for each frame. */
    code: string;
    /** The whole address of every picture the page may show. */
    pictures?: readonly string[];
    /**
     * For a page that runs: its own path, and the address of each picture in
     * the files by its path (`joinPage`). Its scripts can then change one.
     */
    site?: { page: string; pictures: Record<string, string> };
  },
): ClosedFrame {
  if (!PLAIN.test(id) || !PLAIN.test(code))
    throw new Error("A frame's id and code are 8 or more plain letters.");
  const start = `<!doctype html><meta http-equiv="Content-Security-Policy" content="${rule(mode, code, pictures)}">`;
  const colors =
    mode === "printing"
      ? "<style>*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}</style>"
      : "";
  const script = (words: string) => `<script nonce="${code}">${words}</script>`;
  const own = (words: string) => words.replaceAll("ID", `"${id}"`);
  // With no "<", nothing in it can end the script.
  const files = JSON.stringify({ home: SITE, ...site }).replaceAll(
    "<",
    "\\u003c",
  );
  const helper = own(HELPER).replace("FILES", () => files);
  const page = `${start}${script(helper)}${colors}${html}`;
  const sandbox = SANDBOX[mode];
  return {
    sandbox,
    srcdoc: `${start}<style>html,body{height:100%;margin:0}iframe{border:0;display:block;height:100%;width:100%}</style><iframe title="Page" sandbox="${sandbox}" srcdoc="${quoted(page)}"></iframe>${script(own(KEEPER))}`,
  };
}

/**
 * The window of the page inside a closed frame, or null while there is none:
 * a script that never ends can stop it from ever being there, and asking for
 * it then is an error.
 */
export function framedPage(frame: HTMLIFrameElement): Window | null {
  try {
    return frame.contentWindow?.[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * What to post to a page to ask its helper for something. `here` asks only
 * for an answer: a page whose script never ends doesn't give one.
 */
export function frameAsk(id: string, ask: "copy" | "print" | "here") {
  return { splatFrame: id, ask };
}

/**
 * Something to look at in the page as it is drawn. `on` and `press` are what
 * a rule in CSS would say, and mean the first that fits.
 */
export type Look =
  /** A style: what it is, what it is with no rule, what `value` comes to. */
  | { on: string; style: string; value: string; all?: true }
  /**
   * After each press on `press`: the words of `on`, or whether it has the
   * class `klass`, or where it is. And what was typed in `typed` then.
   */
  | { on: string; press: string; klass?: string; place?: true; typed?: string }
  /** The words of this each time they changed, and nothing was pressed. */
  | { on: string; alone: true }
  /** How many there are, the first one's words, and if it has `klass`. */
  | { on: string; made: true; klass?: string }
  /** Where each of these is drawn. */
  | { on: string; boxes: true }
  /** The color of the first one's letters, and of what is behind them. */
  | { on: string; colors: true }
  /** How wide the page is, and how wide what is in it. */
  | { fits: true };

/**
 * What to post to a page to look at these. The answer comes at once, and
 * again after each press and each change in the page.
 */
export function frameLook(id: string, looks: readonly Look[]) {
  return { splatFrame: id, ask: "look", looks };
}

/**
 * What to post to a page to ask its browser which styles it understands:
 * each a name and a value (`cssAsks`). The answer is a letter for each.
 */
export function frameKnows(id: string, asks: readonly (readonly string[])[]) {
  return { splatFrame: id, ask: "knows", asks };
}

/**
 * What to post to a page that says `loops`: each of its scripts, and the same
 * one with its loops guarded. No line is told for one: it may have been put
 * together from words that are on many.
 */
export function frameLoops(id: string, scripts: readonly string[]) {
  const loops = scripts.map((script) => [script, guardLoops(script, "")]);
  return { splatFrame: id, ask: "loops", loops };
}

/** What to post to a page to put it this far down, in pixels. */
export function frameScroll(id: string, top: number) {
  return { splatFrame: id, ask: "scroll", top };
}

/** What to post to a page to go to the part with this id. "" is the top. */
export function framePart(id: string, part: string) {
  return { splatFrame: id, ask: "part", part };
}

/** Something a page's script said, or a mistake in one. */
export type SaidLine = {
  /** `clear`: it wants what was said before this gone. */
  how: "log" | "warn" | "error" | "mistake" | "clear";
  words: string;
  /** For a mistake, where it is, if the browser says. */
  file: string | null;
  line: number | null;
};

/** What a page may tell the editor. All of it is words, to be shown as words. */
export type FrameSays =
  /** It has loaded, and its scripts have run. */
  | { kind: "ready" }
  /** The answer to `here`. */
  | { kind: "here" }
  | { kind: "said"; lines: SaidLine[] }
  /** It is gone: it tried to go to another address. Put a page back. */
  | { kind: "left" }
  /** A link was pressed. The address is as it is in the page. */
  | { kind: "link"; address: string }
  | {
      kind: "form";
      action: string;
      method: "get" | "post";
      sent: { name: string; value: string }[];
    }
  /** A script asked to go back (-1), forward (1), or load again (0). */
  | { kind: "history"; steps: number }
  /** It was scrolled, and is this far down. */
  | { kind: "scroll"; top: number }
  /** The page as it is now. It goes in a print frame and nowhere else. */
  | { kind: "copy"; html: string }
  /** What each look found, in the order they were asked. */
  | { kind: "look"; facts: string[][] }
  /** For each style it was asked about: `y`, `n` (the name) or `v` (the value). */
  | { kind: "knows"; known: string }
  /**
   * A script put these in the page while it ran, as the words of an `onclick`.
   * Answer with `frameLoops`, so that a loop in one can be stopped too.
   */
  | { kind: "loops"; scripts: string[] }
  | { kind: "printed"; missingPictures: number }
  /** A script called `alert`. Show the words in a box, and let it go on. */
  | { kind: "alert"; words: string };

const MOST_WORDS = 1_000;
const MOST_FIELDS = 50;
const MOST_LOOKS = 50;
const MOST_FACTS = 4;
const MOST_LINES = 100;
const BIGGEST_COPY = 4_000_000;
const MOST_SCRIPTS = 100;
const LONGEST_SCRIPT = 2_000;

const words = (value: unknown) =>
  typeof value === "string" ? value.slice(0, MOST_WORDS) : "";

function readForm(json: string): FrameSays | null {
  let form: { action?: unknown; method?: unknown; sent?: unknown } | null;
  try {
    form = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof form !== "object" || !form || !Array.isArray(form.sent))
    return null;
  return {
    kind: "form",
    action: words(form.action),
    method: form.method === "post" ? "post" : "get",
    sent: form.sent.slice(0, MOST_FIELDS).map((field: unknown) => {
      const [name, value] = Array.isArray(field) ? field : [];
      return { name: words(name), value: words(value) };
    }),
  };
}

const HOWS = ["log", "warn", "error", "mistake", "clear"] as const;

function readSaid(json: string): FrameSays | null {
  let lines: unknown;
  try {
    lines = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(lines)) return null;
  return {
    kind: "said",
    lines: lines.slice(-MOST_LINES).map((each: unknown) => {
      const [how, said, from, line] = Array.isArray(each) ? each : [];
      const file = scriptFile(words(from));
      return {
        how: HOWS.find((one) => one === how) ?? "log",
        words: words(said),
        file,
        line: file !== null && Number.isInteger(line) && line > 0 ? line : null,
      };
    }),
  };
}

function readLook(json: string): FrameSays | null {
  let facts: unknown;
  try {
    facts = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(facts)) return null;
  return {
    kind: "look",
    facts: facts
      .slice(0, MOST_LOOKS)
      .map((each: unknown) =>
        Array.isArray(each) ? each.slice(0, MOST_FACTS).map(words) : [],
      ),
  };
}

function readLoops(json: string): FrameSays | null {
  let scripts: unknown;
  try {
    scripts = JSON.parse(json);
  } catch {
    return null;
  }
  if (!Array.isArray(scripts)) return null;
  return {
    kind: "loops",
    // Cut short, one would be another script. So a long one is left out.
    scripts: scripts
      .filter(
        (one: unknown): one is string =>
          typeof one === "string" && one.length <= LONGEST_SCRIPT,
      )
      .slice(0, MOST_SCRIPTS),
  };
}

/**
 * A message from a page, or null for one that isn't. The page's own scripts
 * can send these too, so nothing in one is a promise. The caller checks that
 * it came from its own frame: `event.source` is `frame.contentWindow` or the
 * page inside that, `framedPage(frame)`.
 */
export function readFrameSays(data: unknown, id: string): FrameSays | null {
  if (typeof data !== "object" || !data) return null;
  const said = data as {
    splatFrame?: unknown;
    kind?: unknown;
    words?: unknown;
  };
  if (said.splatFrame !== id || typeof said.words !== "string") return null;
  switch (said.kind) {
    case "ready":
    case "here":
    case "left":
      return { kind: said.kind };
    case "link":
      return { kind: "link", address: words(said.words) };
    case "alert":
      return { kind: "alert", words: words(said.words) };
    case "form":
      return said.words.length > BIGGEST_COPY ? null : readForm(said.words);
    case "said":
      return said.words.length > BIGGEST_COPY ? null : readSaid(said.words);
    case "look":
      return said.words.length > BIGGEST_COPY ? null : readLook(said.words);
    case "loops":
      return said.words.length > BIGGEST_COPY ? null : readLoops(said.words);
    case "knows":
      return /^[ynv]{0,1000}$/.test(said.words)
        ? { kind: "knows", known: said.words }
        : null;
    case "copy":
      return said.words.length > BIGGEST_COPY
        ? null
        : { kind: "copy", html: said.words };
    case "history": {
      const steps = Number(said.words);
      return Number.isInteger(steps) ? { kind: "history", steps } : null;
    }
    case "scroll": {
      const top = Number(said.words);
      return Number.isFinite(top) && top >= 0 ? { kind: "scroll", top } : null;
    }
    case "printed": {
      const missing = Number(said.words);
      return {
        kind: "printed",
        missingPictures: Number.isInteger(missing) && missing > 0 ? missing : 0,
      };
    }
    default:
      return null;
  }
}
