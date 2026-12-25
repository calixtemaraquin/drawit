import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { curveDrawing, curveLines, graduations, validWindow } =
  await loadSource("../src/curve.ts");
const { compileExpression } = await loadSource("../src/mathExpression.ts");

const view = { xMin: -5, xMax: 5, yMin: -5, yMax: 5 };
const lines = (formula, window = view) => {
  const f = compileExpression(formula, ["x"]);
  return curveLines((x) => f({ x }), window);
};
const near = (actual, expected, tolerance = 0.02) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} is not close to ${expected}`,
  );

test("a parabola is one line cut at the top of the window", () => {
  const [parabola, ...others] = lines("x^2");
  assert.equal(others.length, 0);
  near(parabola[0].x, -Math.sqrt(5));
  near(parabola.at(-1).x, Math.sqrt(5));
  assert.equal(parabola[0].y, 5);
  assert.equal(parabola.at(-1).y, 5);
  near(Math.min(...parabola.map(({ y }) => y)), 0);
});

test("a line breaks at an asymptote instead of crossing it", () => {
  const branches = lines("1/x");
  assert.equal(branches.length, 2);
  assert.ok(branches[0].every(({ x, y }) => x < 0 && y < 0));
  assert.ok(branches[1].every(({ x, y }) => x > 0 && y > 0));
  near(branches[0].at(-1).y, -5, 0.3);
  near(branches[1][0].y, 5, 0.3);
  // An asymptote that no sample hits exactly.
  assert.equal(lines("1/(x - 0.123)").length, 2);
  // tan has asymptotes at ±π/2 and ±3π/2.
  assert.equal(lines("tan(x)").length, 5);
});

test("undefined parts are left out and steep parts stay whole", () => {
  const [root, ...none] = lines("sqrt(x)");
  assert.equal(none.length, 0);
  near(root[0].x, 0);
  const [logarithm] = lines("ln(x)");
  near(logarithm[0].y, -5, 0.3);
  assert.equal(lines("sqrt(-1 - x^2)").length, 0);
  assert.equal(lines("x^2 + 10").length, 0);
  assert.equal(lines("100x").length, 1);
  assert.equal(lines("floor(x)").length, 10);
});

test("every point stays in the window and hard formulas stay light", () => {
  for (const formula of ["tan(x)", "1/x", "sin(500x)", "exp(x)", "x^x"]) {
    const points = lines(formula).flat();
    assert.ok(points.length < 100_000, `${formula}: ${points.length}`);
    for (const { x, y } of points)
      assert.ok(
        x >= -5 - 1e-9 && x <= 5 + 1e-9 && y >= -5 && y <= 5,
        `${formula}: ${x}, ${y}`,
      );
  }
});

test("graduations use round steps", () => {
  assert.deepEqual(graduations(-2, 2), [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2]);
  assert.deepEqual(graduations(0, 100).slice(0, 3), [0, 10, 20]);
  assert.deepEqual(graduations(0, 0.3), [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3]);
  assert.deepEqual(graduations(-2.5, 2.5, 5), [-2, -1, 0, 1, 2]);
  for (const span of [0.001, 0.7, 3, 9.99, 42, 1e6])
    assert.ok(graduations(0, span).length <= 11);
});

test("axes stay in the drawing when zero is outside the window", () => {
  const drawing = curveDrawing((x) => x, {
    xMin: 2,
    xMax: 8,
    yMin: 1,
    yMax: 9,
  });
  assert.deepEqual(drawing.axes[0][0], { x: 0, y: 0 });
  assert.ok(drawing.labels.some(({ name }) => name === "2"));
  assert.ok(!drawing.labels.some(({ name }) => name === "0"));
});

test("a window needs finite bounds in order", () => {
  assert.equal(validWindow(view), true);
  assert.equal(validWindow({ ...view, xMax: -5 }), false);
  assert.equal(validWindow({ ...view, yMin: NaN }), false);
  assert.equal(validWindow({ ...view, xMax: 1e9 }), false);
});
