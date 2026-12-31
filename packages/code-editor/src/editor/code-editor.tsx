"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { faPlay, faPrint } from "@fortawesome/free-solid-svg-icons";
import {
  Button,
  FrameButton,
  Says,
  Tabs,
  WidgetFrame,
  useExpand,
  useToy,
  type ToyProps,
} from "@splatlabsgames/ui";

import {
  clearDesk,
  closeTab,
  fileAt,
  openFile,
  pathNow,
  PICTURES,
  runPage,
  showTodo,
  startDesk,
  typedIn,
  writeFile,
  type Desk,
  type DeskChange,
  type FileSet,
  type Lesson,
  type SitePicture,
} from "../engine";
import { CodeBox } from "./code-box";
import { Explorer } from "./explorer";
import { useFiles } from "./keep";
import { ALL_DONE, TodoPage, TODO_NAME, useLesson } from "./lesson";
import { PagePanel } from "./page-panel";
import { useRunNote } from "./run-note";
import { Handle } from "./split";

/** `onPass` is called when every goal of the lesson is reached. */
export type CodeEditorProps = ToyProps & {
  /**
   * The files. Without `keepAs` they are yours to keep, and `onChange` gives
   * you each new set. With it, they are the ones to start with.
   */
  files?: FileSet;
  /** Keeps the files in this browser, under this name. */
  keepAs?: string;
  /** Called with all the files after each change. */
  onChange?: (files: FileSet) => void;
  /** The pictures that the files can use. Without this, the package's own. */
  pictures?: readonly SitePicture[];
  /**
   * What to do, and the goals. If its folder has nothing in it yet, its files
   * are put there. Without one, it is free play.
   */
  lesson?: Lesson;
  /**
   * What to do, in Markdown, in place of the lesson's own words, or with no
   * lesson. It is in a tab called `todo.md`. With neither, there is no tab.
   */
  about?: string;
  /** The path of the file to open first. A lesson has its own. */
  open?: string;
  /**
   * The pretend browser has `Phone` and `Wide` buttons, and draws the page
   * as wide as one or the other. A lesson can ask for them too.
   */
  sizes?: boolean;
  /** False leaves Print out, for where nothing can print: an app, say. */
  canPrint?: boolean;
  /**
   * Called at Run, just before the scripts start. One that never ends may
   * freeze the tab, so save now.
   */
  onRun?: () => void;
  /**
   * Your own words and buttons, over the code: that the files can't be saved,
   * say. For when there is something to tell. Null shows nothing.
   */
  note?: ReactNode;
};

/** What was left on the desk, less what isn't in the files any more. */
const deskFor = (kept: Desk | null, set: FileSet, first: string) =>
  kept ? clearDesk(kept, set) : startDesk(set, first);

/** How long a browser may take to write down what it was given to keep. */
const KEPT_IN = 50;

/** On a phone there is room for one of these at a time. */
const PANELS = { files: "Files", code: "Code", page: "Page" } as const;
type Panel = keyof typeof PANELS;

/** The id of the tab with what to do. No path has a "?" in it. */
const TODO = "?todo";

/** What the page has of the room it shares with the code, of 1. */
const PAGE_SHARE = 0.48;

/** What to do, and the open files: one of them is in front. */
function CodePanel({
  set,
  desk,
  pictures,
  closesTags,
  todo,
  todoName,
  done,
  onDesk,
  onOpen,
  onWrite,
}: {
  set: FileSet;
  desk: Desk;
  pictures: readonly SitePicture[];
  closesTags: boolean;
  /** The document that says what to do. Null: there is nothing to do. */
  todo: ReactNode;
  todoName: string;
  /** Every goal is reached. */
  done: boolean;
  onDesk: (change: DeskChange) => void;
  onOpen: (path: string) => void;
  onWrite: (path: string, words: string) => void;
}) {
  const hint = useId();
  const [refused, setRefused] = useState({ path: "", why: "" });
  const { current } = desk;
  const problem = refused.path === current ? refused.why : "";
  const file = current === null ? null : fileAt(set, current);
  const picture =
    file && "picture" in file
      ? pictures.find((one) => one.name === file.picture)
      : undefined;
  const isTodo = todo !== null && (desk.todo || current === null);

  return (
    <>
      <Tabs
        label="Open files"
        tabs={[
          ...(todo === null ? [] : [{ id: TODO, name: todoName, stays: true }]),
          ...desk.tabs.map((path) => ({
            id: path,
            name: tabName(desk, path),
          })),
        ]}
        open={isTodo ? TODO : current}
        onOpen={(id) => (id === TODO ? onDesk(showTodo) : onOpen(id))}
        onClose={(path) => onDesk((now) => closeTab(now, set, path))}
      />
      {/* Both stay drawn, so that the code box keeps its place and its undo
          while what to do is in front of it. */}
      <div className="splat-code-front">
        {todo === null ? null : (
          <div
            className="splat-code-sheet"
            data-behind={isTodo ? undefined : ""}
          >
            {todo}
          </div>
        )}
        <div className="splat-code-sheet" data-behind={isTodo ? "" : undefined}>
          {file === null ? (
            <p className="splat-code-empty">
              {set.files.length
                ? "Pick a file to see its code."
                : "You have no files yet. Press New file to make one."}
            </p>
          ) : "words" in file ? (
            <>
              <CodeBox
                path={file.path}
                words={file.words}
                closesTags={closesTags}
                hint={hint}
                canHold={(words) => {
                  const change = writeFile(set, file.path, words);
                  setRefused({
                    path: file.path,
                    why: change.ok ? "" : change.why,
                  });
                  return change.ok;
                }}
                onType={(words) => onWrite(file.path, words)}
              />
              <p className="splat-hidden" id={hint}>
                Tab moves your code along. To leave the box, press Esc and then
                Tab.
              </p>
              <Says good={problem ? false : undefined}>{problem}</Says>
            </>
          ) : picture ? (
            <div className="splat-code-picture">
              <img src={picture.address} alt={picture.words} />
            </div>
          ) : (
            <p className="splat-code-empty">That picture is gone.</p>
          )}
        </div>
      </div>
      {/* The document says it too, but nobody hears that from behind. */}
      <p className="splat-hidden" role="status">
        {done && !isTodo ? ALL_DONE : ""}
      </p>
    </>
  );
}

/** A file's name, with its folder if another open file has the same one. */
function tabName(desk: Desk, path: string) {
  const parts = path.split("/");
  const name = parts.at(-1)!;
  const twins = desk.tabs.filter((tab) => tab.split("/").at(-1) === name);
  return twins.length > 1 ? parts.slice(-2).join("/") : name;
}

/**
 * A small code editor for kids: a list of files, a box to type code in, and a
 * pretend browser that shows the page as it is typed.
 */
export function CodeEditor(props: CodeEditorProps) {
  // Another lesson is a fresh start, with its own files on the desk.
  return <Editor key={props.lesson?.id} {...props} />;
}

function Editor({
  title = "Code editor",
  frame,
  onUse,
  onPass,
  files,
  keepAs,
  onChange,
  pictures = PICTURES,
  lesson,
  about = lesson?.todo ?? lesson?.about,
  open = "",
  sizes = lesson?.sizes ?? false,
  canPrint = true,
  onRun: tellRun,
  note,
}: CodeEditorProps) {
  const { set, ready, newest, change, keepNow } = useFiles({
    files,
    keepAs,
    onChange,
  });
  const {
    reached,
    done,
    problem,
    onLook,
    onRules,
    onSent,
    onSaid,
    startAgain,
  } = useLesson(lesson, { set, ready, newest, change });
  /** How many mistakes are listed with the page. */
  const [mistakes, setMistakes] = useState(0);
  const hasGoal = reached.length > 0;
  const toy = useToy({ frame, hasGoal, done, onUse, onPass });
  const first = lesson ? lesson.folder + lesson.open : open;
  // Null until something is opened: the files may not be here yet.
  const [kept, setKept] = useState<Desk | null>(null);
  const desk = useMemo(() => deskFor(kept, set, first), [kept, set, first]);
  const [panel, setPanel] = useState<Panel>("code");
  const pageRef = useRef<{ print: () => void }>(null);
  const [hasPage, setHasPage] = useState(false);
  /** The page's part of the room, beside the code. */
  const [share, setShare] = useState(PAGE_SHARE);
  const { fullScreen: isWhole, setFullScreen: setWhole } = useExpand(false);
  const pagePanel = useRef<HTMLDivElement>(null);
  const canRun = ready && desk.visits.all.length > 0;

  // Two editors on one page each have a note of their own.
  const { stuck, begin } = useRunNote(
    [keepAs ?? "splat-code", "run", first].filter(Boolean).join("-"),
    desk.visits.run?.set === set ? pathNow(desk.visits) : null,
  );

  // Escape shuts the big browser, and not the frame's own Expand under it. So
  // it is taken before the frame hears of it. While the browser is big, the
  // page around it is shorter and may have moved, so it is brought back.
  useEffect(() => {
    if (!isWhole) return;
    const browser = pagePanel.current;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setWhole(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      browser?.scrollIntoView({ block: "nearest" });
    };
  }, [isWhole, setWhole]);

  const onDesk = (next: DeskChange) => {
    toy.used();
    const here = newest.current;
    setKept((last) => next(deskFor(last, here, first)));
  };
  const onOpen = (path: string) => {
    onDesk((now) => openFile(now, set, path));
    setPanel("code");
  };
  const onRun = () => {
    // The script may freeze the tab, so all is kept first, and given a moment
    // to be written down.
    keepNow();
    tellRun?.();
    begin(pathNow(runPage(desk, set).visits) ?? "");
    setTimeout(() => onDesk((now) => runPage(now, newest.current)), KEPT_IN);
    setPanel("page");
  };
  const onPrint = () => {
    pageRef.current?.print();
    // What there is to say about it is there.
    setPanel("page");
  };

  return (
    <WidgetFrame
      title={title}
      kind="Code"
      {...toy.frame}
      tools={
        <>
          <FrameButton icon={faPlay} disabled={!canRun} onClick={onRun}>
            Run
          </FrameButton>
          {canPrint ? (
            <FrameButton icon={faPrint} disabled={!hasPage} onClick={onPrint}>
              Print
            </FrameButton>
          ) : null}
          {frame?.tools}
        </>
      }
      className={`splat-code-frame ${frame?.className ?? ""}`}
      label={`${title}${lesson ? `: ${lesson.name}` : ""}. A list of files, a box to type code in, and the page it makes.`}
      // As wide as its room. Its height is its own (styles.css).
      stageRatio={100}
      roomShare={1}
    >
      <div
        className="splat-code"
        data-show={panel}
        data-whole-page={isWhole ? "" : undefined}
        style={
          {
            "--splat-code-left-share": `${1 - share}fr`,
            "--splat-code-right-share": `${share}fr`,
          } as CSSProperties
        }
      >
        <div className="splat-code-panels" role="group" aria-label="Show">
          {(Object.keys(PANELS) as Panel[]).map((each) => (
            <Button
              key={each}
              pressed={panel === each}
              onClick={() => setPanel(each)}
            >
              {PANELS[each]}
              {/* A child who types on a phone can't see the page's list. */}
              {each === "page" && mistakes > 0
                ? ` · ${mistakes} ${mistakes === 1 ? "mistake" : "mistakes"}`
                : null}
            </Button>
          ))}
        </div>
        {ready ? (
          <>
            <div className="splat-code-panel" data-panel="files">
              <Explorer
                set={set}
                desk={desk}
                pictures={pictures}
                lesson={lesson}
                onPutBack={startAgain}
                onDesk={onDesk}
                onOpen={onOpen}
                onSet={(next, after) => {
                  // The desk first, while it is still the old files' one.
                  onDesk(after);
                  change(next);
                }}
              />
            </div>
            <div className="splat-code-panel" data-panel="code">
              {note}
              <CodePanel
                set={set}
                desk={desk}
                pictures={pictures}
                closesTags={lesson?.closesTags ?? false}
                todo={
                  about ? (
                    <TodoPage
                      lesson={lesson}
                      words={about}
                      reached={reached}
                      done={done}
                      problem={problem}
                    />
                  ) : null
                }
                todoName={
                  hasGoal
                    ? `${TODO_NAME} · ${reached.filter(Boolean).length} of ${reached.length}`
                    : TODO_NAME
                }
                done={done}
                onDesk={onDesk}
                onOpen={onOpen}
                onWrite={(path, words) => {
                  const next = writeFile(newest.current, path, words);
                  if (!next.ok) return;
                  onDesk((now) => typedIn(now, next.set, path));
                  change(next.set);
                }}
              />
            </div>
            <Handle
              label="Make the page wider or narrower"
              share={share}
              onShare={setShare}
              least={0.2}
              most={0.8}
              sideways
            />
            <div ref={pagePanel} className="splat-code-panel" data-panel="page">
              <PagePanel
                set={set}
                visits={desk.visits}
                pictures={pictures}
                stuckBefore={stuck}
                lesson={lesson}
                sizes={sizes}
                onLook={onLook}
                onRules={onRules}
                onSent={onSent}
                onSaid={onSaid}
                onMistakes={setMistakes}
                ref={pageRef}
                onHasPage={setHasPage}
                expanded={isWhole}
                onExpand={() => setWhole(!isWhole)}
                onRun={onRun}
                onVisits={(change) =>
                  onDesk((now) => ({ ...now, visits: change(now.visits) }))
                }
              />
            </div>
          </>
        ) : null}
      </div>
    </WidgetFrame>
  );
}
