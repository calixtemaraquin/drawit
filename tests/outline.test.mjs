import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./load-source.mjs";

const { bookOutline, hasOutline } = await loadSource("../src/outline");

const exercise = (title, ...parts) => ({
  title,
  parts: parts.map(([pageNumber, y]) => ({ pageNumber, region: { y } })),
});
const sheet = (id, extra = {}) => ({ id, name: id, height: 1000, ...extra });
const pdf = (src, pageNumber) => ({
  document: { src: "", filename: "", pageNumber, original: { src } },
});
const image = (label, top, extra) => ({ type: "Image", label, top, ...extra });

test("lists the exercises of the PDF pages and of the pictures, in reading order", () => {
  const pages = [
    sheet("notes", { json: { objects: [{ type: "Path", top: 0 }] } }),
    sheet("page 2", pdf("td", 2)),
    sheet("cut out", {
      json: {
        objects: [
          image("2. Suites", 500, { statement: "2. Suites" }),
          image("Problème 4", 40),
          // A photo is not an exercise, whatever its name.
          image("3 photos.png", 10),
        ],
      },
    }),
  ];
  const found = new Map([
    [
      "td",
      [
        exercise("Problème 1", [1, 0.1]),
        // Page 1 is not in the book: the exercise starts at its next page.
        exercise("Problème 2", [1, 0.7], [2, 0]),
        exercise("1. Limites", [2, 0.4]),
      ],
    ],
  ]);
  assert.equal(hasOutline(pages), true);
  const rows = bookOutline(pages, found).map(
    ({ sheet, number, title, level, y }) => ({
      sheet,
      number,
      title,
      level,
      y,
    }),
  );
  assert.deepEqual(rows, [
    { sheet: "page 2", number: 2, title: "Problème 2", level: 0, y: 0 },
    { sheet: "page 2", number: 2, title: "1. Limites", level: 1, y: 400 },
    { sheet: "cut out", number: 3, title: "Problème 4", level: 0, y: 40 },
    { sheet: "cut out", number: 3, title: "2. Suites", level: 1, y: 500 },
  ]);
});

test("a book without any PDF or exercise has no outline", () => {
  assert.equal(hasOutline([sheet("a")]), false);
  assert.equal(
    hasOutline([
      sheet("a", { json: { objects: [image("tableau.png", 0)] } }),
      sheet("b", { json: { objects: [{ type: "IText", label: "Exo 1" }] } }),
    ]),
    false,
  );
});

const text = (value, top) => ({ type: "IText", text: value, left: 80, top });
const box = (id, top, ticked) => ({
  type: "Group",
  annotationKind: "check",
  id,
  top,
  height: 26,
  scaleY: 1,
  objects: [{ type: "Rect" }, { type: "Path", visible: ticked }],
});

test("a typed title is an exercise too, a sentence is not", () => {
  const pages = [
    sheet("typed", {
      json: {
        objects: [
          text("Exercice 1", 100),
          text("2. Suites", 200),
          text("Exercice 2\nf(x) = 2x", 300),
          text("Exercice 3 " + "de la feuille ".repeat(8), 400),
        ],
      },
    }),
  ];
  assert.equal(hasOutline(pages), true);
  assert.deepEqual(
    bookOutline(pages, new Map()).map(({ title, x }) => [title, x]),
    [
      ["Exercice 1", 46],
      ["Exercice 2", 46],
    ],
  );
});

test("an exercise is done once the boxes under its title are all ticked", () => {
  const pages = [
    sheet("typed", {
      json: {
        objects: [
          // Above every exercise: it belongs to none.
          box("stray", 10, true),
          text("Exercice 1", 100),
          // Beside the title, a little above its line.
          box("a", 95, true),
          box("b", 180, true),
          text("Exercice 2", 300),
          box("c", 300, true),
          box("d", 340, false),
          text("Exercice 3", 500),
        ],
      },
    }),
    sheet("problem", {
      json: {
        objects: [
          box("next", 0, true),
          text("Exercice 4", 100),
          image("1. Limites", 200, { statement: "", left: 60 }),
          image("2. Suites", 400, { statement: "", left: 20 }),
          box("e", 400, true),
        ],
      },
    }),
  ];
  assert.deepEqual(
    bookOutline(pages, new Map()).map(({ title, done, boxes }) => [
      title,
      done,
      boxes,
    ]),
    [
      ["Exercice 1", true, ["a", "b"]],
      ["Exercice 2", false, ["c", "d"]],
      ["Exercice 3", false, []],
      // Its questions are what counts.
      ["Exercice 4", undefined, []],
      ["1. Limites", false, []],
      ["2. Suites", true, ["e"]],
    ],
  );
});
