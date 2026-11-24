import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { canStartPointer, isActivePointer, penEraserPressed, pinchView } =
  await loadSource("../src/pointerGestures.ts");

const pair = (a, b, y = 0) => [
  { x: a, y },
  { x: b, y },
];
const pointer = (pointerId, pointerType, isPrimary = true) => ({
  pointerId,
  pointerType,
  isPrimary,
});

test("pinch preserves the point between the fingers and applies their translation", () => {
  const view = { zoom: 1, x: 20, y: 10 };
  assert.deepEqual(pinchView(view, pair(60, 100, 50), pair(65, 145, 80)), {
    zoom: 2,
    x: -15,
    y: 0,
  });
  assert.deepEqual(pinchView(view, pair(60, 100, 50), pair(80, 120, 55)), {
    zoom: 1,
    x: 40,
    y: 15,
  });
});

test("pinch clamps zoom and keeps following the center at either limit", () => {
  assert.deepEqual(
    pinchView({ zoom: 1, x: 0, y: 0 }, pair(49, 51), pair(-50, 150, 20)),
    { zoom: 4, x: -150, y: 20 },
  );
  assert.equal(
    pinchView({ zoom: 1, x: 0, y: 0 }, pair(0, 100), pair(50, 50)).zoom,
    0.1,
  );
});

test("only an admitted primary pointer can own a drawing gesture", () => {
  const touch = pointer(1, "touch");
  const other = pointer(2, "touch", false);
  const pen = pointer(3, "pen");
  assert.ok(canStartPointer(undefined, touch, false));
  assert.ok(!canStartPointer(undefined, other, false));
  assert.ok(!canStartPointer(undefined, touch, true));
  assert.ok(!canStartPointer(touch, pen, false));
  assert.ok(canStartPointer(undefined, pen, true));
  assert.ok(isActivePointer(touch, pointer(1, "touch")));
  assert.ok(!isActivePointer(touch, other));
  assert.ok(!isActivePointer(touch, pointer(1, "pen")));
});

test("palm rejection starts after pen detection and only blocks touch drawing", () => {
  const touch = pointer(1, "touch");
  const pen = pointer(2, "pen");
  const mouse = pointer(3, "mouse");
  assert.ok(canStartPointer(undefined, touch, false, false));
  assert.ok(!canStartPointer(undefined, touch, false, true));
  assert.ok(canStartPointer(undefined, pen, false, true));
  assert.ok(canStartPointer(undefined, mouse, false, true));
});

test("only pen pointers use the eraser button or its right-button fallback", () => {
  for (const buttons of [32, 2, 33, 3])
    assert.ok(penEraserPressed({ pointerType: "pen", buttons }));
  for (const buttons of [0, 1, 4])
    assert.ok(!penEraserPressed({ pointerType: "pen", buttons }));
  assert.ok(!penEraserPressed({ pointerType: "mouse", buttons: 2 }));
});
