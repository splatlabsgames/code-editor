/**
 * The script that runs first in every page, before anything the page's own
 * maker wrote. It tells the editor what happens in the page, and does what
 * the editor asks for: a copy of the page as it is now, printing, a look at
 * what is drawn, for a lesson's goals, and scrolling to a place.
 *
 * It is words, not a function, so no build step can change what it needs. The
 * page's own scripts share its window, so it takes what it uses before they
 * run, and nothing it says is trusted (`readFrameSays` checks it all).
 *
 * The editor is two windows up: the page is in a frame inside a frame.
 */
import { SCRIPT_START, TURN } from "./names";

/** A loop may go on for this long with no rest, in milliseconds. */
export const LONGEST_LOOP = 1_000;

/**
 * And it may put this many things on the page with no rest. A loop that never
 * ends fills the page in far less than a second, and a page that full takes
 * the browser many seconds to draw.
 */
export const MOST_ADDED = 5_000;

/** What is said of a loop that went on for longer. */
export const NEVER_ENDS =
  "This loop never ends, so the script is stopped. Look at what would make it stop.";

/** What is said to a script that asks for a box of the browser's own. */
export const noBoxWords = (name: string) =>
  `${name}() can't open a box here. Put a typing box on your page with <input>, and read what is typed in it.`;

export const HELPER = `(() => {
  const editor = parent.parent;
  const post = editor.postMessage.bind(editor);
  const show = window.print.bind(window);
  const { stringify } = JSON;
  const supports = CSS.supports.bind(CSS);
  const later = setTimeout.bind(window);
  const say = (kind, words) => post({ splatFrame: ID, kind, words }, "*");

  // The page is its maker's: no trace of the rule or of this script is left
  // in it. The rule holds after its tag is gone.
  document.currentScript.remove();
  document.querySelector("meta[http-equiv]").remove();

  // Two things no rule covers. A call (WebRTC) goes out to the network. And
  // going back would take the whole tab back in some browsers: the pretend
  // browser goes back instead.
  delete window.RTCPeerConnection;
  delete window.webkitRTCPeerConnection;
  const go = (steps) => say("history", String(Math.trunc(steps) || 0));
  History.prototype.back = () => go(-1);
  History.prototype.forward = () => go(1);
  History.prototype.go = go;

  // A page's pictures have their real addresses by now. A script writes and
  // reads the address of a file, so here it is changed for the real one, and
  // back. "asked" holds what was written, and the real one it was changed to.
  const { home, page: ownPath, pictures: pictureFiles } = FILES;
  const pictures = new Map(Object.entries(pictureFiles));
  const asked = new WeakMap();
  const imageKind = HTMLImageElement.prototype;
  const { get: srcOf } = Object.getOwnPropertyDescriptor(imageKind, "src");
  const { getAttribute: read, setAttribute: write } = Element.prototype;
  const whole = (address) => {
    try {
      return new URL(address, home + ownPath);
    } catch {
      return null;
    }
  };
  const realOf = (address) => {
    const url = whole(address);
    return url?.href.startsWith(home) ? pictures.get(url.pathname.slice(1)) : undefined;
  };
  const putPicture = (image, address) => {
    const real = realOf(address);
    if (real === undefined && address && !/^(data|blob):/i.test(address))
      tell("mistake", 'There is no picture "' + address + '" in your files.');
    asked.set(image, { address, real: real ?? address });
    write.call(image, "src", real ?? address);
  };
  // How a page would write the address of a file.
  const fromHere = (path) => {
    const from = ownPath.split("/").slice(0, -1);
    const to = path.split("/");
    while (from.length && to.length > 1 && from[0] === to[0]) {
      from.shift();
      to.shift();
    }
    return "../".repeat(from.length) + to.join("/");
  };
  const askedOf = (image) => {
    const now = read.call(image, "src");
    const last = asked.get(image);
    if (last?.real === now) return last.address;
    const file = [...pictures].find(([, real]) => real === now);
    return file ? fromHere(file[0]) : now;
  };
  Object.defineProperty(imageKind, "src", {
    configurable: true,
    enumerable: true,
    get() {
      const address = askedOf(this);
      return address && realOf(address) ? whole(address).href : srcOf.call(this);
    },
    set(address) {
      putPicture(this, String(address));
    },
  });
  imageKind.getAttribute = function (name) {
    return /^src$/i.test(name) ? askedOf(this) : read.call(this, name);
  };
  imageKind.setAttribute = function (name, value) {
    if (/^src$/i.test(name)) putPicture(this, String(value));
    else write.call(this, name, value);
  };
  // One that a script put in the page as HTML. One that was missing from the
  // start is in the editor's own list.
  const joinNew = (image) => {
    const now = read.call(image, "src");
    if (now === null || asked.get(image)?.real === now) return;
    if (realOf(now) || (loaded && ![...pictures.values()].includes(now)))
      putPicture(image, now);
  };

  // A frame of the page's own can load nothing, but it would have both of
  // those as new. Each is taken out before it has begun.
  new MutationObserver(() => {
    for (const frame of document.querySelectorAll("iframe, frame")) frame.remove();
    document.querySelectorAll("img").forEach(joinNew);
  }).observe(document, { childList: true, subtree: true });

  // A script can put an onclick in the page while it runs, or a link that is a
  // script, with a loop in it. To find the loop takes more than there is here,
  // so the editor is asked for the same words with the call in each loop that
  // counts its turns. They are back long before anyone can press anything.
  const { getAttributeNames: namesOf, querySelectorAll: within } = Element.prototype;
  const LINK = /^\\s*javascript:/i;
  // The words the editor gave for these, or null while it is asked.
  const guarded = new Map();
  let held = [];
  let asks = [];
  const scriptIn = (name, value) => {
    if (/^on/i.test(name)) return value;
    if (name !== "href" || !LINK.test(value)) return "";
    try {
      return decodeURIComponent(value.replace(LINK, ""));
    } catch {
      return "";
    }
  };
  const guard = (one, name) => {
    const words = scriptIn(name, read.call(one, name) ?? "");
    if (!/\\b(?:for|while|do)\\b/.test(words) || words.includes(TURN)) return;
    const real = guarded.get(words);
    if (real === undefined) {
      guarded.set(words, null);
      asks.push(words);
    }
    if (!real) held.push([one, name]);
    else if (real !== words)
      write.call(one, name, name === "href" ? "javascript:" + encodeURIComponent(real) : real);
  };
  const guardAll = (pairs) => {
    for (const [words, real] of pairs) guarded.set(words, real);
    const again = held;
    held = [];
    for (const [one, name] of again) guard(one, name);
  };
  new MutationObserver((changed) => {
    for (const { target, attributeName, addedNodes } of changed) {
      if (attributeName) guard(target, attributeName);
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        for (const one of [node, ...within.call(node, "*")])
          for (const name of namesOf.call(one)) guard(one, name);
      }
    }
    if (asks.length) say("loops", stringify(asks));
    asks = [];
  }).observe(document, { attributes: true, childList: true, subtree: true });

  let loaded = false;
  addEventListener("load", () => {
    loaded = true;
    say("ready", "");
  });

  // The words of an onclick have the same call in each loop as a script has.
  // It is not the child's, so it isn't shown.
  const CALLS = new RegExp(TURN + "\\\\(.*?,\\\\d+\\\\);", "g");

  // A value as a child would write it.
  const asWords = (value, deep = 0) => {
    if (typeof value === "string") return deep ? stringify(value) : value;
    if (typeof value === "function") return "function " + value.name;
    if (typeof value !== "object" || value === null) return String(value);
    if (value instanceof Error || value instanceof Date) return String(value);
    if (value instanceof Element) return value.cloneNode(false).outerHTML.replace(CALLS, "");
    const list = [Array, NodeList, HTMLCollection, Set, Map].some((one) => value instanceof one);
    if (deep > 1) return list ? "[…]" : "{…}";
    const each = (one) => asWords(one, deep + 1);
    if (list) return "[" + [...value].slice(0, 50).map(each).join(", ") + "]";
    const kind = value.constructor?.name ?? "Object";
    const inside = Object.entries(value).slice(0, 50).map(([name, one]) => name + ": " + each(one));
    return (kind === "Object" ? "" : kind + " ") + "{" + inside.join(", ") + "}";
  };

  // What the page's scripts say, and their mistakes. It goes ten times a
  // second at most, however much is said.
  const clock = performance.now.bind(performance);
  let lines = [];
  let sentAt = -1000;
  let waiting = 0;
  const sendLines = () => {
    clearTimeout(waiting);
    waiting = 0;
    sentAt = clock();
    say("said", stringify(lines));
    lines = [];
  };
  const tell = (how, words, from = "", line = 0) => {
    lines.push([how, words.slice(0, 1000), from.slice(0, 1000), line]);
    if (lines.length > 100) lines.shift();
    if (clock() - sentAt > 100) sendLines();
    else waiting ||= setTimeout(sendLines, 100);
  };
  const tellValues = (how, values) => {
    try {
      tell(how, values.map((one) => asWords(one)).join(" "));
    } catch {
      tell(how, "Something that can't be shown.");
    }
  };
  const talk = { log: "log", info: "log", debug: "log", table: "log", warn: "warn", error: "error" };
  for (const [name, how] of Object.entries(talk)) {
    const own = console[name].bind(console);
    console[name] = (...values) => {
      // The browser's own list gets what the editor's does, and no flood.
      if (lines.length < 100) own(...values);
      tellValues(how, values);
    };
  }
  console.clear = () => tell("clear", "");

  // A loop that never ends. Each loop of the page's scripts calls this at
  // every turn. A script gives the page a rest when it has nothing to do, and
  // the message that is sent here comes at that rest: so the turns that are
  // counted are the ones since the last rest. Too long with no rest, and the
  // loop is stopped, and every loop after it: the script is over.
  const STOPPED = { toString: () => "The script is stopped." };
  const rest = new MessageChannel();
  let resting = true;
  let turns = 0;
  let since = 0;
  let added = 0;
  let isStopped = false;
  // What is thrown to stop a loop is not a mistake of its own.
  let quiet = false;
  rest.port1.onmessage = () => {
    resting = true;
    quiet = false;
  };
  const stop = () => {
    quiet = true;
    rest.port2.postMessage(0);
    throw STOPPED;
  };
  Object.defineProperty(window, TURN, {
    value: (file, line) => {
      if (isStopped) stop();
      if (resting) {
        resting = false;
        turns = 0;
        added = 0;
        since = clock();
        rest.port2.postMessage(0);
      }
      if (added < CROWD && (++turns & 63 || clock() - since < LONGEST)) return;
      isStopped = true;
      tell("mistake", NEVER, START + encodeURIComponent(String(file)) + ",", line);
      sendLines();
      stop();
    },
  });

  // What a loop puts on the page is counted, turn or no turn.
  const counted = (kind, name) => {
    const real = kind.prototype[name];
    kind.prototype[name] = function (...things) {
      if (!resting) added += name === "insertBefore" ? 1 : things.length;
      return real.apply(this, things);
    };
  };
  for (const name of ["appendChild", "insertBefore"]) counted(Node, name);
  for (const name of ["append", "prepend", "before", "after"]) counted(Element, name);

  addEventListener("error", (event) => {
    const { message, filename, lineno, error } = event;
    // The browser's own list has no need of it either.
    if (quiet || error === STOPPED) return event.preventDefault();
    tell("mistake", String(message).replace(/^Uncaught /, ""), filename, lineno);
  });
  addEventListener("unhandledrejection", (event) => {
    if (event.reason === STOPPED) event.preventDefault();
    else tellValues("mistake", [event.reason]);
  });

  // A closed frame may not open a box of the browser's own. The editor shows
  // what an alert says in a box of its own, and the script goes on. The other
  // two would need an answer before the script goes on, and there is none.
  window.alert = (words) => say("alert", words === undefined ? "" : asWords(words));
  window.prompt = () => {
    tell("warn", NO_PROMPT);
    return null;
  };
  window.confirm = () => {
    tell("warn", NO_CONFIRM);
    return false;
  };

  // How far down the page is, so that the next copy of it opens there too.
  let scrolled = 0;
  addEventListener("scroll", () => {
    scrolled ||= requestAnimationFrame(() => {
      scrolled = 0;
      say("scroll", String(Math.round(scrollY)));
    });
  }, true);

  // The pretend browser goes where a link or a form says, not this window.
  // These hear of it after the page's own scripts, which may have stopped it.
  addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href], area[href]");
    const address = link?.getAttribute("href") ?? "javascript:";
    if (event.defaultPrevented || /^\\s*javascript:/i.test(address)) return;
    event.preventDefault();
    say("link", address);
  });

  // Read from the tag: a box called "method" would hide the form's own.
  const formSays = (form, button, name) =>
    button?.getAttribute("form" + name) ?? form.getAttribute(name) ?? "";
  const sendForm = (form, button) => {
    const sent = [...new FormData(form, button)].map(
      ([name, value]) => [name, typeof value === "string" ? value : value.name],
    );
    say("form", stringify({
      action: formSays(form, button, "action"),
      method: formSays(form, button, "method").toLowerCase(),
      sent,
    }));
  };
  addEventListener("submit", (event) => {
    const { target, submitter } = event;
    if (event.defaultPrevented) return;
    // This kind closes a box in the page, and goes nowhere.
    if (/^dialog$/i.test(formSays(target, submitter, "method"))) return;
    event.preventDefault();
    sendForm(target, submitter);
  });
  HTMLFormElement.prototype.submit = function () {
    sendForm(this, null);
  };

  const goToPart = (part) => {
    const to = document.getElementById(part) ?? document.getElementsByName(part)[0];
    if (to && part) to.scrollIntoView();
    else if (!part || part === "top") scrollTo({ top: 0 });
  };

  // What is typed in a box or picked is not in a page's HTML. Put it there.
  const copyPage = () => {
    const page = document.documentElement;
    const copy = page.cloneNode(true);
    const fields = "input, textarea, option";
    const copies = copy.querySelectorAll(fields);
    page.querySelectorAll(fields).forEach((field, at) => {
      const to = copies[at];
      if (field.localName === "option") to.toggleAttribute("selected", field.selected);
      else if (field.localName === "textarea") to.textContent = field.value;
      else if (field.type === "checkbox" || field.type === "radio")
        to.toggleAttribute("checked", field.checked);
      else if (field.type !== "password" && field.type !== "file")
        to.setAttribute("value", field.value);
    });
    return copy.outerHTML;
  };

  // Some browsers leave out the color behind a whole page, even when told to
  // print colors, and white words are lost. So it is laid on each sheet. It
  // goes in first: put last, Firefox lays it over the first sheet's words.
  const layPaper = () => {
    const { backgroundColor, backgroundImage } = getComputedStyle(document.documentElement);
    const none = backgroundColor === "rgba(0, 0, 0, 0)" && backgroundImage === "none";
    const paper = document.createElement("splat-paper");
    paper.style.cssText = "all:initial!important;background:inherit!important;" +
      "print-color-adjust:exact!important;position:fixed!important;inset:0!important;z-index:-1!important";
    (none ? document.body : document.documentElement).prepend(paper);
  };

  const printPage = async () => {
    const pictures = [...document.images];
    const loaded = await Promise.allSettled(pictures.map((one) => one.decode()));
    await document.fonts.ready;
    layPaper();
    const missing = loaded.filter((one) => one.status === "rejected").length;
    addEventListener("afterprint", () => say("printed", String(missing)), { once: true });
    show();
  };

  const first = (on) => {
    try {
      return document.querySelector(on);
    } catch {
      return null;
    }
  };

  // Twenty of a thing are enough to say what all of them are like.
  const every = (on) => {
    try {
      return [...document.querySelectorAll(on)].slice(0, 20);
    } catch {
      return [];
    }
  };

  // What a style is, what it would be if the page had no rule for it, and
  // what the wanted one comes to. Browsers write "tomato" as three numbers,
  // so a second one beside it says how this browser writes it.
  const styleOf = (found, { style, value }) => {
    const is = getComputedStyle(found).getPropertyValue(style);
    const other = found.cloneNode(false);
    other.removeAttribute("name");
    other.style.cssText = "all:revert!important";
    (found.parentElement ?? found).append(other);
    const now = () => getComputedStyle(other).getPropertyValue(style);
    const plain = now();
    other.style.setProperty(style, value, "important");
    const wanted = now();
    other.remove();
    return [is, plain, wanted];
  };
  // For each one that was found, on a line of its own.
  const styleFacts = (look) => {
    const found = every(look.on).slice(0, look.all ? 20 : 1);
    const all = found.map((one) => styleOf(one, look));
    return found.length ? [0, 1, 2].map((at) => all.map((one) => one[at]).join("\\n")) : [];
  };

  // Where each one is drawn: its left, top, right and bottom.
  const boxFacts = ({ on }) => [
    every(on).map((one) => {
      const { left, top, right, bottom } = one.getBoundingClientRect();
      return [left, top, right, bottom].map((part) => Math.round(part * 10) / 10).join(" ");
    }).join("\\n"),
  ];

  // The color of some letters, and the color that shows behind them: the
  // nearest one around them that isn't clear, or the browser's own white.
  const colorFacts = ({ on }) => {
    const found = first(on);
    if (!found) return [];
    let behind = "rgb(255, 255, 255)";
    for (let at = found; at; at = at.parentElement) {
      const { backgroundColor, backgroundImage } = getComputedStyle(at);
      if (backgroundImage !== "none") return [getComputedStyle(found).color, "picture"];
      if (!/^transparent$|^rgba\\(.*,\\s*0\\)$/.test(backgroundColor)) {
        behind = backgroundColor;
        break;
      }
    }
    return [getComputedStyle(found).color, behind];
  };

  // How wide the page is, and how wide all that is in it.
  const fitFacts = () => [
    String(document.documentElement.clientWidth),
    String(document.documentElement.scrollWidth),
  ];

  // Which of these styles the browser understands.
  const knows = (asks) => {
    if (!Array.isArray(asks)) return;
    say("knows", asks.slice(0, 1000).map((one) => {
      try {
        const [name, value] = one;
        if (String(name).startsWith("--")) return "y";
        if (!supports(String(name), "inherit")) return "n";
        return supports(String(name), String(value)) ? "y" : "v";
      } catch {
        return "y";
      }
    }).join(""));
  };

  // What a look at a press is about: whether a thing has a class, where it
  // is, or the words in it.
  const stateOf = ({ on, klass, place }) => {
    const found = first(on);
    if (!found) return "";
    if (klass) return found.classList.contains(klass) ? "yes" : "";
    if (!place) return String(found.innerText ?? found.textContent ?? "");
    const { left, top } = found.getBoundingClientRect();
    return Math.round(left + scrollX) + " " + Math.round(top + scrollY);
  };
  // The last eight are enough to say what happened.
  const keep = (list, one) => {
    list.push(one);
    if (list.length > 8) list.shift();
  };

  // That before, that now, whether the button was pressed, and after each
  // press: what was typed in the box, if one was asked about, and that then.
  let looks = [];
  let before = [];
  let past = [];
  const pressed = new Set();
  const pressFacts = (one, at) =>
    [before[at], stateOf(one), pressed.has(at) ? "yes" : "", stringify(past[at])];

  // The words of a thing each time they changed, and no press or key did
  // it: what a timer did. What a press changes is there once the page's own
  // scripts have heard of the press, and is taken as it is then.
  let last = [];
  let touching = false;
  const aloneFacts = (one, at) => {
    const now = stateOf(one);
    if (!touching && now !== last[at]) {
      last[at] = now;
      keep(past[at], now.slice(0, 60));
    }
    return [stringify(past[at])];
  };
  const touched = () => {
    if (touching) return;
    touching = true;
    later(() => {
      touching = false;
      looks.forEach((one, at) => {
        if (one.alone) last[at] = stateOf(one);
      });
    });
  };

  // How many of a thing there are, the words of the first, and its class.
  const countOf = (on) => {
    try {
      return document.querySelectorAll(on).length;
    } catch {
      return 0;
    }
  };
  const madeFacts = (one) =>
    [String(countOf(one.on)), stateOf({ on: one.on }), stateOf(one)];

  const factsOf = (one, at) => {
    if (one.press) return pressFacts(one, at);
    if (one.alone) return aloneFacts(one, at);
    if (one.made) return madeFacts(one);
    if (one.boxes) return boxFacts(one);
    if (one.colors) return colorFacts(one);
    if (one.fits) return fitFacts();
    return styleFacts(one);
  };

  let soon = 0;
  const look = () => {
    soon = 0;
    say("look", stringify(looks.map(factsOf)));
    // Looking changes the page for a moment. That is not news.
    changes.takeRecords();
  };
  const lookSoon = () => {
    soon ||= setTimeout(look, 100);
  };
  const changes = new MutationObserver(lookSoon);
  const startLooking = (asked) => {
    looks = asked;
    before = looks.map(stateOf);
    last = [...before];
    past = looks.map(() => []);
    pressed.clear();
    changes.observe(document, { attributes: true, characterData: true, childList: true, subtree: true });
    look();
  };
  addEventListener("click", ({ target }) => {
    touched();
    looks.forEach((one, at) => {
      if (!one.press || !first(one.press)?.contains(target)) return;
      pressed.add(at);
      // The box as it is now: the page's script may empty it.
      const typed = one.typed ? String(first(one.typed)?.value ?? "").slice(0, 20) : "";
      const steps = past[at];
      later(() => {
        keep(steps, [typed, stateOf(one).slice(0, 50)]);
        lookSoon();
      });
    });
    if (looks.length) lookSoon();
  }, true);
  addEventListener("keydown", touched, true);
  // A page that is given more room, or less, is drawn another way.
  addEventListener("resize", () => {
    if (looks.length) lookSoon();
  });

  addEventListener("message", (event) => {
    if (event.source !== editor || event.data?.splatFrame !== ID) return;
    if (event.data.ask === "here") say("here", "");
    if (event.data.ask === "copy") say("copy", copyPage());
    if (event.data.ask === "print") void printPage();
    if (event.data.ask === "look") startLooking(event.data.looks);
    if (event.data.ask === "knows") knows(event.data.asks);
    if (event.data.ask === "loops") guardAll(event.data.loops);
    if (event.data.ask === "part") goToPart(event.data.part);
    if (event.data.ask === "scroll") scrollTo({ top: event.data.top, behavior: "instant" });
  });
})();`
  .replaceAll("TURN", JSON.stringify(TURN))
  .replaceAll("LONGEST", String(LONGEST_LOOP))
  .replaceAll("CROWD", String(MOST_ADDED))
  .replaceAll("NEVER", JSON.stringify(NEVER_ENDS))
  .replaceAll("START", JSON.stringify(SCRIPT_START))
  .replaceAll("NO_PROMPT", JSON.stringify(noBoxWords("prompt")))
  .replaceAll("NO_CONFIRM", JSON.stringify(noBoxWords("confirm")));

/**
 * The script of the frame around the page. When the page tries to go to
 * another address, some browsers put a page of their own in its place, and
 * the helper is gone with it. A second load says so. The page can't reach
 * this frame, so this is the one message that it can't stop.
 */
export const KEEPER = `(() => {
  const page = document.querySelector("iframe");
  let loads = 0;
  page.addEventListener("load", () => {
    if (++loads > 1) parent.postMessage({ splatFrame: ID, kind: "left", words: "" }, "*");
  });
})();`;
