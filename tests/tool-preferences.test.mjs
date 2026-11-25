import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const {
  DEFAULT_TOOL_PREFERENCES,
  normalizeToolPreferences,
  rememberRecent,
  pixelHex,
} = await loadSource("../src/toolPreferences.ts");

test("accounts for opacity over white when sampling a canvas pixel", () => {
  assert.equal(pixelHex(0, 50, 255, 255), "#0032ff");
  assert.equal(pixelHex(0, 50, 255, 0), "#ffffff");
  assert.equal(pixelHex(0, 0, 255, 128), "#7f7fff");
});

test("keeps at most twelve distinct recent colors in most-recent order", () => {
  let colors = [];
  for (let i = 0; i < 14; i++)
    colors = rememberRecent(colors, "#" + i.toString(16).padStart(6, "0"));
  assert.equal(colors.length, 12);
  assert.equal(colors.at(-1), "#000002");
  const moved = rememberRecent(colors, "#00000A");
  assert.equal(moved[0], "#00000a");
  assert.equal(moved.filter((color) => color === "#00000a").length, 1);
  assert.equal(rememberRecent(moved, "red"), moved);
});

test("uses three defaults for new profiles and respects saved edits and deletions", () => {
  assert.equal(normalizeToolPreferences(undefined).presets.length, 3);
  const preset = {
    ...DEFAULT_TOOL_PREFERENCES.presets[0],
    name: "  Studio pen ",
    color: "#ABCDEF",
    width: 9,
    smoothing: 0.7,
  };
  const normalized = normalizeToolPreferences({
    recent: ["#ABCDEF", "bad", "#abcdef"],
    presets: [preset, preset, { ...preset, width: -1 }],
  });
  assert.deepEqual(normalized.recent, ["#abcdef"]);
  assert.deepEqual(normalized.presets, [
    { ...preset, name: "Studio pen", color: "#abcdef" },
  ]);
  assert.deepEqual(
    normalizeToolPreferences({ recent: [], presets: [] }).presets,
    [],
  );
});
