import assert from "node:assert/strict";
import { test } from "node:test";
import { FabricText, Group, Line, Path, Rect } from "fabric";
import { loadSource } from "./load-source.mjs";

// Fabric measures a text as soon as it is made.
globalThis.window = {};
globalThis.document = {
  createElement: () => ({
    getContext: () => ({
      measureText: ({ length }) => ({ width: 9 * length }),
    }),
  }),
};

const { sheetItems } = await loadSource("../src/sheetObjects.ts");
const { createCheck, createMask, createNote, showTapPart, shownPageText } =
  await loadSource("../src/annotations.ts");
const { figureGroup, DEFAULT_FIGURE } = await loadSource(
  "../src/solidObjects.ts",
);

// The studio gets the objects front first.
const read = (...objects) =>
  sheetItems(objects.reverse()).map(({ kind, text }) => [kind, text]);
const text = (value, left, top) => new FabricText(value, { left, top });
const stroke = (left, top, options) =>
  new Path(`M ${left} ${top} l 20 0 l 0 20 z`, {
    id: `${left},${top}`,
    label: "Pencil stroke",
    ...options,
  });

test("a sheet is read from top to bottom, then from left to right", () => {
  const statement = new Rect({ left: 0, top: 0, width: 400, height: 80 });
  statement.set({ label: "Exercise 1", statement: "Exercise 1 Solve it." });
  const equation = new Group([new Rect({ width: 90, height: 20 })]);
  equation.set({ latex: "x^2 = 4", label: "x^2 = 4", left: 300, top: 205 });
  const note = createNote({ x: 0, y: 400 }, "Ask about this");
  assert.deepEqual(
    read(note, equation, text("so", 10, 212), statement, text("Name", 500, 5)),
    [
      ["Exercise", "Exercise 1 Solve it."],
      ["Text", "Name"],
      ["Text", "so"],
      ["Equation", "x^2 = 4"],
      ["Note", "Ask about this"],
    ],
  );
});

test("tables, boxes, figures, and groups say what they hold", () => {
  const table = new Group(
    ["x", "f(x)", "", "3"].map((value, index) =>
      text(value, (index % 2) * 80, Math.floor(index / 2) * 40),
    ),
  );
  table.set({ label: "Table 2 × 2", tableRows: 2, tableColumns: 2 });
  const box = createCheck({ x: 0, y: 200 }, "#000000", false, true);
  const group = new Group([text("A", 0, 300), new Rect({ top: 300 })]);
  group.set({ userGroup: true });
  const curve = figureGroup({
    ...DEFAULT_FIGURE,
    shape: "curve",
    formula: "x^2",
  });
  curve.set({ left: 0, top: 1200 });
  const rule = new Line([0, 2000, 400, 2000], { stroke: "#000" });
  rule.set({ locked: true });
  assert.deepEqual(read(table, box, group, curve, rule), [
    ["Table", "x, f(x). empty, 3"],
    ["Checkbox", "ticked"],
    ["Group", "Text A. Rectangle"],
    ["Curve y = f(x)", "y = x^2"],
    ["Line", "locked"],
  ]);
});

test("an answer still hidden is not given away", () => {
  const answer = text("x = 3", 100, 100);
  const mask = createMask({ x: 90, y: 90 }, { x: 260, y: 160 });
  const box = { x: 45, width: 60, height: 10, angle: 0 };
  // A page shown at twice its size: the mask covers its second line.
  const page = {
    lines: [
      { ...box, text: "Q", y: 20 },
      { ...box, text: "A", y: 55 },
    ],
    scaleX: 2,
    scaleY: 2,
  };
  assert.deepEqual(read(answer, mask), [
    ["Hidden answer", "covered"],
    ["Text", "behind a hidden answer"],
  ]);
  assert.equal(shownPageText(page, [mask]), "Q");
  showTapPart(mask, false);
  assert.deepEqual(read(answer, mask), [
    ["Hidden answer", "shown"],
    ["Text", "x = 3"],
  ]);
  assert.equal(shownPageText(page, [mask]), "Q A");

  // In a group, the mask no longer has its place on the sheet.
  showTapPart(mask, true);
  const group = new Group([answer, mask]);
  group.set({ userGroup: true });
  assert.deepEqual(read(group), [["Group", "behind a hidden answer"]]);
  assert.equal(shownPageText(page, [group]), "Q");
});

test("strokes drawn close together are one drawing", () => {
  const items = sheetItems([
    stroke(0, 400),
    stroke(20, 0, { label: "Highlighter stroke" }),
    stroke(150, 8),
    stroke(75, 4),
    stroke(0, 0),
  ]);
  assert.deepEqual(
    items.map(({ ids, kind, text }) => [ids, kind, text]),
    [
      [["0,0", "75,4", "150,8"], "Drawn by hand", "3 strokes"],
      [["20,0"], "Highlighter stroke", ""],
      [["0,400"], "Pencil stroke", ""],
    ],
  );
});
