import {
  closedFrame,
  frameAsk,
  frameKnows,
  frameLook,
  frameLoops,
  framedPage,
  framePart,
  frameScroll,
  partId,
  readFrameSays,
  type FrameSays,
  type Look,
} from "../engine";

/** An id nobody can guess. `randomUUID` is only on a site with https. */
const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (one) =>
    one.toString(16).padStart(2, "0"),
  ).join("");

type FrameOptions = Parameters<typeof closedFrame>[1];
/** What a page's scripts may ask for in a run. */
export type SiteFacts = FrameOptions["site"];

/** Puts a page in a closed frame, and listens to that frame only. */
export function openFrame(
  place: HTMLElement,
  html: string,
  {
    className,
    onSays,
    ...options
  }: Omit<FrameOptions, "id" | "code"> & {
    className: string;
    onSays: (says: FrameSays) => void;
  },
) {
  const id = newId();
  const { sandbox, srcdoc } = closedFrame(html, {
    ...options,
    id,
    code: newId(),
  });
  const frame = document.createElement("iframe");
  frame.className = className;
  frame.title = "The page";
  // First, so that there is no moment when the frame is an open one.
  frame.setAttribute("sandbox", sandbox);
  frame.srcdoc = srcdoc;
  const hear = (event: MessageEvent) => {
    const own = frame.contentWindow;
    if (!own || (event.source !== own && event.source !== framedPage(frame)))
      return;
    const says = readFrameSays(event.data, id);
    if (says?.kind === "loops") post(frameLoops(id, says.scripts));
    else if (says) onSays(says);
  };
  window.addEventListener("message", hear);
  place.append(frame);
  const post = (asked: object) => framedPage(frame)?.postMessage(asked, "*");
  return {
    frame,
    ask: (what: Parameters<typeof frameAsk>[1]) => post(frameAsk(id, what)),
    look: (looks: readonly Look[]) => post(frameLook(id, looks)),
    knows: (asks: readonly (readonly string[])[]) => post(frameKnows(id, asks)),
    scrollTo: (top: number) => post(frameScroll(id, top)),
    goTo: (part: string) => post(framePart(id, partId(part))),
    close() {
      window.removeEventListener("message", hear);
      frame.remove();
    },
  };
}

export type OpenFrame = ReturnType<typeof openFrame>;
