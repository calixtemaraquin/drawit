import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, Rect } from "fabric";
import { loadSource } from "./load-source.mjs";

const { groupSelection, ungroupSelection } =
  await loadSource("../src/grouping.ts");
const { knockoutPaths } = await loadSource("../src/pdfClipping.ts");

test("group and ungroup keep member order, identity and scene transforms", () => {
  const bottom = new Rect({ left: 10, top: 20, width: 12, height: 15 });
  const top = new Rect({ left: 45, top: 70, width: 9, height: 8 });
  const other = new Rect();
  const objects = [bottom, top, other];
  let active;
  const canvas = {
    viewportTransform: [1, 0, 0, 1, 0, 0],
    fire: () => {},
    getActiveObjects: () => [top, bottom],
    getActiveObject: () => active,
    getObjects: () => objects,
    discardActiveObject: () => {
      active = undefined;
    },
    remove: (...members) =>
      members.forEach((member) => objects.splice(objects.indexOf(member), 1)),
    insertAt: (index, ...members) => objects.splice(index, 0, ...members),
    setActiveObject: (object) => {
      active = object;
    },
  };
  assert.equal(groupSelection(canvas), true);
  assert.equal(active.userGroup, true);
  assert.deepEqual(active.getObjects(), [bottom, top]);
  assert.equal(objects[1], other);
  active.set({ angle: 18, scaleX: 1.2, scaleY: 1.2, opacity: 0.5 });
  const before = bottom.calcTransformMatrix();
  assert.equal(ungroupSelection(canvas), true);
  assert.deepEqual(objects, [bottom, top, other]);
  assert.equal(bottom.opacity, 0.5);
  assert.ok(
    bottom
      .calcTransformMatrix()
      .every((value, index) => Math.abs(value - before[index]) < 1e-8),
  );
  active = new Group([new Rect()]);
  assert.equal(ungroupSelection(canvas), false);
});

test("an inverted multi-stroke mask intersects separate even-odd clips", () => {
  const ops = knockoutPaths(
    [["M", 0, 0], ["Q", 3, 3, 6, 0], ["Z"], ["M", 1, 0], ["L", 6, 7], ["Z"]],
    { left: 0, top: 0, width: 100, height: 100 },
  ).map(String);
  assert.deepEqual(ops, [
    "0 0 100 100 re",
    "0 0 m",
    "2 2 4 2 6 0 c",
    "h",
    "W*",
    "n",
    "0 0 100 100 re",
    "1 0 m",
    "6 7 l",
    "h",
    "W*",
    "n",
  ]);
});
