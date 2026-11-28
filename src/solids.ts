// Solids drawn as school textbooks do: visible edges solid, hidden edges
// dashed, either in cavalier perspective or in a free orthographic view.
// Coordinates: x to the right, y up, z away from the viewer.

export const SOLID_KINDS = [
  "cube",
  "box",
  "pyramid",
  "prism",
  "tetrahedron",
  "cylinder",
  "cone",
  "sphere",
] as const;
export type SolidKind = (typeof SOLID_KINDS)[number];

export type View =
  | { kind: "cavalier"; angle: number; ratio: number }
  | { kind: "free"; yaw: number; pitch: number };

export const CAVALIER: View = { kind: "cavalier", angle: 45, ratio: 0.5 };

export type SolidSpec = {
  kind: SolidKind;
  width: number;
  depth: number;
  height: number;
};

type Vec = [number, number, number];
export type Point = { x: number; y: number };
export type Drawing = {
  visible: Point[][];
  hidden: Point[][];
  labels: { name: string; x: number; y: number }[];
};

type Mesh = {
  vertices: Vec[];
  faces: number[][];
  // Vertex names for polyhedra, in the order of `vertices`.
  names?: string[];
  // Edges between these faces only show as an outline.
  smooth?: (a: number, b: number) => boolean;
};

const SEGMENTS = 72;

function box(width: number, depth: number, height: number): Mesh {
  // ABCD at the bottom, EFGH above them, as in French textbooks.
  const vertices: Vec[] = [
    [0, 0, 0],
    [width, 0, 0],
    [width, 0, depth],
    [0, 0, depth],
    [0, height, 0],
    [width, height, 0],
    [width, height, depth],
    [0, height, depth],
  ];
  const faces = [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7],
  ];
  return { vertices, faces, names: [..."ABCDEFGH"] };
}

function circle(radius: number, y: number, cx: number, cz: number): Vec[] {
  return Array.from({ length: SEGMENTS }, (_, i) => {
    const angle = (i / SEGMENTS) * Math.PI * 2;
    return [cx + radius * Math.cos(angle), y, cz + radius * Math.sin(angle)];
  });
}

function mesh(spec: SolidSpec): Mesh {
  const { width: w, depth: d, height: h } = spec;
  switch (spec.kind) {
    case "cube":
      return box(w, w, w);
    case "box":
      return box(w, d, h);
    case "pyramid":
      return {
        vertices: [
          [0, 0, 0],
          [w, 0, 0],
          [w, 0, d],
          [0, 0, d],
          [w / 2, h, d / 2],
        ],
        faces: [
          [0, 1, 2, 3],
          [0, 1, 4],
          [1, 2, 4],
          [2, 3, 4],
          [3, 0, 4],
        ],
        names: [..."ABCDS"],
      };
    case "prism":
      return {
        vertices: [
          [0, 0, 0],
          [w, 0, 0],
          [w / 2, h, 0],
          [0, 0, d],
          [w, 0, d],
          [w / 2, h, d],
        ],
        faces: [
          [0, 1, 2],
          [3, 4, 5],
          [0, 1, 4, 3],
          [1, 2, 5, 4],
          [2, 0, 3, 5],
        ],
        names: [..."ABCDEF"],
      };
    case "tetrahedron":
      return {
        vertices: [
          [0, 0, 0],
          [w, 0, 0],
          [w / 2, 0, d],
          [w / 2, h, d / 3],
        ],
        faces: [
          [0, 1, 2],
          [0, 1, 3],
          [1, 2, 3],
          [2, 0, 3],
        ],
        names: [..."ABCD"],
      };
    case "cylinder":
    case "cone": {
      const radius = w / 2;
      const bottom = circle(radius, 0, radius, radius);
      const top: Vec[] =
        spec.kind === "cylinder"
          ? circle(radius, h, radius, radius)
          : [[radius, h, radius]];
      const vertices = [...bottom, ...top];
      const faces: number[][] = [bottom.map((_, i) => i)];
      if (spec.kind === "cylinder") {
        faces.push(top.map((_, i) => SEGMENTS + i));
        for (let i = 0; i < SEGMENTS; i++) {
          const j = (i + 1) % SEGMENTS;
          faces.push([i, j, SEGMENTS + j, SEGMENTS + i]);
        }
      } else
        for (let i = 0; i < SEGMENTS; i++)
          faces.push([i, (i + 1) % SEGMENTS, SEGMENTS]);
      // Side faces start after the base faces.
      const firstSide = spec.kind === "cylinder" ? 2 : 1;
      return {
        vertices,
        faces,
        smooth: (a, b) => a >= firstSide && b >= firstSide,
      };
    }
    case "sphere":
      return { vertices: [], faces: [] };
  }
}

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const centroid = (points: Vec[]): Vec =>
  points
    .reduce<Vec>(
      (sum, point) => [sum[0] + point[0], sum[1] + point[1], sum[2] + point[2]],
      [0, 0, 0],
    )
    .map((value) => value / points.length) as Vec;

// Projects a point and returns the direction the viewer looks along.
export function projector(view: View, center: Vec) {
  if (view.kind === "cavalier") {
    const angle = (view.angle * Math.PI) / 180;
    const dx = view.ratio * Math.cos(angle);
    const dy = view.ratio * Math.sin(angle);
    return {
      project: ([x, y, z]: Vec): Point => ({ x: x + z * dx, y: y + z * dy }),
      sight: [-dx, -dy, 1] as Vec,
      rotate: (vector: Vec) => vector,
    };
  }
  const yaw = (view.yaw * Math.PI) / 180;
  const pitch = (view.pitch * Math.PI) / 180;
  const rotate = ([x, y, z]: Vec): Vec => {
    const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
    const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
    return [
      x1,
      y * Math.cos(pitch) + z1 * Math.sin(pitch),
      -y * Math.sin(pitch) + z1 * Math.cos(pitch),
    ];
  };
  return {
    project: (point: Vec): Point => {
      const [x, y] = rotate(sub(point, center));
      return { x, y };
    },
    sight: [0, 0, 1] as Vec,
    rotate,
  };
}

// Joins segments that meet end to end, so dashes run along whole curves.
function chain(segments: [Point, Point][]): Point[][] {
  const key = (point: Point) =>
    `${Math.round(point.x * 1000)},${Math.round(point.y * 1000)}`;
  const remaining = [...segments];
  const lines: Point[][] = [];
  while (remaining.length) {
    const [start, end] = remaining.pop()!;
    const line = [start, end];
    let grown = true;
    while (grown) {
      grown = false;
      for (let i = 0; i < remaining.length; i++) {
        const [a, b] = remaining[i];
        const head = key(line[0]);
        const tail = key(line[line.length - 1]);
        if (key(a) === tail) line.push(b);
        else if (key(b) === tail) line.push(a);
        else if (key(b) === head) line.unshift(a);
        else if (key(a) === head) line.unshift(b);
        else continue;
        remaining.splice(i, 1);
        grown = true;
        break;
      }
    }
    lines.push(line);
  }
  return lines;
}

function sphere(radius: number, view: View): Drawing {
  const center: Vec = [radius, radius, radius];
  const { project, sight, rotate } = projector(view, center);
  const middle = project(center);
  const outline = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
    const angle = (i / SEGMENTS) * Math.PI * 2;
    return {
      x: middle.x + radius * Math.cos(angle),
      y: middle.y + radius * Math.sin(angle),
    };
  });
  const visible: [Point, Point][] = [];
  const hidden: [Point, Point][] = [];
  const equator = circle(radius, radius, radius, radius);
  equator.forEach((point, i) => {
    const next = equator[(i + 1) % SEGMENTS];
    const normal = rotate(sub(centroid([point, next]), center));
    (dot(normal, sight) < 0 ? visible : hidden).push([
      project(point),
      project(next),
    ]);
  });
  return {
    visible: [outline, ...chain(visible)],
    hidden: chain(hidden),
    labels: [],
  };
}

// Places a vertex name in the widest free angle between its edges, leaning
// away from the middle of the figure.
function labelDirection(edges: number[], outward: number) {
  if (!edges.length) return outward;
  const sorted = [...edges].sort((a, b) => a - b);
  let best = outward;
  let score = -Infinity;
  sorted.forEach((angle, index) => {
    const next =
      index + 1 < sorted.length ? sorted[index + 1] : sorted[0] + Math.PI * 2;
    const gap = next - angle;
    const bisector = angle + gap / 2;
    const value = gap + (Math.PI / 3) * Math.cos(bisector - outward);
    if (value > score) {
      score = value;
      best = bisector;
    }
  });
  return best;
}

export function solidDrawing(
  spec: SolidSpec,
  view: View,
  labelled = false,
): Drawing {
  if (spec.kind === "sphere") return sphere(spec.width / 2, view);
  const { vertices, faces, names, smooth } = mesh(spec);
  const center = centroid(vertices);
  const { project, sight, rotate } = projector(view, center);
  const facing = faces.map((face) => {
    const points = face.map((index) => vertices[index]);
    let normal = cross(sub(points[1], points[0]), sub(points[2], points[0]));
    if (dot(normal, sub(centroid(points), center)) < 0)
      normal = normal.map((value) => -value) as Vec;
    return dot(rotate(normal), sight) < 0;
  });
  const edges = new Map<string, { a: number; b: number; faces: number[] }>();
  faces.forEach((face, index) =>
    face.forEach((a, i) => {
      const b = face[(i + 1) % face.length];
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      const edge = edges.get(key) ?? { a, b, faces: [] };
      edge.faces.push(index);
      edges.set(key, edge);
    }),
  );
  const visible: [Point, Point][] = [];
  const hidden: [Point, Point][] = [];
  for (const { a, b, faces: around } of edges.values()) {
    const seen = around.filter((face) => facing[face]).length;
    if (around.length === 2 && smooth?.(around[0], around[1])) {
      // A smooth side only shows where it turns away: its outline.
      if (seen === 1)
        visible.push([project(vertices[a]), project(vertices[b])]);
      continue;
    }
    (seen ? visible : hidden).push([
      project(vertices[a]),
      project(vertices[b]),
    ]);
  }
  const projected = vertices.map(project);
  const middle = centroid(projected.map(({ x, y }) => [x, y, 0] as Vec));
  const neighbours = vertices.map(() => new Set<number>());
  for (const { a, b } of edges.values()) {
    neighbours[a].add(b);
    neighbours[b].add(a);
  }
  const labels =
    labelled && names
      ? names.map((name, index) => {
          const { x, y } = projected[index];
          const direction = labelDirection(
            [...neighbours[index]].map((other) =>
              Math.atan2(projected[other].y - y, projected[other].x - x),
            ),
            Math.atan2(y - middle[1], x - middle[0]),
          );
          return {
            name,
            x: x + Math.cos(direction) * 0.4,
            y: y + Math.sin(direction) * 0.4,
          };
        })
      : [];
  return { visible: chain(visible), hidden: chain(hidden), labels };
}

export type SurfaceFace = { points: Point[]; light: number };

// A height map z = f(x, y), drawn back to front so nearer cells hide the
// ones behind. Returns the cells and the height scale that was applied.
export function surfaceDrawing(
  height: (x: number, y: number) => number,
  view: Extract<View, { kind: "free" }>,
  range = 3,
  steps = 24,
) {
  const size = (range * 2) / steps;
  const values: number[][] = [];
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i <= steps; i++) {
    values.push([]);
    for (let j = 0; j <= steps; j++) {
      const value = height(-range + i * size, -range + j * size);
      const finite = Number.isFinite(value) ? value : NaN;
      values[i].push(finite);
      if (Number.isFinite(finite)) {
        low = Math.min(low, finite);
        high = Math.max(high, finite);
      }
    }
  }
  if (!Number.isFinite(low)) return { faces: [], scale: 1 };
  // Very tall surfaces are flattened to stay as tall as they are wide.
  const scale = high - low > range * 2 ? (range * 2) / (high - low) : 1;
  const middle = (low + high) / 2;
  // Mathematical axes: x right, y into the page, z up.
  const point = (i: number, j: number): Vec => [
    -range + i * size,
    (values[i][j] - middle) * scale,
    -range + j * size,
  ];
  const { project, rotate } = projector(view, [0, 0, 0]);
  const light: Vec = [-0.4, 0.8, -0.45];
  const lightLength = Math.hypot(...light);
  const cells: (SurfaceFace & { depth: number })[] = [];
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < steps; j++) {
      const corners = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ];
      if (corners.some(([a, b]) => !Number.isFinite(values[a][b]))) continue;
      const points = corners.map(([a, b]) => point(a, b));
      const normal = cross(
        sub(points[2], points[0]),
        sub(points[3], points[1]),
      );
      const length = Math.hypot(...normal) || 1;
      cells.push({
        points: points.map(project),
        depth: centroid(points.map(rotate))[2],
        light: Math.abs(dot(normal, light)) / (length * lightLength),
      });
    }
  cells.sort((a, b) => b.depth - a.depth);
  return {
    faces: cells.map(({ points, light }) => ({ points, light })),
    scale,
  };
}
