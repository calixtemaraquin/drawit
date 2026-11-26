import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { exercisePlacement, exerciseSheetName } = await loadSource(
  "../src/exerciseLayout.ts",
);

const portrait = { width: 1000, height: 1600 };
const landscape = { width: 1600, height: 1000 };

test("statements fill the width above the answer and keep a quarter free", () => {
  const wide = exercisePlacement(
    "below",
    { width: 500, height: 200 },
    portrait,
  );
  assert.deepEqual(wide, { left: 60, top: 60, scale: 880 / 500 });
  const tall = exercisePlacement(
    "below",
    { width: 500, height: 1400 },
    portrait,
  );
  assert.equal(tall.scale, 1200 / 1400);
  const small = exercisePlacement(
    "below",
    { width: 100, height: 40 },
    portrait,
  );
  assert.equal(small.scale, 2.2);
});

test("statements beside the answer use the left half of a landscape sheet", () => {
  const place = exercisePlacement(
    "beside",
    { width: 500, height: 300 },
    landscape,
  );
  assert.deepEqual(place, { left: 50, top: 60, scale: 730 / 500 });
  assert.ok(50 + 500 * place.scale <= landscape.width / 2);
});

test("statements inserted on the current sheet fit a 600 by 450 box", () => {
  assert.equal(
    exercisePlacement("current", { width: 500, height: 200 }, portrait).scale,
    1.2,
  );
  assert.equal(
    exercisePlacement("current", { width: 200, height: 100 }, portrait).scale,
    1.5,
  );
});

test("sheet names keep the exercise and shorten the file name", () => {
  assert.equal(
    exerciseSheetName("td3.pdf", "2 Instructions arithmétiques"),
    "td3 · 2 Instructions arithmétiques",
  );
  const name = exerciseSheetName(
    "CC_blanc_architecture_sujet_session_2026.pdf",
    "5. Format IEEE 754 simple précision",
  );
  assert.ok(name.length <= 60);
  assert.ok(name.endsWith(" · 5. Format IEEE 754 simple précision"));
  assert.match(name, /^CC_blanc_a.*… · /);
});
