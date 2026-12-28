export type GeometryTool = "ruler" | "square" | "compass";
type Point = { x: number; y: number };
// Lies on the sheet at its zero, its right angle or its needle, and turns
// around it. The angle is in degrees, counterclockwise as in class; the size,
// in centimetres, is the length to draw or the radius.
export type Instrument = Point & {
  tool: GeometryTool;
  angle: number;
  size: number;
};
// Where a stroke goes when the pen goes there.
export type Follow = (to: Point, from?: Point) => Point[];

// The outline in centimetres, clockwise from the zero.
export function corners(tool: GeometryTool): Point[] {
  if (tool === "compass") return [];
  return tool === "ruler"
    ? [
        { x: 0, y: 0 },
        { x: 15, y: 0 },
        { x: 15, y: 2.6 },
        { x: 0, y: 2.6 },
      ]
    : [
        { x: 0, y: 0 },
        { x: 12, y: 0 },
        { x: 0, y: -7 },
      ];
}

// Where the hand takes hold of it: the edges are left to the pen.
export function grip(tool: GeometryTool, inset: number): Point[] {
  const outline = corners(tool);
  if (tool === "ruler")
    return outline.map(({ x, y }) => ({
      x: x ? x - inset : inset,
      y: y ? y - inset : inset,
    }));
  // A triangle shrinks around the centre of the circle it holds.
  const radius = (12 + 7 - Math.hypot(12, 7)) / 2;
  const scale = 1 - inset / radius;
  return outline.map(({ x, y }) => ({
    x: radius + (x - radius) * scale,
    y: -radius + (y + radius) * scale,
  }));
}

export function place(
  tool: GeometryTool,
  center: Point,
  cm: number,
): Instrument {
  const middle = { ruler: [7.5, 1.3], square: [6, -3.5], compass: [0, 0] };
  const [x, y] = middle[tool];
  return {
    tool,
    x: center.x - x * cm,
    y: center.y - y * cm,
    angle: 0,
    size: 5,
  };
}

export function onSheet(
  { x, y, angle }: Instrument,
  cm: number,
  point: Point,
): Point {
  const turn = (-angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(turn) * cm, Math.sin(turn) * cm];
  return {
    x: x + point.x * cos - point.y * sin,
    y: y + point.x * sin + point.y * cos,
  };
}

function alongSegment(a: Point, b: Point): Follow {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  return (to) => {
    const share = ((to.x - a.x) * dx + (to.y - a.y) * dy) / (dx * dx + dy * dy);
    const kept = Math.max(0, Math.min(1, share));
    return [{ x: a.x + kept * dx, y: a.y + kept * dy }];
  };
}

function alongCircle(center: Point, radius: number): Follow {
  const angleOf = ({ x, y }: Point) => Math.atan2(y - center.y, x - center.x);
  return (to, from) => {
    const end = angleOf(to);
    const start = from ? angleOf(from) : end;
    // The short way round.
    const turn = Math.atan2(Math.sin(end - start), Math.cos(end - start));
    // A quick hand leaves few points: the arc between them needs its own.
    const steps = Math.max(1, Math.ceil(Math.abs(turn) / 0.05));
    return Array.from({ length: steps }, (_, index) => {
      const angle = start + (turn * (index + 1)) / steps;
      return {
        x: center.x + radius * Math.cos(angle),
        y: center.y + radius * Math.sin(angle),
      };
    });
  };
}

// The edge a stroke follows when it starts within `reach` of it.
export function follow(
  instrument: Instrument,
  cm: number,
  start: Point,
  reach: number,
): Follow | undefined {
  const shape = corners(instrument.tool).map((corner) =>
    onSheet(instrument, cm, corner),
  );
  const edges =
    instrument.tool === "compass"
      ? [alongCircle(instrument, instrument.size * cm)]
      : shape.map((corner, index) =>
          alongSegment(corner, shape[(index + 1) % shape.length]),
        );
  let nearest: Follow | undefined;
  let best = reach;
  for (const edge of edges) {
    const [point] = edge(start);
    const distance = Math.hypot(point.x - start.x, point.y - start.y);
    if (distance > best) continue;
    best = distance;
    nearest = edge;
  }
  return nearest;
}
