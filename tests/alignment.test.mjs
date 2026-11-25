import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const {
  alignmentCoordinates,
  alignMovement,
  defaultAlignment,
  normalizeAlignment,
  rulerTicks,
  snapPoint,
} = await loadSource("../src/alignment.ts");
const { normalizeProject, portableProject } =
  await loadSource("../src/project.ts");

test("snaps scene coordinates to the chosen grid only when enabled", () => {
  const point = { x: 59, y: -25 };
  assert.equal(snapPoint(point, defaultAlignment), point);
  assert.deepEqual(
    snapPoint(point, { ...defaultAlignment, snap: true, gridSize: 40 }),
    { x: 40, y: -40 },
  );
  assert.equal(normalizeAlignment({ gridSize: 2 }).gridSize, 4);
  assert.equal(normalizeAlignment({ gridSize: 300 }).gridSize, 256);
  assert.equal(normalizeAlignment({ gridSize: NaN }).gridSize, 24);
});

test("aligns object edges, centers and saved guides within six screen pixels at each zoom", () => {
  const targets = alignmentCoordinates(
    [{ left: 100, top: 50, width: 80, height: 100 }],
    [{ axis: "y", value: 300 }],
  );
  const moving = { left: 104, top: 299, width: 90, height: 60 };
  assert.deepEqual(alignMovement(moving, targets, 1, defaultAlignment), {
    dx: -4,
    dy: 1,
    x: 100,
    y: 300,
  });
  assert.deepEqual(alignMovement(moving, targets, 2, defaultAlignment), {
    dx: 0,
    dy: 1,
    x: undefined,
    y: 300,
  });
  const center = { left: 112, top: 208, width: 60, height: 60 };
  assert.equal(alignMovement(center, targets, 1, defaultAlignment).x, 140);
  assert.equal(
    alignMovement(
      { ...moving, left: 106, width: 70 },
      targets,
      1,
      defaultAlignment,
    ).dx,
    -1,
  );
  assert.equal(
    alignMovement(
      { ...moving, left: 106, width: 100 },
      targets,
      1,
      defaultAlignment,
    ).dx,
    -6,
  );
});

test("falls back to the grid on an axis without a nearby guide", () => {
  const moving = { left: 113, top: 197, width: 51, height: 40 };
  const targets = alignmentCoordinates([], [{ axis: "x", value: 116 }]);
  const options = { ...defaultAlignment, snap: true, gridSize: 40 };
  assert.deepEqual(alignMovement(moving, targets, 1, options), {
    dx: 3,
    dy: 3,
    x: 116,
    y: undefined,
  });
});

test("rulers account for pan, zoom and negative coordinates", () => {
  assert.deepEqual(rulerTicks(50, 17, 2).slice(0, 3), [
    { value: -5, position: 7, major: false },
    { value: 0, position: 17, major: true },
    { value: 5, position: 27, major: false },
  ]);
  const ticks = rulerTicks(990, -603, 0.1);
  assert.ok(ticks.length <= 100);
  assert.ok(ticks.every(({ position }) => position >= 0 && position <= 990));
});

test("round-trips valid guide metadata beside the drawing and accepts older sheets", () => {
  const saved = {
    version: 1,
    name: "Notes",
    pages: [
      { id: "old", name: "Old sheet", json: { objects: [] } },
      {
        id: "new",
        name: "New sheet",
        json: { objects: [] },
        guides: [
          { axis: "x", value: 7.33 },
          { axis: "x", value: 7.3 },
          { axis: "y", value: -10 },
          { axis: "z", value: 1 },
          { axis: "x", value: 1e9 },
          { axis: "y", value: "7" },
        ],
      },
    ],
  };
  const project = normalizeProject(saved);
  assert.equal(project.pages[0].guides, undefined);
  assert.deepEqual(project.pages[1].guides, [
    { axis: "x", value: 7.3 },
    { axis: "y", value: -10 },
  ]);
  assert.deepEqual(project.pages[1].json, { objects: [] });
  assert.deepEqual(normalizeProject(portableProject(project)), project);
});
