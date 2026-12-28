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
  assert.deepEqual(bookOutline(pages, found), [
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
