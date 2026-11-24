import { getStroke } from "perfect-freehand";

export type InkPoint = { x: number; y: number; pressure: number };
export type RecognizedShape =
  | { kind: "line"; start: InkPoint; end: InkPoint }
  | { kind: "rectangle"; x: number; y: number; width: number; height: number };

export function outlinePath(points: number[][]): string {
  if (!points.length) return "";
  const first = points[0];
  const last = points[points.length - 1];
  let path = `M ${(last[0] + first[0]) / 2} ${(last[1] + first[1]) / 2} Q`;
  for (let i = 0; i < points.length; i++) {
    const next = points[(i + 1) % points.length];
    path += ` ${points[i][0]} ${points[i][1]} ${(points[i][0] + next[0]) / 2} ${(points[i][1] + next[1]) / 2}`;
  }
  return `${path} Z`;
}

export function strokePath(
  points: InkPoint[],
  size: number,
  smoothing: number,
  pen: boolean,
  last = false,
  uniform = false,
) {
  return outlinePath(
    getStroke(points, {
      size,
      thinning: uniform ? 0 : 0.38,
      smoothing: 0.55,
      streamline: uniform ? 0 : smoothing * 0.45,
      simulatePressure: !pen,
      last,
    }),
  );
}

// Conservative recognition: handwriting and curved marks should stay untouched.
export function recognizeShape(
  points: InkPoint[],
  zoom = 1,
): RecognizedShape | null {
  if (points.length < 4) return null;
  const start = points[0],
    end = points[points.length - 1];
  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  let length = 0;
  for (let i = 1; i < points.length; i++)
    length += Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y,
    );
  if (distance * zoom > 45 && length / distance < 1.18) {
    const deviation = Math.max(
      ...points.map(
        (p) =>
          Math.abs(
            (end.y - start.y) * (p.x - start.x) -
              (end.x - start.x) * (p.y - start.y),
          ) / distance,
      ),
    );
    if (deviation < Math.max(3 / zoom, distance * 0.035)) {
      const snapped = { ...end };
      if (Math.abs(end.y - start.y) < distance * 0.09) snapped.y = start.y;
      else if (Math.abs(end.x - start.x) < distance * 0.09) snapped.x = start.x;
      return { kind: "line", start, end: snapped };
    }
  }
  const x = Math.min(...points.map((p) => p.x)),
    y = Math.min(...points.map((p) => p.y));
  const width = Math.max(...points.map((p) => p.x)) - x,
    height = Math.max(...points.map((p) => p.y)) - y;
  if (
    width * zoom < 35 ||
    height * zoom < 35 ||
    distance > Math.min(width, height) * 0.25
  )
    return null;
  const perimeter = 2 * (width + height);
  if (length < perimeter * 0.85 || length > perimeter * 1.2) return null;
  const tolerance = Math.min(width, height) * 0.1;
  if (
    !points.every(
      (p) =>
        Math.min(p.x - x, x + width - p.x, p.y - y, y + height - p.y) <
        tolerance,
    )
  )
    return null;
  const corners = [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ];
  if (
    !corners.every(([cx, cy]) =>
      points.some((p) => Math.hypot(p.x - cx, p.y - cy) < tolerance * 1.7),
    )
  )
    return null;
  return { kind: "rectangle", x, y, width, height };
}
