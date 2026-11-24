import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const {
  lineGeometry,
  simpleText,
  vectorStampText,
  unsupportedStampCharacters,
} = await loadSource("../src/annotationGeometry.ts");
const start = { x: 20, y: -4 };
const end = { x: 110, y: 20 };
const options = {
  heads: "double",
  style: "dashed",
  width: 4,
  color: "#004477",
};

test("Shift constrains the angle in 15-degree increments without changing length", () => {
  const locked = lineGeometry(start, end, true, options);
  const angle = Math.atan2(locked.end.y - start.y, locked.end.x - start.x);
  assert.ok(Math.abs(angle - Math.PI / 12) < 1e-12);
  assert.ok(
    Math.abs(
      Math.hypot(locked.end.x - start.x, locked.end.y - start.y) -
        locked.length,
    ) < 1e-10,
  );
  assert.deepEqual(lineGeometry(start, end, false, options).end, end);
  const up = lineGeometry(start, { x: 110, y: -29 }, true, options);
  assert.ok(up.end.y < start.y);
});

test("line patterns and arrowheads follow the selected options", () => {
  const double = lineGeometry(start, end, false, options);
  assert.deepEqual(
    double.tips.map((tip) => tip[0]),
    [end, start],
  );
  assert.deepEqual(double.dash, [14, 8.4]);
  const dotted = lineGeometry(start, end, false, {
    ...options,
    style: "dotted",
    heads: "arrow",
  });
  assert.equal(dotted.tips.length, 1);
  assert.equal(dotted.cap, "round");
  const solid = lineGeometry(start, end, false, {
    ...options,
    style: "solid",
    heads: "none",
  });
  assert.deepEqual(solid.tips, []);
  assert.deepEqual(solid.dash, []);
});

test("stamp text stays on one line and uses embeddable PDF glyphs", () => {
  assert.equal(simpleText("  RELEASE \n ÉTÉ  "), "RELEASE ÉTÉ");
  assert.equal(simpleText("a".repeat(90)).length, 60);
  assert.equal(vectorStampText("Œil — prêt à 14 h"), true);
  assert.equal(vectorStampText("Greek Ω"), false);
});

test("stamp warnings identify distinct unsupported characters and accept composed accents", () => {
  assert.deepEqual(unsupportedStampCharacters("Café Ω Ω 🧩"), ["Ω", "🧩"]);
  assert.equal(simpleText("Cafe\u0301"), "Café");
  assert.deepEqual(unsupportedStampCharacters(simpleText("Cafe\u0301")), []);
});
