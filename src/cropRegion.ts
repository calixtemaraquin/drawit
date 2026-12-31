import type { ClipPoint, ClipRegion } from "./pdfClip";

export const WHOLE_PAGE = { x: 0, y: 0, width: 1, height: 1 };

// The sides a handle moves: -1 for left or top, 1 for right or bottom.
export type CropHandle = { x: -1 | 0 | 1; y: -1 | 0 | 1 };

// One line of text on an A4 page is about this high.
const SMALLEST = 0.015;

function moveSide(start: number, size: number, which: number, to: number) {
  const end = start + size;
  if (which < 0) {
    const next = Math.max(0, Math.min(end - SMALLEST, to));
    return [next, end - next];
  }
  if (which > 0)
    return [start, Math.min(1, Math.max(start + SMALLEST, to)) - start];
  return [start, size];
}

// Brings the sides of a handle to a point, inside the page.
export function moveHandle(
  region: ClipRegion,
  handle: CropHandle,
  to: ClipPoint,
): ClipRegion {
  const [x, width] = moveSide(region.x, region.width, handle.x, to.x);
  const [y, height] = moveSide(region.y, region.height, handle.y, to.y);
  return { x, y, width, height };
}
