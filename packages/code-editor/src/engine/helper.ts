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
export const HELPER = `(() => {
  const editor = parent.parent;
  const post = editor.postMessage.bind(editor);
  const show = window.print.bind(window);
  const { stringify } = JSON;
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

  let loaded = false;
  addEventListener("load", () => {
    loaded = true;
    say("ready", "");
  });

  // A value as a child would write it.
  const asWords = (value, deep = 0) => {
    if (typeof value === "string") return deep ? stringify(value) : value;
    if (typeof value === "function") return "function " + value.name;
    if (typeof value !== "object" || value === null) return String(value);
    if (value instanceof Error || value instanceof Date) return String(value);
    if (value instanceof Element) return value.cloneNode(false).outerHTML;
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
  addEventListener("error", ({ message, filename, lineno }) => {
    tell("mistake", String(message).replace(/^Uncaught /, ""), filename, lineno);
  });
  addEventListener("unhandledrejection", ({ reason }) => tellValues("mistake", [reason]));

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

  // What a style is, what it would be if the page had no rule for it, and
  // what the wanted one comes to. Browsers write "tomato" as three numbers,
  // so a second one beside it says how this browser writes it.
  const styleFacts = ({ on, style, value }) => {
    const found = first(on);
    if (!found) return [];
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

  // The words before, the words now, and whether the button was pressed.
  let looks = [];
  let before = [];
  const pressed = new Set();
  const wordsIn = (on) => first(on)?.innerText ?? "";
  const pressFacts = ({ on }, at) => [before[at], wordsIn(on), pressed.has(at) ? "yes" : ""];

  let soon = 0;
  const look = () => {
    soon = 0;
    say("look", stringify(looks.map((one, at) => (one.press ? pressFacts(one, at) : styleFacts(one)))));
    // Looking changes the page for a moment. That is not news.
    changes.takeRecords();
  };
  const lookSoon = () => {
    soon ||= setTimeout(look, 100);
  };
  const changes = new MutationObserver(lookSoon);
  const startLooking = (asked) => {
    looks = asked;
    before = looks.map(({ on }) => wordsIn(on));
    pressed.clear();
    changes.observe(document, { attributes: true, characterData: true, childList: true, subtree: true });
    look();
  };
  addEventListener("click", ({ target }) => {
    looks.forEach(({ press }, at) => {
      if (press && first(press)?.contains(target)) pressed.add(at);
    });
    if (looks.length) lookSoon();
  }, true);

  addEventListener("message", (event) => {
    if (event.source !== editor || event.data?.splatFrame !== ID) return;
    if (event.data.ask === "here") say("here", "");
    if (event.data.ask === "copy") say("copy", copyPage());
    if (event.data.ask === "print") void printPage();
    if (event.data.ask === "look") startLooking(event.data.looks);
    if (event.data.ask === "part") goToPart(event.data.part);
    if (event.data.ask === "scroll") scrollTo({ top: event.data.top, behavior: "instant" });
  });
})();`;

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
