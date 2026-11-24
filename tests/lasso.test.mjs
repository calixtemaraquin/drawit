import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const { insideLasso } = await loadSource("../src/lassoGeometry.ts");

test("lasso contains enclosed points and the boundary, including concave paths", () => {
  const polygon = [
    { x: 0, y: 0 },
    { x: 8, y: 0 },
    { x: 8, y: 2 },
    { x: 3, y: 2 },
    { x: 3, y: 8 },
    { x: 0, y: 8 },
    { x: 0, y: 0 },
  ];
  assert.equal(insideLasso({ x: 1, y: 6 }, polygon), true);
  assert.equal(insideLasso({ x: 5, y: 2 }, polygon), true);
  assert.equal(insideLasso({ x: 5, y: 6 }, polygon), false);
  assert.equal(insideLasso({ x: 30, y: 3 }, polygon), false);
  assert.equal(insideLasso({ x: 0, y: 0 }, polygon.slice(0, 2)), false);
});
