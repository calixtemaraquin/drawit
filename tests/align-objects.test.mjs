import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./load-source.mjs";

const { EDGES, alignShift, around } = await loadSource("../src/alignObjects");

const frame = { left: 100, top: 200, width: 400, height: 300 };
const box = { left: 0, top: 0, width: 40, height: 20 };

test("brings a box to each edge and to each middle of a frame", () => {
  assert.deepEqual(
    EDGES.map((edge) => [edge, alignShift(edge, box, frame)]),
    [
      ["left", { x: 100, y: 0 }],
      ["center", { x: 280, y: 0 }],
      ["right", { x: 460, y: 0 }],
      ["top", { x: 0, y: 200 }],
      ["middle", { x: 0, y: 340 }],
      ["bottom", { x: 0, y: 480 }],
    ],
  );
});

test("the frame of several boxes holds them all", () => {
  assert.deepEqual(
    around([box, { left: -10, top: 50, width: 20, height: 5 }]),
    { left: -10, top: 0, width: 50, height: 55 },
  );
});
