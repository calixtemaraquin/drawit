import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const { moveSheet, dropIndex, sheetWindow, SHEET_ROW_HEIGHT } =
  await loadSource("../src/sheetOrder.ts");
const { ObjectHistory } = await loadSource("../src/history.ts");

test("drops preserve identity, accept either end, and treat adjacent slots as a no-op", () => {
  const sheets = ["a", "b", "c"].map((id) => ({ id }));
  assert.equal(moveSheet(sheets, "b", dropIndex(1, 2)), sheets);
  assert.equal(moveSheet(sheets, "a", -1), sheets);
  const result = moveSheet(sheets, "a", dropIndex(0, 3));
  assert.deepEqual(result, [sheets[1], sheets[2], sheets[0]]);
  assert.deepEqual(moveSheet(result, "a", 0), sheets);
});

test("a sheet move is one step alongside object changes", () => {
  const first = [{ id: "a", left: 3 }];
  const history = new ObjectHistory(first);
  const move = { id: "sheet-2", from: 1, to: 0 };
  history.recordMove(move);
  assert.equal(history.matches([{ id: "a", left: 3 }]), true);
  history.record([{ id: "a", left: 7 }]);
  assert.ok(history.peek(-1));
  history.advance(-1, first);
  assert.deepEqual(history.peekMove(-1), move);
  history.advance(-1);
  assert.equal(history.canUndo, false);
  assert.deepEqual(history.peekMove(1), move);
  history.advance(1);
  assert.ok(history.peek(1));
});

test("virtual ranges are bounded and retain overscan when scrolling", () => {
  const size = SHEET_ROW_HEIGHT;
  assert.deepEqual(sheetWindow(100, 0, 5 * size), { start: 0, end: 7 });
  assert.deepEqual(sheetWindow(100, 20 * size, 5 * size), {
    start: 18,
    end: 27,
  });
  assert.deepEqual(sheetWindow(100, 95 * size, 5 * size), {
    start: 93,
    end: 100,
  });
});
