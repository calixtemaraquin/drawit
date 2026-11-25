import type { InkPoint } from "./strokes";

export type ReplayInk = {
  points: InkPoint[];
  width: number;
  smoothing: number;
  pen: boolean;
  uniform: boolean;
};

export type DrawingTiming = { at: number; duration?: number; ink?: ReplayInk };
export type Timed = { timing?: DrawingTiming };

export function scheduleReplay<T extends Timed>(objects: T[]) {
  const timed = objects
    .filter((o) => Number.isFinite(o.timing?.at))
    .sort((a, b) => a.timing!.at - b.timing!.at);
  let end = 0,
    skipped = 0;
  const entries = timed.map((object) => {
    const at = Math.max(0, object.timing!.at);
    const duration = Math.max(0, Number(object.timing!.duration) || 0);
    if (at - end > 2000) skipped += at - end - 500;
    end = Math.max(end, at + duration);
    return { object, start: at - skipped, duration };
  });
  let tail = end - skipped;
  for (const object of objects) {
    if (Number.isFinite(object.timing?.at)) continue;
    entries.push({ object, start: tail, duration: 0 });
    tail += 80;
  }
  return { entries, duration: tail + 350 };
}

export function strokeDistances(points: InkPoint[]) {
  let length = 0;
  return points.map((p, i) => {
    if (i) length += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    return length;
  });
}

export function strokePrefix(
  points: InkPoint[],
  distances: number[],
  fraction: number,
) {
  const end = (distances.at(-1) ?? 0) * Math.min(1, Math.max(0, fraction));
  const i = distances.findIndex((d) => d > end);
  if (i < 1) return points;
  const a = points[i - 1],
    b = points[i];
  const t = (end - distances[i - 1]) / (distances[i] - distances[i - 1]);
  return [
    ...points.slice(0, i),
    {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      pressure: a.pressure + (b.pressure - a.pressure) * t,
    },
  ];
}
