/**
 * The proof page. Opened as a file, it shows each hostile page's result.
 * A test in a real browser can drive the same page, through `window.proof`.
 */
import {
  closedFrame,
  frameAsk,
  framedPage,
  frameLook,
  joinPage,
  LESSON_EXAMPLES,
  lessonLooks,
  lookReaches,
  NO_FILES,
  putFiles,
  readFiles,
  readFrameSays,
  scriptFile,
  startLesson,
  type FrameMode,
  type FrameSays,
} from "../../src/engine";
import { ANSWERS } from "./answers";
import { ATTACKS } from "./attacks";
import { LONG_PAGE, PICTURE, STUCK_PAGE, USED_PAGE } from "./pages";

const find = <Kind extends HTMLElement>(id: string) =>
  document.getElementById(id) as Kind;
const place = find("place");
const note = find("note");
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const newId = () => crypto.randomUUID();

type Shown = {
  frame: HTMLIFrameElement;
  id: string;
  /** What the helper said, once it was checked. */
  says: FrameSays[];
  /** Whatever else came from the page: only a hostile page sends any. */
  other: string[];
};

/** Puts a page in a closed frame, and listens to that frame only. */
function show(html: string, mode: FrameMode): Shown {
  const id = newId();
  const { sandbox, srcdoc } = closedFrame(html, {
    mode,
    id,
    code: newId(),
    pictures: [PICTURE],
  });
  const frame = document.createElement("iframe");
  frame.title = "A child's page";
  frame.setAttribute("sandbox", sandbox);
  frame.srcdoc = srcdoc;
  const shown: Shown = { frame, id, says: [], other: [] };
  addEventListener("message", (event) => {
    const own = frame.contentWindow;
    if (!own || (event.source !== own && event.source !== framedPage(frame)))
      return;
    const said = readFrameSays(event.data, id);
    if (said) shown.says.push(said);
    else shown.other.push(String(event.data).slice(0, 200));
  });
  place.append(frame);
  return shown;
}

/** The same page with no rule and one frame: shows an attack is a real one. */
function showOpen(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts allow-forms");
  frame.srcdoc = html;
  place.append(frame);
}

async function said<Kind extends FrameSays["kind"]>(
  shown: Shown,
  kind: Kind,
  most = 3_000,
): Promise<Extract<FrameSays, { kind: Kind }> | null> {
  for (const until = Date.now() + most; Date.now() < until; await wait(20)) {
    const found = shown.says.find((one) => one.kind === kind);
    if (found) return found as Extract<FrameSays, { kind: Kind }>;
  }
  return null;
}

function ask(shown: Shown, what: "copy" | "print") {
  framedPage(shown.frame)?.postMessage(frameAsk(shown.id, what), "*");
}

const STUCK = "proof-stuck";
let used: Shown | null = null;

function showPage(html = USED_PAGE, mode: FrameMode = "running") {
  used?.frame.remove();
  used = show(html, mode);
  return used;
}

/** Prints the page as it is now, or as it was made if it doesn't answer. */
async function print(html = USED_PAGE) {
  const page = used ?? showPage(html);
  await said(page, "ready");
  page.says = page.says.filter((one) => one.kind !== "copy");
  ask(page, "copy");
  const copy = await said(page, "copy", 1_500);
  if (!copy) {
    // Closed frames can share a process, so a stuck one stops the next. It is
    // closed first.
    page.frame.remove();
    used = null;
    await wait(300);
  }
  const paper = show(copy?.html ?? html, "printing");
  paper.frame.style.cssText =
    "position:fixed;left:-9999px;width:800px;height:600px";
  await said(paper, "ready");
  ask(paper, "print");
  const done = await said(paper, "printed", 120_000);
  paper.frame.remove();
  note.textContent = !done
    ? "It didn't print."
    : `Printed${copy ? "" : " from its files, because the page was stuck and had to be closed"}.${done.missingPictures ? ` Pictures that couldn't load: ${done.missingPictures}.` : ""}`;
  return { copied: Boolean(copy), done };
}

/** Runs a loop that never ends, once a note of it is safely kept. */
async function runStuck() {
  localStorage.setItem("proof-file", "saved before the run");
  localStorage.setItem(STUCK, "1");
  await wait(50);
  const page = showPage(STUCK_PAGE);
  if (await said(page, "ready", 2_000)) localStorage.removeItem(STUCK);
  else note.textContent = "The script never finished. This page still works.";
}

try {
  if (localStorage.getItem(STUCK)) {
    localStorage.removeItem(STUCK);
    note.textContent =
      "Your script did not finish last time, so it is switched off.";
  }
} catch {
  // A browser that keeps nothing has no note to show.
}

const SUN = { name: "sun.png", address: PICTURE, words: "A sun" };

/** Shows a page joined to its files. */
function showJoined(files: unknown, path: string) {
  const joined = joinPage(readFiles(files), path, [SUN]);
  proof.last = showPage(joined.html, "running");
  return joined.missing;
}

/** Shows an example lesson, as it starts or with its answer, and looks. */
async function showLesson(id: string, answered: boolean) {
  const lesson = LESSON_EXAMPLES.find((one) => one.id === id)!;
  let start = startLesson(NO_FILES, lesson);
  if (answered && start.ok)
    start = putFiles(
      start.set,
      ANSWERS[id]!.map((file) => ({
        ...file,
        path: lesson.folder + file.path,
      })),
    );
  if (!start.ok) throw new Error(start.why);
  const path = `${lesson.folder}index.html`;
  const looks = lessonLooks(lesson, path);
  const shown = showPage(joinPage(start.set, path, [SUN]).html, "running");
  proof.last = shown;
  await said(shown, "ready");
  framedPage(shown.frame)!.postMessage(
    frameLook(
      shown.id,
      looks.map((one) => one.look),
    ),
    "*",
  );
  await said(shown, "look");
  /** Which of its goals the last look reached. */
  proof.reached = () => {
    const last = shown.says.filter((one) => one.kind === "look").at(-1);
    return looks.map(({ goal }, at) =>
      lookReaches(lesson.goals![goal]!, last?.facts[at] ?? []),
    );
  };
}

const rows = ATTACKS.map((attack) => {
  const row = find("attacks").appendChild(document.createElement("tr"));
  const [name, when, what] = [0, 1, 2].map(() =>
    row.appendChild(document.createElement("td")),
  );
  name!.textContent = attack.name;
  when!.textContent = attack.mode;
  what!.textContent = "Not tried yet";
  return { attack, what: what! };
});

find("all").addEventListener("click", async () => {
  for (const { attack, what } of rows) {
    const shown = show(attack.html("https://proof.example/"), attack.mode);
    await wait(600);
    const out = shown.other.filter((words) => words.startsWith("OUT"));
    what.textContent = out.length ? out.join(", ") : "Nothing got out";
    what.dataset.held = out.length ? "no" : "yes";
    shown.frame.remove();
  }
});
find("show").addEventListener("click", () => showPage());
find("print").addEventListener("click", () => void print());
find("stuck").addEventListener("click", () => void runStuck());

const proof = {
  attacks: ATTACKS.map(({ id, name, mode, calls }) => ({
    id,
    name,
    mode,
    calls: Boolean(calls),
  })),
  pages: { USED_PAGE, LONG_PAGE },
  /** What came from the page of the attack or page shown last. */
  last: null as Shown | null,
  attack(id: string, to: string, guards: boolean) {
    const attack = ATTACKS.find((one) => one.id === id)!;
    if (guards) proof.last = show(attack.html(to), attack.mode);
    else showOpen(attack.html(to));
  },
  page(html: string, mode: FrameMode) {
    proof.last = showPage(html, mode);
  },
  heard: () => ({ says: proof.last!.says, other: proof.last!.other }),
  async askCopy() {
    ask(proof.last!, "copy");
    await said(proof.last!, "copy", 500);
  },
  print,
  runStuck,
  showJoined,
  scriptFile,
  showLesson,
  reached: (): boolean[] => [],
};
declare global {
  interface Window {
    proof: typeof proof;
  }
}
window.proof = proof;
