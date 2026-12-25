import { locale } from "./i18n";
import type { Point } from "./solids";

// The part of the plane that is drawn, as on a graphing calculator.
export type CurveWindow = {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
};
export type CurveDrawing = {
  axes: Point[][];
  curve: Point[][];
  labels: { name: string; x: number; y: number }[];
};

const WIDTH = 10;
const STEPS = 300;

export function validWindow({ xMin, xMax, yMin, yMax }: CurveWindow) {
  return (
    [xMin, xMax, yMin, yMax].every(
      (value) => Number.isFinite(value) && Math.abs(value) <= 1e6,
    ) &&
    xMax - xMin >= 1e-3 &&
    yMax - yMin >= 1e-3
  );
}

// Splits y = f(x) into lines that stay in the window. A line stops where the
// function is undefined or jumps, such as at the asymptote of 1/x.
export function curveLines(
  f: (x: number) => number,
  { xMin, xMax, yMin, yMax }: CurveWindow,
): Point[][] {
  const tall = yMax - yMin;
  const at = (x: number): Point => ({ x, y: f(x) });
  const points: (Point | null)[] = [];
  // Halves steep steps until they are smooth, or are clearly a jump.
  function join(a: Point, b: Point, depth: number) {
    const gap = Math.abs(b.y - a.y);
    const hidden =
      (a.y > yMax && b.y > yMax) ||
      (a.y < yMin && b.y < yMin) ||
      (!Number.isFinite(a.y) && !Number.isFinite(b.y));
    if (!hidden && !(gap <= tall / 50)) {
      if (depth) {
        const middle = at((a.x + b.x) / 2);
        join(a, middle, depth - 1);
        join(middle, b, depth - 1);
        return;
      }
      if (!(gap <= tall / 20)) points.push(null);
    }
    points.push(b);
  }
  let last = at(xMin);
  points.push(last);
  for (let step = 1; step <= STEPS; step++) {
    const next = at(xMin + ((xMax - xMin) * step) / STEPS);
    join(last, next, 8);
    last = next;
  }

  const onEdge = (from: Point, to: Point): Point => {
    const y = Math.max(yMin, Math.min(yMax, from.y));
    return y === from.y
      ? from
      : { x: from.x + ((to.x - from.x) * (y - from.y)) / (to.y - from.y), y };
  };
  const lines: Point[][] = [];
  let line: Point[] = [];
  const end = () => {
    if (line.length > 1) lines.push(line);
    line = [];
  };
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    if (
      !a ||
      !b ||
      !Number.isFinite(a.y) ||
      !Number.isFinite(b.y) ||
      Math.min(a.y, b.y) > yMax ||
      Math.max(a.y, b.y) < yMin
    ) {
      end();
      continue;
    }
    if (!line.length) line.push(onEdge(a, b));
    const stop = onEdge(b, a);
    line.push(stop);
    if (stop !== b) end();
  }
  end();
  return lines;
}

// Graduations at 1, 2 or 5 times a power of ten, in at most `count` steps.
export function graduations(min: number, max: number, count = 10): number[] {
  const power = 10 ** Math.floor(Math.log10((max - min) / count));
  const step = [1, 2, 5, 10]
    .map((factor) => factor * power)
    .find((size) => (max - min) / size <= count + 1e-9)!;
  const values: number[] = [];
  for (
    let index = Math.ceil(min / step - 1e-9);
    index <= Math.floor(max / step + 1e-9);
    index++
  )
    values.push(Number((index * step).toPrecision(12)));
  return values;
}

// The curve with its graduated axes, in figure units with y pointing up.
export function curveDrawing(
  f: (x: number) => number,
  view: CurveWindow,
): CurveDrawing {
  const { xMin, xMax, yMin, yMax } = view;
  // Both axes share one scale unless the drawing would be too flat or tall.
  const natural = (WIDTH * (yMax - yMin)) / (xMax - xMin);
  const height = natural >= 3 && natural <= 15 ? natural : 7;
  const px = (x: number) => ((x - xMin) / (xMax - xMin)) * WIDTH;
  const py = (y: number) => ((y - yMin) / (yMax - yMin)) * height;
  // An axis outside the window is drawn on the nearest edge.
  const axisX = px(Math.max(xMin, Math.min(xMax, 0)));
  const axisY = py(Math.max(yMin, Math.min(yMax, 0)));
  const format = new Intl.NumberFormat(locale, {
    maximumSignificantDigits: 6,
    useGrouping: false,
  });
  const right = WIDTH + 0.5;
  const top = height + 0.5;
  const axes: Point[][] = [
    [
      { x: 0, y: axisY },
      { x: right, y: axisY },
    ],
    [
      { x: axisX, y: 0 },
      { x: axisX, y: top },
    ],
    [
      { x: right - 0.2, y: axisY + 0.12 },
      { x: right, y: axisY },
      { x: right - 0.2, y: axisY - 0.12 },
    ],
    [
      { x: axisX - 0.12, y: top - 0.2 },
      { x: axisX, y: top },
      { x: axisX + 0.12, y: top - 0.2 },
    ],
  ];
  const labels: CurveDrawing["labels"] = [];
  for (const value of graduations(xMin, xMax)) {
    if (value === 0) continue;
    const x = px(value);
    axes.push([
      { x, y: axisY - 0.08 },
      { x, y: axisY + 0.08 },
    ]);
    labels.push({ name: format.format(value), x, y: axisY - 0.32 });
  }
  // A short axis has room for fewer labels.
  const rows = Math.min(10, Math.floor(height * 1.5));
  for (const value of graduations(yMin, yMax, rows)) {
    if (value === 0) continue;
    const y = py(value);
    const name = format.format(value);
    axes.push([
      { x: axisX - 0.08, y },
      { x: axisX + 0.08, y },
    ]);
    labels.push({ name, x: axisX - 0.2 - name.length * 0.1, y });
  }
  return {
    axes,
    curve: curveLines(f, view).map((line) =>
      line.map(({ x, y }) => ({ x: px(x), y: py(y) })),
    ),
    labels,
  };
}
