export const PAPERS = [
  "plain",
  "lines",
  "squares",
  "seyes",
  "graph",
  "dots",
] as const;
export type Paper = (typeof PAPERS)[number];

export type PaperStroke = {
  color: string;
  width: number;
  // SVG path data with absolute M and L commands, in sheet units.
  d: string;
  dots?: boolean;
};

const round = (value: number) => Math.round(value * 100) / 100;

function horizontal(width: number, from: number, to: number, step: number) {
  const parts: string[] = [];
  for (let y = from; y <= to + 0.01; y += step)
    parts.push(`M 0 ${round(y)} L ${round(width)} ${round(y)}`);
  return parts.join(" ");
}

function vertical(height: number, from: number, to: number, step: number) {
  const parts: string[] = [];
  for (let x = from; x <= to + 0.01; x += step)
    parts.push(`M ${round(x)} 0 L ${round(x)} ${round(height)}`);
  return parts.join(" ");
}

// Every n-th multiple of `step` below `limit`, skipping those already drawn
// by a coarser grid.
function grid(
  width: number,
  height: number,
  step: number,
  skip = 0,
): { h: string; v: string } {
  const h: string[] = [];
  const v: string[] = [];
  for (let i = 1; i * step < height; i++)
    if (!skip || i % skip)
      h.push(`M 0 ${round(i * step)} L ${round(width)} ${round(i * step)}`);
  for (let i = 1; i * step < width; i++)
    if (!skip || i % skip)
      v.push(`M ${round(i * step)} 0 L ${round(i * step)} ${round(height)}`);
  return { h: h.join(" "), v: v.join(" ") };
}

// Paper is drawn to real proportions: the long side of a sheet stands for the
// 297 mm of an A4 page.
export function paperStrokes(
  paper: Paper | undefined,
  width: number,
  height: number,
): PaperStroke[] {
  if (!paper || paper === "plain" || width <= 0 || height <= 0) return [];
  const mm = Math.max(width, height) / 297;
  const fine = round(Math.max(0.5, mm * 0.12));
  const strong = round(Math.max(0.8, mm * 0.22));
  switch (paper) {
    case "lines":
      return [
        {
          color: "#b9c7dc",
          width: strong,
          d: horizontal(width, 20 * mm, height - 8 * mm, 8 * mm),
        },
        {
          color: "#e5a4a4",
          width: strong,
          d: vertical(height, 25 * mm, 25 * mm, 1),
        },
      ];
    case "squares": {
      const { h, v } = grid(width, height, 5 * mm);
      return [{ color: "#c6d0e1", width: fine, d: `${h} ${v}`.trim() }];
    }
    case "seyes": {
      const small = grid(width, height, 2 * mm, 4);
      const big = grid(width, height, 8 * mm);
      return [
        { color: "#d4d8ef", width: fine, d: small.h },
        { color: "#9fa8d8", width: fine, d: `${big.h} ${big.v}`.trim() },
        {
          color: "#e39a9a",
          width: strong,
          d: vertical(height, 32 * mm, 32 * mm, 1),
        },
      ];
    }
    case "graph": {
      const millimetre = grid(width, height, mm, 5);
      const half = grid(width, height, 5 * mm, 2);
      const centimetre = grid(width, height, 10 * mm);
      return [
        {
          color: "#f6d7bf",
          width: round(fine * 0.7),
          d: `${millimetre.h} ${millimetre.v}`.trim(),
        },
        { color: "#eeb48a", width: fine, d: `${half.h} ${half.v}`.trim() },
        {
          color: "#e39363",
          width: strong,
          d: `${centimetre.h} ${centimetre.v}`.trim(),
        },
      ];
    }
    case "dots": {
      const parts: string[] = [];
      const step = 5 * mm;
      for (let y = step; y < height; y += step)
        for (let x = step; x < width; x += step)
          parts.push(`M ${round(x)} ${round(y)} L ${round(x)} ${round(y)}`);
      return [
        {
          color: "#9aa3b2",
          width: round(Math.max(1.6, mm * 0.45)),
          d: parts.join(" "),
          dots: true,
        },
      ];
    }
  }
}

export function isPaper(value: unknown): value is Paper {
  return PAPERS.includes(value as Paper);
}
