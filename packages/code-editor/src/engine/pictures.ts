/**
 * The package's own pictures, drawn for it, so an editor has some to use
 * before a site gives it any. Each is an SVG in its own address.
 */
import type { SitePicture } from "./join";

const INK = "#3a2a1a";
const eye = (x: number, y: number) =>
  `<circle cx="${x}" cy="${y}" r="7" fill="${INK}"/><circle cx="${x + 2}" cy="${y - 2}" r="2" fill="#fff"/>`;
const line = (path: string, wide = 5, color = INK) =>
  `<path d="${path}" fill="none" stroke="${color}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round"/>`;
const round = (x: number, y: number, r: number, color: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const shape = (path: string, color: string) =>
  `<path d="${path}" fill="${color}"/>`;

/** What is drawn, on a square of 200, by its name. */
const DRAWINGS: Record<string, { words: string; drawn: string }> = {
  bird: {
    words: "A blue bird",
    drawn:
      line("M88 160v22m-10 0h20M112 160v22m-10 0h20", 5, "#c96a10") +
      shape("M40 128 8 108l6 34z", "#2563a8") +
      shape(
        "M30 128c0-40 34-60 66-60 6-24 24-36 44-36 24 0 40 18 40 42 0 54-34 92-84 92-38 0-66-14-66-38z",
        "#4a9be0",
      ) +
      shape("M62 112c26-10 54-2 62 26-26 16-58 8-62-26z", "#2563a8") +
      shape("M178 64l20 10-20 10z", "#f5a800") +
      eye(148, 66),
  },
  cat: {
    words: "An orange cat",
    drawn:
      shape("M34 24l44 30-40 44zM166 24l-44 30 40 44z", "#e07b1f") +
      shape("M46 46l20 14-18 20zM154 46l-20 14 18 20z", "#f9c9b0") +
      `<ellipse cx="100" cy="112" rx="74" ry="66" fill="#f39a3d"/>` +
      line("M100 48v24M80 52l4 18M120 52l-4 18", 7, "#c96a10") +
      `<ellipse cx="100" cy="138" rx="34" ry="24" fill="#fff3e3"/>` +
      eye(70, 104) +
      eye(130, 104) +
      shape("M90 122h20l-10 12z", "#d9536b") +
      line("M100 134c0 14-18 14-20 6M100 134c0 14 18 14 20 6") +
      line("M52 130l-36-6M52 142l-34 6M148 130l36-6M148 142l34 6", 3),
  },
  dog: {
    words: "A brown dog",
    drawn:
      `<ellipse cx="100" cy="104" rx="64" ry="70" fill="#c08a55"/>` +
      shape(
        "M50 44C16 44 10 96 24 128c18 6 30-20 34-52zM150 44c34 0 40 52 26 84-18 6-30-20-34-52z",
        "#7a4a24",
      ) +
      `<ellipse cx="100" cy="134" rx="38" ry="32" fill="#f3e0c8"/>` +
      eye(76, 92) +
      eye(124, 92) +
      shape("M92 150h16v18a8 8 0 0 1-16 0z", "#e8718a") +
      `<ellipse cx="100" cy="118" rx="14" ry="10" fill="${INK}"/>` +
      line("M100 128v10c-4 16-24 14-26 4M100 138c4 16 24 14 26 4"),
  },
  fish: {
    words: "A yellow fish",
    drawn:
      shape("M56 100 12 60c10 28 10 52 0 80z", "#e58a00") +
      shape(
        "M84 58c14-24 44-24 58-6l-10 20zM92 144c10 22 34 22 44 8l-10-18z",
        "#e58a00",
      ) +
      `<ellipse cx="116" cy="100" rx="70" ry="48" fill="#ffc933"/>` +
      line("M116 60c14 26 14 54 0 80M92 66c12 24 12 46 0 68", 6, "#e58a00") +
      eye(150, 90) +
      line("M180 112c-8 4-14 4-20 0", 4),
  },
  flower: {
    words: "A pink flower",
    drawn:
      line("M100 104v86", 9, "#3f8f3f") +
      shape(
        "M100 162c-10-28-34-32-50-28 4 22 24 36 50 28zM100 176c8-26 30-32 48-28-4 22-24 36-48 28z",
        "#57ad4c",
      ) +
      [0, 72, 144, 216, 288]
        .map(
          (turn) =>
            `<ellipse cx="100" cy="40" rx="23" ry="30" fill="#ef7fb0" transform="rotate(${turn} 100 76)"/>`,
        )
        .join("") +
      round(100, 76, 20, "#ffc933"),
  },
  house: {
    words: "A house with a red roof",
    drawn:
      shape("M136 30h22v44h-22z", "#8a4b33") +
      shape("M36 92h128v92H36z", "#ffe3b3") +
      shape("M100 20 16 98h168z", "#cf3f3a") +
      shape("M84 130h32v54H84z", "#7a4a24") +
      round(108, 158, 3, "#ffc933") +
      shape("M50 112h24v24H50zM126 112h24v24h-24z", "#8fd0f5") +
      line("M62 112v24M50 124h24M138 112v24M126 124h24", 3, "#fff"),
  },
  sun: {
    words: "A smiling sun",
    drawn:
      Array.from(
        { length: 12 },
        (_, at) =>
          `<path d="M100 8l9 28H91z" fill="#f08c00" transform="rotate(${at * 30} 100 100)"/>`,
      ).join("") +
      round(100, 100, 56, "#ffc933") +
      eye(80, 90) +
      eye(120, 90) +
      line("M74 114c10 20 42 20 52 0"),
  },
  tree: {
    words: "A tree with red apples",
    drawn:
      shape("M86 120h28l8 68H78z", "#8a5a33") +
      round(60, 92, 40, "#3f8f3f") +
      round(140, 92, 40, "#3f8f3f") +
      round(100, 60, 48, "#57ad4c") +
      round(100, 104, 38, "#57ad4c") +
      [
        [58, 88],
        [96, 48],
        [142, 92],
        [104, 104],
      ]
        .map(([x, y]) => round(x!, y!, 8, "#d8332f"))
        .join(""),
  },
};

export const PICTURES: readonly SitePicture[] = Object.entries(DRAWINGS).map(
  ([name, { words, drawn }]) => ({
    name: `${name}.svg`,
    address: `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">${drawn}</svg>`,
    )}`,
    words,
  }),
);
