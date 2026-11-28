import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { CAVALIER, solidDrawing, surfaceDrawing } =
  await loadSource("../src/solids.ts");

const segments = (lines) =>
  lines.reduce((count, line) => count + line.length - 1, 0);
const near = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
const shift = 0.5 * Math.SQRT1_2;

test("a cube in cavalier perspective hides the three edges at D", () => {
  const drawing = solidDrawing(
    { kind: "cube", width: 4, depth: 4, height: 4 },
    CAVALIER,
    true,
  );
  assert.equal(segments(drawing.visible), 9);
  assert.equal(segments(drawing.hidden), 3);
  // D is the back bottom left corner: (0, 0, 4) moves up and right by 4 × 0.5.
  const d = { x: 4 * shift, y: 4 * shift };
  for (const line of drawing.hidden)
    assert.ok(line.some((point) => near(point, d)));
  assert.deepEqual(
    drawing.labels.map((label) => label.name),
    [..."ABCDEFGH"],
  );
  // Labels sit just outside their vertex.
  const a = drawing.labels[0];
  assert.ok(a.x < 0 && a.y < 0);
});

test("a box seen in a free view still hides exactly one corner", () => {
  const drawing = solidDrawing(
    { kind: "box", width: 5, depth: 3, height: 2 },
    { kind: "free", yaw: 30, pitch: 20 },
  );
  assert.equal(segments(drawing.visible), 9);
  assert.equal(segments(drawing.hidden), 3);
});

test("pyramids, prisms and tetrahedra hide their back edges", () => {
  const hiddenEdges = (kind) =>
    segments(
      solidDrawing({ kind, width: 4, depth: 4, height: 5 }, CAVALIER).hidden,
    );
  // The back left base corner of the pyramid hides two base edges and one
  // lateral edge.
  assert.equal(hiddenEdges("pyramid"), 3);
  assert.equal(hiddenEdges("prism"), 3);
  // Only the front face of the tetrahedron faces the viewer: the three edges
  // to the back vertex C are dashed.
  assert.equal(hiddenEdges("tetrahedron"), 3);
  const pyramid = solidDrawing(
    { kind: "pyramid", width: 4, depth: 4, height: 5 },
    CAVALIER,
    true,
  );
  const apex = pyramid.labels.find((label) => label.name === "S");
  assert.ok(apex.y > 5);
});

test("a cylinder shows two outline generators and dashes the back of its base", () => {
  const drawing = solidDrawing(
    { kind: "cylinder", width: 4, depth: 4, height: 6 },
    CAVALIER,
  );
  const generators = drawing.visible
    .flatMap((line) => line.slice(1).map((point, i) => [line[i], point]))
    .filter(
      ([a, b]) =>
        Math.abs(a.x - b.x) < 1e-9 && Math.abs(Math.abs(b.y - a.y) - 6) < 1e-9,
    );
  assert.equal(generators.length, 2);
  const hidden = segments(drawing.hidden);
  assert.ok(hidden >= 30 && hidden <= 42, `hidden ${hidden}`);
  // The hidden part of the base is one continuous dashed curve.
  assert.equal(drawing.hidden.length, 1);
});

test("a cone outlines its sides from the apex", () => {
  const drawing = solidDrawing(
    { kind: "cone", width: 4, depth: 4, height: 6 },
    { kind: "free", yaw: 20, pitch: 15 },
  );
  const apexLines = drawing.visible.filter((line) =>
    line.some((point) => point.y > 2.5),
  );
  assert.ok(apexLines.length >= 1);
  assert.ok(segments(drawing.hidden) > 0);
});

test("a sphere has a round outline and a half-hidden equator", () => {
  const drawing = solidDrawing(
    { kind: "sphere", width: 4, depth: 4, height: 4 },
    { kind: "free", yaw: 0, pitch: 20 },
  );
  const [outline] = drawing.visible;
  assert.equal(outline.length, 73);
  for (const point of outline)
    assert.ok(Math.abs(Math.hypot(point.x, point.y) - 2) < 1e-9);
  assert.equal(segments(drawing.hidden), 36);
});

test("surfaces are drawn back to front and tall ones are flattened", () => {
  const { faces, scale } = surfaceDrawing(
    (x, y) => (x * x - y * y) / 4,
    { kind: "free", yaw: 35, pitch: 25 },
    2,
    10,
  );
  assert.equal(faces.length, 100);
  assert.equal(scale, 1);
  for (const face of faces) {
    assert.equal(face.points.length, 4);
    assert.ok(face.light >= 0 && face.light <= 1);
  }
  const tall = surfaceDrawing((x) => 100 * x, {
    kind: "free",
    yaw: 0,
    pitch: 0,
  });
  assert.ok(tall.scale < 0.02);
  const holes = surfaceDrawing(
    (x) => Math.sqrt(x),
    {
      kind: "free",
      yaw: 0,
      pitch: 0,
    },
    3,
    6,
  );
  assert.equal(holes.faces.length, 18);
});
