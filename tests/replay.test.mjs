import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./load-source.mjs";
const { scheduleReplay, strokeDistances, strokePrefix } = await loadSource(
  "../src/replayTimeline.ts",
);
const { normalizeProject } = await loadSource("../src/project.ts");

test("legacy sheets stay untimed and replay rapidly after timed objects in stacking order", () => {
  const old = { id: "old", type: "Rect" };
  const sheet = { id: "one", name: "Sheet", json: { objects: [old] } };
  const project = normalizeProject({
    version: 1,
    name: "Legacy",
    pages: [sheet],
  });
  assert.deepEqual(project.pages[0].json.objects, [old]);
  const objects = [
    old,
    { timing: { at: 6100, duration: 300 } },
    { timing: { at: 100, duration: 1500 } },
    { timing: { at: 1100, duration: 100 } },
    { id: "last" },
  ];
  const result = scheduleReplay(objects);
  assert.deepEqual(
    result.entries.map((e) => [objects.indexOf(e.object), e.start]),
    [
      [2, 100],
      [3, 1100],
      [1, 2100],
      [0, 2400],
      [4, 2480],
    ],
  );
  assert.equal(result.duration, 2910);
});

test("reveals ink by distance and interpolates pressure without sampling timestamps", () => {
  const points = [
    { x: 0, y: 0, pressure: 0.5 },
    { x: 10, y: 0, pressure: 1 },
    { x: 10, y: 30, pressure: 0 },
  ];
  const lengths = strokeDistances(points);
  assert.deepEqual(strokePrefix(points, lengths, 0.625), [
    ...points.slice(0, 2),
    { x: 10, y: 15, pressure: 0.5 },
  ]);
  assert.deepEqual(strokePrefix(points, lengths, 1), points);
});
