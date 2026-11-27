import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { isPaper, paperStrokes } = await loadSource("../src/paper.ts");

const segments = (d) => d.match(/M [\d.]+ [\d.]+ L [\d.]+ [\d.]+/g) ?? [];
const a4 = { width: 595, height: 842 };
const mm = 842 / 297;

test("plain sheets and unknown sizes draw nothing", () => {
  assert.deepEqual(paperStrokes(undefined, 595, 842), []);
  assert.deepEqual(paperStrokes("plain", 595, 842), []);
  assert.deepEqual(paperStrokes("squares", 0, 842), []);
  assert.ok(isPaper("seyes"));
  assert.ok(!isPaper("lined"));
});

test("squared paper uses 5 mm squares on an A4 sheet", () => {
  const [stroke] = paperStrokes("squares", a4.width, a4.height);
  const lines = segments(stroke.d);
  const columns = Math.floor(a4.width / (5 * mm));
  const rows = Math.floor(a4.height / (5 * mm));
  assert.equal(lines.length, columns + rows);
  assert.ok(
    lines.includes(
      `M 0 ${Math.round(5 * mm * 100) / 100} L 595 ${Math.round(5 * mm * 100) / 100}`,
    ),
  );
});

test("Seyès paper has 2 mm lines, 8 mm squares and a red margin", () => {
  const [small, big, margin] = paperStrokes("seyes", a4.width, a4.height);
  const smallYs = segments(small.d).map((line) => Number(line.split(" ")[2]));
  // Fine lines skip the positions of the 8 mm lines.
  assert.ok(smallYs.every((y) => Math.round(y / (2 * mm)) % 4 !== 0));
  assert.equal(smallYs[0], Math.round(2 * mm * 100) / 100);
  assert.ok(segments(big.d).length > 0);
  assert.equal(margin.color, "#e39a9a");
  assert.match(margin.d, /^M 90\.\d+ 0 L 90\.\d+ 842$/);
});

test("graph paper layers millimetres, half centimetres and centimetres", () => {
  const strokes = paperStrokes("graph", a4.width, a4.height);
  assert.equal(strokes.length, 3);
  const [millimetre, half, centimetre] = strokes.map(
    (s) => segments(s.d).length,
  );
  assert.ok(millimetre > half && half > centimetre);
  assert.ok(strokes[2].width > strokes[0].width);
});

test("dotted paper draws zero-length segments with round dots", () => {
  const [dots] = paperStrokes("dots", 100, 100);
  assert.ok(dots.dots);
  for (const segment of segments(dots.d)) {
    const [, x1, y1, , x2, y2] = segment.split(" ");
    assert.equal(x1, x2);
    assert.equal(y1, y2);
  }
});

test("lined paper starts below a top margin and keeps a red margin line", () => {
  const [lines, margin] = paperStrokes("lines", 1000, 1600);
  const ys = segments(lines.d).map((line) => Number(line.split(" ")[2]));
  const sheetMm = 1600 / 297;
  assert.ok(Math.abs(ys[0] - 20 * sheetMm) < 0.02);
  assert.ok(Math.abs(ys[1] - ys[0] - 8 * sheetMm) < 0.02);
  assert.match(margin.d, /^M 134\.\d+ 0 L 134\.\d+ 1600$/);
});
