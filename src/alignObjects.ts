export type Box = { left: number; top: number; width: number; height: number };

export const EDGES = [
  "left",
  "center",
  "right",
  "top",
  "middle",
  "bottom",
] as const;
export type Edge = (typeof EDGES)[number];

export function around(boxes: Box[]): Box {
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  return {
    left,
    top,
    width: Math.max(...boxes.map((box) => box.left + box.width)) - left,
    height: Math.max(...boxes.map((box) => box.top + box.height)) - top,
  };
}

// How far a box moves to reach an edge, or the middle, of a frame.
export function alignShift(edge: Edge, box: Box, frame: Box) {
  const part = {
    left: 0,
    center: 0.5,
    right: 1,
    top: 0,
    middle: 0.5,
    bottom: 1,
  }[edge];
  return edge === "left" || edge === "center" || edge === "right"
    ? { x: frame.left - box.left + part * (frame.width - box.width), y: 0 }
    : { x: 0, y: frame.top - box.top + part * (frame.height - box.height) };
}
