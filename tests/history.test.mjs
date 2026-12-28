import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { ObjectHistory } = await loadSource("../src/history.ts");
const stroke = { id: "stroke", type: "Path" };
const table = { id: "table", type: "Group", objects: [{ text: "Before" }] };
const shape = { id: "shape", left: 10, scaleX: 1 };
const initial = [stroke, table, shape];

test("history stores only affected objects and restores the correct slot", () => {
  const history = new ObjectHistory(initial);
  const added = { id: "image" };
  history.record([stroke, added, table, shape]);
  assert.deepEqual(history.peek(-1), [
    {
      id: "image",
      before: undefined,
      after: { index: 1, value: added },
      updated: false,
    },
  ]);
  history.advance(-1, initial);
  assert.equal(history.canUndo, false);
  assert.equal(history.canRedo, true);
  assert.equal(history.peek(1)[0].after.value, added);
});

test("masks, grouped cells, and transforms are reversible updates", () => {
  const history = new ObjectHistory(initial);
  const next = [
    { ...stroke, clipPath: { inverted: true, objects: [{ type: "Path" }] } },
    { ...table, objects: [{ text: "After" }] },
    { ...shape, left: 200, scaleX: 1.5 },
  ];
  assert.equal(history.record(next), true);
  const undo = history.peek(-1);
  assert.deepEqual(
    undo.map(({ before }) => before.value),
    initial,
  );
  assert.deepEqual(
    undo.map(({ after }) => after.value),
    next,
  );
  assert.ok(undo.every(({ updated }) => updated));
  history.advance(-1, initial);
  assert.equal(history.record(structuredClone(initial)), false);
  assert.equal(history.canRedo, true);
  history.record([stroke, shape]);
  assert.equal(history.canRedo, false);
  assert.equal(history.peek(-1).length, 1);
  assert.equal(history.peek(-1)[0].id, "table");
});

test("reordering records positions without replacing object data", () => {
  const history = new ObjectHistory(initial);
  history.record([table, stroke, shape]);
  assert.deepEqual(
    history
      .peek(-1)
      .map(({ id, before, after, updated }) => [
        id,
        before.index,
        after.index,
        updated,
      ]),
    [
      ["stroke", 0, 1, false],
      ["table", 1, 0, false],
    ],
  );
});

test("history retains the last 60 operations", () => {
  const history = new ObjectHistory([{ ...shape, left: 0 }]);
  for (let left = 1; left <= 65; left++) history.record([{ ...shape, left }]);
  for (let left = 64; left >= 5; left--) {
    const previous = history.peek(-1)[0].before.value;
    assert.equal(previous.left, left);
    history.advance(-1, [previous]);
  }
  assert.equal(history.canUndo, false);
});

test("moving a large image does not copy it at every step", () => {
  const src = "data:image/png;base64," + "A".repeat(5_000_000);
  const at = (left) => [{ id: "photo", type: "Image", src, left }];
  const history = new ObjectHistory(at(0));
  const before = process.memoryUsage().heapUsed;
  for (let left = 1; left <= 40; left++)
    assert.equal(history.record(at(left)), true);
  assert.ok(process.memoryUsage().heapUsed - before < 50_000_000);
  assert.equal(history.peek(-1)[0].before.value.src, src);
});

test("another image under the same id is a change", () => {
  const photo = (src) => [{ id: "photo", type: "Image", src }];
  const history = new ObjectHistory(photo("data:image/png;base64,AAAA"));
  assert.equal(history.record(photo("data:image/png;base64,AAAB")), true);
});
