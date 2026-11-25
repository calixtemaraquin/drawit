import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./load-source.mjs";
const { slideSwipe, inkOpacity, inkLifetime } = await loadSource(
  "../src/presentationGestures.ts",
);
test("turns sheets for deliberate horizontal swipes in either direction", () => {
  const from = { x: 120, y: 100 };
  assert.equal(slideSwipe(from, { x: 40, y: 125 }), 1);
  assert.equal(slideSwipe(from, { x: 200, y: 90 }), -1);
  assert.equal(slideSwipe(from, { x: 200, y: 180 }), 0);
  assert.equal(slideSwipe(from, { x: 100, y: 100 }), 0);
});
test("temporary ink expires at its deadline with an instant cut for reduced motion", () => {
  assert.equal(inkLifetime(0), 2);
  assert.equal(inkLifetime(5), 5);
  assert.equal(inkOpacity(1999, 2000, true), 1);
  assert.equal(inkOpacity(1885, 2000, false), 0.5);
  assert.equal(inkOpacity(2000, 2000, false), 0);
  assert.equal(inkOpacity(10000, Infinity, false), 1);
});

const { shortcutConflict, readBindings } =
  await loadSource("../src/commands.ts");
test("presentation bindings preserve existing studio shortcuts and protect slide navigation", () => {
  assert.deepEqual(readBindings('{"pencil":"P"}'), {
    pencil: "P",
    presentation: "",
  });
  assert.equal(shortcutConflict({}, "presentation-ink", "B"), undefined);
  assert.equal(
    shortcutConflict({}, "presentation-ink", "Q").id,
    "presentation-laser",
  );
  assert.equal(
    shortcutConflict({}, "presentation-ink", "PageDown").id,
    "presentation-navigation",
  );
  assert.equal(shortcutConflict({}, "presentation-ink", "Ctrl+C").id, "copy");
});
