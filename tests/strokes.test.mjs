import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";
const { recognizeShape, strokePath } = await loadSource("../src/strokes.ts");
const point = (x, y) => ({ x, y, pressure: 0.5 });

test("a nearly horizontal line snaps without losing its endpoints", () => {
  const points = Array.from({ length: 40 }, (_, i) =>
    point(50 + i * 5, 80 + Math.sin(i) + i * 0.1),
  );
  const shape = recognizeShape(points);
  assert.equal(shape.kind, "line");
  assert.equal(shape.start.x, 50);
  assert.equal(shape.end.x, 245);
  assert.equal(shape.end.y, shape.start.y);
});
test("a hand drawn table outline becomes a rectangle", () => {
  const points = [];
  for (let i = 0; i <= 20; i++) points.push(point(i * 10, Math.sin(i)));
  for (let i = 0; i <= 10; i++) points.push(point(200 + Math.sin(i), i * 10));
  for (let i = 20; i >= 0; i--) points.push(point(i * 10, 100 + Math.sin(i)));
  for (let i = 10; i >= 0; i--) points.push(point(Math.sin(i), i * 10));
  const shape = recognizeShape(points);
  assert.equal(shape.kind, "rectangle");
  assert.ok(Math.abs(shape.width - 200) < 4);
  assert.ok(Math.abs(shape.height - 100) < 4);
});
test("circles, handwriting and tiny marks are not turned into rectangles or lines", () => {
  const circle = Array.from({ length: 80 }, (_, i) =>
    point(
      100 + 70 * Math.cos((i / 79) * Math.PI * 2),
      100 + 70 * Math.sin((i / 79) * Math.PI * 2),
    ),
  );
  const wave = Array.from({ length: 80 }, (_, i) =>
    point(i * 3, Math.sin(i / 5) * 25),
  );
  assert.equal(recognizeShape(circle), null);
  assert.equal(recognizeShape(wave), null);
  assert.equal(
    recognizeShape([point(0, 0), point(1, 0), point(2, 0), point(3, 0)]),
    null,
  );
});
test("dots and pressure strokes produce closed, finite paths", () => {
  for (const points of [
    [point(12, 14)],
    [
      point(0, 0),
      { x: 10, y: 20, pressure: 0.1 },
      { x: 50, y: 40, pressure: 0.9 },
    ],
  ]) {
    const path = strokePath(points, 8, 0.3, true, true);
    assert.match(path, /^M /);
    assert.match(path, /Z$/);
    assert.doesNotMatch(path, /NaN|Infinity/);
  }
});
test("eraser diameter is independent of pressure", () => {
  const a = [point(10, 10), point(100, 10)];
  const b = a.map((p) => ({ ...p, pressure: 0.1 }));
  assert.equal(
    strokePath(a, 40, 0, true, true, true),
    strokePath(b, 40, 0, true, true, true),
  );
});
