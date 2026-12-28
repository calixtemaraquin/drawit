import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { corners, follow, onSheet, place } =
  await loadSource("../src/geometry.ts");

const CM = 50;
const near = (actual, x, y) => {
  assert.ok(
    Math.hypot(actual.x - x, actual.y - y) < 0.01,
    `${actual.x}, ${actual.y} is not ${x}, ${y}`,
  );
};
const ruler = { tool: "ruler", x: 100, y: 100, angle: 0, size: 5 };
const compass = { tool: "compass", x: 0, y: 0, angle: 0, size: 2 };

test("an instrument turns around its zero, counterclockwise as in class", () => {
  near(onSheet(ruler, CM, { x: 2, y: 0 }), 200, 100);
  near(onSheet({ ...ruler, angle: 90 }, CM, { x: 2, y: 0 }), 100, 0);
});

test("it lands in the middle of the screen", () => {
  for (const tool of ["ruler", "square", "compass"]) {
    const instrument = place(tool, { x: 700, y: 400 }, CM);
    assert.equal(instrument.tool, tool);
    const shape = corners(tool).map((corner) =>
      onSheet(instrument, CM, corner),
    );
    if (!shape.length) {
      near(instrument, 700, 400);
      continue;
    }
    const middle = (axis) =>
      (Math.min(...shape.map((p) => p[axis])) +
        Math.max(...shape.map((p) => p[axis]))) /
      2;
    near({ x: middle("x"), y: middle("y") }, 700, 400);
  }
});

test("a stroke that starts by the edge stays on it, up to its ends", () => {
  const along = follow(ruler, CM, { x: 150, y: 92 }, 10);
  near(along({ x: 150, y: 92 })[0], 150, 100);
  near(along({ x: 300, y: 140 })[0], 300, 100);
  near(along({ x: -50, y: 90 })[0], 100, 100);
  near(along({ x: 5000, y: 90 })[0], 100 + 15 * CM, 100);
  // Turned by 45°, the line goes up to the right.
  const slope = follow({ ...ruler, angle: 45 }, CM, { x: 150, y: 50 }, 10);
  near(slope({ x: 200, y: 20 })[0], 190, 10);
});

test("a stroke that starts elsewhere is free", () => {
  assert.equal(follow(ruler, CM, { x: 150, y: 80 }, 10), undefined);
  assert.equal(follow(compass, CM, { x: 0, y: 0 }, 10), undefined);
  assert.equal(follow(compass, CM, { x: 120, y: 0 }, 10), undefined);
});

test("the set square guides along its three sides", () => {
  const square = { ...ruler, tool: "square" };
  near(
    follow(square, CM, { x: 200, y: 103 }, 10)({ x: 260, y: 50 })[0],
    260,
    100,
  );
  near(follow(square, CM, { x: 97, y: 0 }, 10)({ x: 60, y: -20 })[0], 100, -20);
  const [, right, top] = corners("square").map((p) => onSheet(square, CM, p));
  const middle = { x: (right.x + top.x) / 2, y: (right.y + top.y) / 2 };
  near(follow(square, CM, middle, 10)(middle)[0], middle.x, middle.y);
});

test("a compass follows its circle without cutting corners", () => {
  const turn = follow(compass, CM, { x: 104, y: 0 }, 10);
  near(turn({ x: 104, y: 0 })[0], 100, 0);
  // A quick quarter turn: one point here, the next a quarter further.
  const points = turn({ x: 0, y: -300 }, { x: 100, y: 0 });
  assert.ok(points.length > 20);
  for (const { x, y } of points)
    assert.ok(Math.abs(Math.hypot(x, y) - 100) < 0.01);
  near(points.at(-1), 0, -100);
  // It takes the short way across the end of the turn.
  const back = turn({ x: -100, y: 10 }, { x: -100, y: -10 });
  assert.ok(back.length < 10 && back.every(({ x }) => x < 0));
});
