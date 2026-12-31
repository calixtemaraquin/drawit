import {
  KEYWORD,
  KEYWORD_RANKS,
  LISTED,
  NUMBERED,
  NUMBERED_RANK,
} from "./exerciseHeading";
import type { ClipRegion } from "./pdfClip";

export type ExerciseLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  font?: string;
  family?: string;
  angle?: number;
};
export type ExercisePage = {
  width: number;
  height: number;
  lines: ExerciseLine[];
};
export type ExercisePart = { pageNumber: number; region: ClipRegion };
export type Exercise = {
  id: string;
  title: string;
  level: number;
  parts: ExercisePart[];
  text: string;
};

type TextLine = Omit<ExerciseLine, "font" | "family"> & {
  runs: { run: { text: string; font?: string; fontFamily?: string } }[];
};

// Uses the font that covers most characters, since a heading often starts
// with its number in the body font ("1." regular, title bold).
export function exerciseLine(line: TextLine): ExerciseLine {
  const fonts = new Map<string, number>();
  const families = new Map<string, number>();
  for (const { run } of line.runs) {
    const weight = run.text.trim().length;
    fonts.set(run.font ?? "", (fonts.get(run.font ?? "") ?? 0) + weight);
    const family = run.fontFamily ?? "";
    families.set(family, (families.get(family) ?? 0) + weight);
  }
  const heaviest = (weights: Map<string, number>) =>
    [...weights].sort((a, b) => b[1] - a[1])[0]?.[0];
  return {
    text: line.text,
    x: line.x,
    y: line.y,
    width: line.width,
    height: line.height,
    angle: line.angle,
    font: heaviest(fonts),
    family: heaviest(families),
  };
}

type Heading = {
  page: number;
  line: ExerciseLine;
  rank: number;
  key?: string;
};

const PAGE_NUMBER =
  /^(?:page\s*)?#+(?:\s*(?:\/|sur|of|de)\s*#+)?$|^[-–]\s*#+\s*[-–]$/;
const TOP_ZONE = 0.13;
const BOTTOM_ZONE = 0.1;
const MONOSPACE = /mono|courier/i;

const normalized = (text: string) =>
  text.toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ").trim();

function weightedMode<T>(entries: [T, number][]) {
  const totals = new Map<T, number>();
  let best: T | undefined;
  for (const [value, weight] of entries) {
    const total = (totals.get(value) ?? 0) + weight;
    totals.set(value, total);
    if (best === undefined || total > totals.get(best)!) best = value;
  }
  return best;
}

// Running headers, footers and page numbers repeat on every page and must not
// end up inside an exercise.
function furniture(pages: ExercisePage[]) {
  const zone = (page: ExercisePage, line: ExerciseLine) =>
    line.y < page.height * TOP_ZONE
      ? "top"
      : line.y + line.height > page.height * (1 - BOTTOM_ZONE)
        ? "bottom"
        : undefined;
  // Page numbers change from page to page, so digits are ignored, except in
  // exercise headings: "Exercice 1" and "Exercice 3" at the top of two pages
  // are headings, not a running header. So are "1. Solve:" and "4. Solve:".
  // Elsewhere, only the number of the first word counts: "TD 4 | Page 1" goes
  // with "TD 4 | Page 2", but "Figure 1" does not go with "Figure 2".
  const repeated = (text: string) => {
    const [start = "", word = ""] = text.match(KEYWORD) ?? [];
    if (
      word.toLowerCase() in KEYWORD_RANKS ||
      /\S/.test(text.split(LISTED)[2] ?? "")
    )
      return text.toLowerCase().replace(/\s+/g, " ").trim();
    return /^p(age|\.)?$/i.test(word)
      ? normalized(text)
      : `${start.trim().toLowerCase()} ${normalized(text.slice(start.length))}`;
  };
  const seen = new Map<string, Set<number>>();
  pages.forEach((page, index) => {
    for (const line of page.lines) {
      const where = zone(page, line);
      if (!where) continue;
      const key = `${where}:${repeated(line.text)}`;
      if (!seen.has(key)) seen.set(key, new Set());
      seen.get(key)!.add(index);
    }
  });
  return (page: ExercisePage, line: ExerciseLine) => {
    const where = zone(page, line);
    if (!where) return false;
    return (
      PAGE_NUMBER.test(normalized(line.text)) ||
      (pages.length > 1 &&
        (seen.get(`${where}:${repeated(line.text)}`)?.size ?? 0) > 1)
    );
  };
}

// Joins a lone number ("1.") to the title that follows it on the same
// baseline, as tab-separated headings come out as two text lines.
function joinMarkers(lines: ExerciseLine[], pageWidth: number) {
  const sorted = [...lines].sort((a, b) => a.y - b.y || a.x - b.x);
  const joined: ExerciseLine[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const marker = sorted[i];
    const title = sorted[i + 1];
    if (
      title &&
      /^\s*(\d{1,2}|[IVX]{1,4}|[A-Za-z])\s*[.)]?\s*$/.test(marker.text) &&
      Math.abs(title.y - marker.y) <
        Math.max(marker.height, title.height) * 0.4 &&
      title.x > marker.x &&
      title.x - (marker.x + marker.width) < pageWidth * 0.2
    ) {
      joined.push({
        ...title,
        text: `${marker.text.trim()} ${title.text.trim()}`,
        x: marker.x,
        y: Math.min(marker.y, title.y),
        width: title.x + title.width - marker.x,
        height: Math.max(marker.height, title.height),
      });
      i++;
    } else joined.push(marker);
  }
  return joined;
}

export function detectExercises(pages: ExercisePage[]): Exercise[] {
  const isFurniture = furniture(pages);
  const content = pages.map((page) =>
    joinMarkers(
      page.lines.filter(
        (line) =>
          line.text.trim() && line.height > 0 && !isFurniture(page, line),
      ),
      page.width,
    ),
  );
  const all = content.flat();
  if (!all.length) return [];
  const bodySize = weightedMode(
    all.map((line): [number, number] => [
      Math.round(line.height * 10) / 10,
      line.text.length,
    ]),
  )!;
  const bodyFont = weightedMode(
    all.map((line): [string, number] => [line.font ?? "", line.text.length]),
  );

  // Page limits once headers and footers are left out, with a gap for the
  // rules often drawn between them and the text.
  const limits = pages.map((page) => {
    let top = 0;
    let bottom = page.height;
    for (const line of page.lines) {
      if (!isFurniture(page, line)) continue;
      const gap = Math.max(line.height * 2, page.height * 0.02);
      if (line.y < page.height / 2)
        top = Math.max(top, line.y + line.height + gap);
      else bottom = Math.min(bottom, line.y - gap);
    }
    return { top, bottom };
  });

  // Numbered headings need some emphasis. The strictest test that finds at
  // least two headings wins, so bold code listings ("4. do {") stay content.
  const left = Math.min(...all.map((line) => line.x));
  const width = Math.max(...pages.map((page) => page.width));
  const emphasis = (line: ExerciseLine) => {
    const otherFont = (line.font ?? "") !== bodyFont;
    if (line.height >= bodySize * 1.12) return 1;
    if (line.height >= bodySize * 1.03 && otherFont) return 2;
    if (
      otherFont &&
      !MONOSPACE.test(line.family ?? "") &&
      line.x <= left + width * 0.06 &&
      line.text.trim().length <= 90
    )
      return 3;
    return 0;
  };
  const ordered = content.flatMap((lines, page) =>
    [...lines]
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map((line) => ({ page, line })),
  );
  const collect = (tier: number) => {
    const headings: Heading[] = [];
    const open = new Map<number, string>();
    let lastNumber = 0;
    let restart = false;
    for (const { page, line } of ordered) {
      if (Math.abs(Math.sin(line.angle ?? 0)) > 0.01) continue;
      const text = line.text.trim();
      if (text.length > 140) continue;
      const keyword = text.match(KEYWORD);
      const rank = keyword
        ? KEYWORD_RANKS[keyword[1].toLowerCase()]
        : undefined;
      if (keyword && rank !== undefined) {
        // "Question 1" of part A and part B are different blocks.
        const parent = [...open]
          .filter(([level]) => level < rank)
          .map(([, key]) => key)
          .join("|");
        const key = `${parent}|${rank}:${keyword[2].toUpperCase()}`;
        for (const level of [...open.keys()])
          if (level >= rank) open.delete(level);
        open.set(rank, key);
        headings.push({ page, line, rank, key });
        // Numbering either continues across problems or starts again at 1.
        restart = true;
        continue;
      }
      const numbered = text.match(NUMBERED);
      if (!numbered) continue;
      const number = Number(numbered[1]);
      const strength = emphasis(line);
      if (
        strength &&
        strength <= tier &&
        ((number > lastNumber && number <= lastNumber + 3) ||
          (restart && number === 1))
      ) {
        headings.push({ page, line, rank: NUMBERED_RANK });
        lastNumber = number;
        restart = false;
      }
    }
    return headings;
  };
  const numberedCount = (list: Heading[]) =>
    list.filter((heading) => heading.rank === NUMBERED_RANK).length;
  let headings = collect(1);
  for (const tier of [2, 3]) {
    if (numberedCount(headings) >= 2) break;
    const next = collect(tier);
    if (numberedCount(next) >= 2) headings = next;
  }

  // Plain homework, "1. … 2. … 3. …" in the body font: the numbers follow each
  // other and share a left edge. The leftmost list holds the ones inside it.
  const lists: Heading[][] = [];
  for (const { page, line } of ordered) {
    const number = Number(line.text.match(LISTED)?.[1]);
    if (
      !number ||
      Math.abs(Math.sin(line.angle ?? 0)) > 0.01 ||
      MONOSPACE.test(line.family ?? "")
    )
      continue;
    const heading = { page, line, rank: NUMBERED_RANK };
    const list = lists
      .filter(([first]) => Math.abs(first.line.x - line.x) <= width * 0.02)
      .at(-1);
    if (number === 1) lists.push([heading]);
    else if (list?.length === number - 1) list.push(heading);
  }
  const long = lists.filter((list) => list.length >= 3);
  const edge = Math.min(...long.map(([first]) => first.line.x));
  const listed = long
    .filter(([first]) => first.line.x - edge <= width * 0.02)
    .flat();
  // Real headings keep the first place, unless they are only some of its lines.
  if (
    listed.length > headings.length &&
    headings.every(({ line }) => listed.some((item) => item.line === line))
  )
    headings = listed;

  // A heading repeated at the top of a page ("Problème 1 - Suite") continues
  // the open block instead of starting a new one.
  const blocks = headings.filter(
    (heading, index) =>
      !heading.key ||
      !headings.slice(0, index).some((earlier) => earlier.key === heading.key),
  );
  const levels = [...new Set(blocks.map((block) => block.rank))].sort(
    (a, b) => a - b,
  );

  return blocks.flatMap((block, index) => {
    const end = headings.find(
      (heading) =>
        before(block, heading) &&
        heading.rank <= block.rank &&
        !(heading.key && heading.key === block.key),
    );
    const pad = (line: ExerciseLine) => line.height * 0.5;
    const parts: ExercisePart[] = [];
    const text: string[] = [];
    const lastPage = end ? end.page : pages.length - 1;
    for (let page = block.page; page <= lastPage; page++) {
      const { height } = pages[page];
      const top =
        page === block.page
          ? Math.max(0, block.line.y - pad(block.line))
          : limits[page].top;
      const bottom =
        end && page === end.page
          ? end.line.y - pad(end.line)
          : limits[page].bottom;
      const inside = content[page].filter((line) => {
        const middle = line.y + line.height / 2;
        return middle > top && middle < bottom;
      });
      if (bottom - top < height * 0.02 || !inside.length) continue;
      text.push(...inside.map((line) => line.text));
      parts.push({
        pageNumber: page + 1,
        region: {
          x: 0,
          y: top / height,
          width: 1,
          height: (bottom - top) / height,
        },
      });
    }
    if (!parts.length) return [];
    return [
      {
        id: `${block.page + 1}-${index}`,
        title: block.line.text.replace(/\s+/g, " ").trim().slice(0, 80),
        level: levels.indexOf(block.rank),
        parts,
        text: text.join(" ").replace(/\s+/g, " ").trim(),
      },
    ];
  });
}

// The words inside parts framed by hand.
export function textInParts(pages: ExercisePage[], parts: ExercisePart[]) {
  return parts
    .flatMap(({ pageNumber, region }) => {
      const { width, height, lines } = pages[pageNumber - 1];
      return lines
        .filter((line) => {
          const x = (line.x + line.width / 2) / width - region.x;
          const y = (line.y + line.height / 2) / height - region.y;
          return x > 0 && x < region.width && y > 0 && y < region.height;
        })
        .sort((a, b) => a.y - b.y || a.x - b.x)
        .map((line) => line.text);
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function before(a: Heading, b: Heading) {
  return b.page > a.page || (b.page === a.page && b.line.y > a.line.y);
}

// Finds the inked area of an RGBA image, ignoring near-white pixels.
export function inkBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 235,
) {
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    let row = y * width * 4;
    for (let x = 0; x < width; x++, row += 4) {
      if (
        data[row + 3] > 24 &&
        Math.min(data[row], data[row + 1], data[row + 2]) < threshold
      ) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        bottom = y;
      }
    }
  }
  return right < 0
    ? null
    : { left, top, width: right - left + 1, height: bottom - top + 1 };
}
