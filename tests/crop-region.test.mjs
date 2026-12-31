import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { moveHandle } = await loadSource("../src/cropRegion.ts");
const { textInParts } = await loadSource("../src/exerciseDetection.ts");

const region = { x: 0.2, y: 0.3, width: 0.5, height: 0.4 };
const near = (actual, expected) => {
  for (const key of ["x", "y", "width", "height"])
    assert.ok(
      Math.abs(actual[key] - expected[key]) < 1e-9,
      `${key}: ${actual[key]} instead of ${expected[key]}`,
    );
};

test("a handle moves its sides and leaves the others in place", () => {
  near(moveHandle(region, { x: 0, y: -1 }, { x: 0.9, y: 0.1 }), {
    ...region,
    y: 0.1,
    height: 0.6,
  });
  near(moveHandle(region, { x: 1, y: 0 }, { x: 0.9, y: 0.9 }), {
    ...region,
    width: 0.7,
  });
  near(moveHandle(region, { x: -1, y: 1 }, { x: 0.1, y: 0.8 }), {
    x: 0.1,
    y: 0.3,
    width: 0.6,
    height: 0.5,
  });
});

test("a frame stays on its page and never turns inside out", () => {
  near(moveHandle(region, { x: -1, y: -1 }, { x: -2, y: -2 }), {
    x: 0,
    y: 0,
    width: 0.7,
    height: 0.7,
  });
  near(moveHandle(region, { x: 1, y: 1 }, { x: 3, y: 3 }), {
    ...region,
    width: 0.8,
    height: 0.7,
  });
  near(moveHandle(region, { x: 0, y: -1 }, { x: 0, y: 0.95 }), {
    ...region,
    y: 0.685,
    height: 0.015,
  });
  near(moveHandle(region, { x: 0, y: 1 }, { x: 0, y: 0 }), {
    ...region,
    height: 0.015,
  });
});

test("the words of an exercise follow its frame, on every page", () => {
  const line = (text, x, y) => ({ text, x, y, width: 40, height: 10 });
  const pages = [
    {
      width: 100,
      height: 200,
      lines: [
        line("second", 5, 60),
        line("first", 5, 40),
        line("right column", 55, 40),
        line("next exercise", 5, 120),
      ],
    },
    { width: 100, height: 200, lines: [line("the  end", 5, 10)] },
  ];
  const parts = [
    { pageNumber: 1, region: { x: 0, y: 0.1, width: 0.5, height: 0.4 } },
    { pageNumber: 2, region: { x: 0, y: 0, width: 1, height: 1 } },
  ];
  assert.equal(textInParts(pages, parts), "first second the end");
});
