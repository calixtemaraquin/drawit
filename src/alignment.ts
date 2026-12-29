import { t } from "./i18n";

export type Axis = "x" | "y";
export type Guide = { axis: Axis; value: number };
export type AlignmentOptions = {
  snap: boolean;
  gridSize: number;
  smart: boolean;
  rulers: boolean;
};

type Point = { x: number; y: number };
type Bounds = { left: number; top: number; width: number; height: number };
type Coordinates = Record<Axis, number[]>;

export const GRID_MIN = 4;
export const GRID_MAX = 256;
export const defaultAlignment: AlignmentOptions = {
  snap: false,
  gridSize: 24,
  smart: true,
  rulers: false,
};

export function normalizeAlignment(value: Partial<AlignmentOptions> | null) {
  const size = value?.gridSize;
  return {
    snap: value?.snap === true,
    gridSize:
      typeof size === "number" && Number.isFinite(size)
        ? Math.max(GRID_MIN, Math.min(GRID_MAX, Math.round(size)))
        : defaultAlignment.gridSize,
    smart: value?.smart !== false,
    rulers: value?.rulers === true,
  };
}

function gridPoint(value: number, size: number) {
  return Math.round(value / size) * size || 0;
}

export function snapPoint(point: Point, options: AlignmentOptions): Point {
  return options.snap
    ? {
        x: gridPoint(point.x, options.gridSize),
        y: gridPoint(point.y, options.gridSize),
      }
    : point;
}

function anchors(start: number, length: number) {
  return [start, start + length / 2, start + length];
}

export function alignmentCoordinates(
  objects: Bounds[],
  guides: Guide[],
): Coordinates {
  const coordinates: Coordinates = { x: [], y: [] };
  for (const box of objects) {
    coordinates.x.push(...anchors(box.left, box.width));
    coordinates.y.push(...anchors(box.top, box.height));
  }
  for (const { axis, value } of guides) coordinates[axis].push(value);
  coordinates.x.sort((a, b) => a - b);
  coordinates.y.sort((a, b) => a - b);
  return coordinates;
}

function nearest(values: number[], target: number) {
  let start = 0;
  let end = values.length;
  while (start < end) {
    const mid = (start + end) >>> 1;
    if (values[mid] < target) start = mid + 1;
    else end = mid;
  }
  const before = values[start - 1];
  const after = values[start];
  if (before === undefined) return after;
  if (after === undefined) return before;
  return target - before <= after - target ? before : after;
}

function alignedAxis(
  start: number,
  length: number,
  targets: number[],
  threshold: number,
  options: AlignmentOptions,
) {
  let guide: number | undefined;
  let distance = threshold;
  let delta = 0;
  for (const position of anchors(start, length)) {
    const match = nearest(targets, position);
    if (match === undefined) continue;
    const offset = match - position;
    if (
      Math.abs(offset) <= distance &&
      (guide === undefined || Math.abs(offset) < distance)
    ) {
      distance = Math.abs(offset);
      delta = offset;
      guide = match;
    }
  }
  if (guide === undefined && options.snap)
    delta = gridPoint(start, options.gridSize) - start;
  return { delta, guide };
}

export function alignMovement(
  box: Bounds,
  targets: Coordinates,
  zoom: number,
  options: AlignmentOptions,
) {
  const threshold = 6 / zoom;
  const x = alignedAxis(box.left, box.width, targets.x, threshold, options);
  const y = alignedAxis(box.top, box.height, targets.y, threshold, options);
  return { dx: x.delta, dy: y.delta, x: x.guide, y: y.guide };
}

export function rulerTicks(length: number, offset: number, zoom: number) {
  const minimum = 10 / zoom;
  const power = 10 ** Math.floor(Math.log10(minimum));
  const step =
    [1, 2, 5, 10]
      .map((value) => value * power)
      .find((value) => value >= minimum) ?? 10;
  const first = Math.ceil(-offset / (zoom * step));
  const last = Math.floor((length - offset) / (zoom * step));
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => {
    const tick = first + index;
    const value = tick * step;
    return {
      value,
      position: value * zoom + offset,
      major: tick % 5 === 0,
    };
  });
}

export function guideLabel(guide: Guide) {
  const { axis, value } = guide;
  return axis === "x"
    ? t("vertical guide at {value} px", { value })
    : t("horizontal guide at {value} px", { value });
}
