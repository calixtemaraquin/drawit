import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./load-source.mjs";

const { objectTexts, searchSheets } = await loadSource("../src/contentSearch");
const { findCommands } = await loadSource("../src/commands");

const sheet = (id, ...texts) => ({
  book: "b",
  sheet: id,
  texts: texts.map((text) => ({ text })),
});

test("reads the words of texts, notes, tables, equations and exercises", () => {
  assert.deepEqual(
    objectTexts([
      { type: "Path", id: "stroke", label: "Pencil stroke" },
      { type: "IText", id: "text", text: "Soit  f une\nfonction" },
      { type: "Group", id: "note", noteText: "à revoir", objects: [] },
      {
        type: "Group",
        id: "table",
        label: "Table 1 × 2",
        objects: [
          { type: "Line" },
          { type: "Textbox", text: "" },
          { type: "Textbox", text: "masse" },
          { type: "Textbox", text: "volume" },
        ],
      },
      { type: "Group", id: "equation", latex: "\\frac{a}{b}", objects: [] },
      {
        type: "Image",
        id: "exercise",
        label: "Exercice 1",
        statement: "Exercice 1 Montrer que f est continue",
      },
      { type: "Image", id: "photo", label: "tableau.png" },
      { type: "Image" },
    ]),
    [
      { object: "text", text: "Soit f une fonction" },
      { object: "note", text: "à revoir" },
      { object: "table", text: "masse volume" },
      { object: "equation", text: "\\frac{a}{b}" },
      { object: "exercise", text: "Exercice 1 Montrer que f est continue" },
      { object: "photo", text: "tableau.png" },
    ],
  );
});

test("finds a word without its accents or its capitals and shows it as written", () => {
  const [hit] = searchSheets(
    [sheet("1", "Le Théorème de Rolle s’applique au cœur du sujet")],
    "theoreme de  rolle",
  );
  assert.equal(hit.found, "Théorème de Rolle");
  assert.equal(hit.excerpt, "Le Théorème de Rolle s’applique au cœur du sujet");
  assert.equal(
    searchSheets([sheet("1", "au cœur du sujet")], "COEUR DU")[0].found,
    "cœur du",
  );
});

test("a sheet needs every word and gives one result", () => {
  const sheets = [
    sheet("both", "masse volumique", "le volume et la masse d’un gaz"),
    sheet("one", "la masse seule"),
    sheet("spread", "la masse", "le gaz"),
  ];
  const hits = searchSheets(sheets, "gaz masse");
  assert.deepEqual(
    hits.map((hit) => hit.sheet),
    ["both", "spread"],
  );
  // The text that holds the most words is the one shown.
  assert.equal(hits[0].excerpt, "le volume et la masse d’un gaz");
  assert.deepEqual(searchSheets(sheets, "  "), []);
});

test("a long text is cut around the word, between two spaces", () => {
  const long = `${"avant ".repeat(40)}cible ${"après ".repeat(40)}`.trim();
  const [{ excerpt, found }] = searchSheets([sheet("1", long)], "cible");
  assert.equal(found, "cible");
  assert.match(excerpt, /^…avant .*avant cible après .*après…$/);
  assert.ok(excerpt.length <= 110, String(excerpt.length));
});

test("the palette finds a name typed without its accents", () => {
  assert.deepEqual(
    findCommands(
      [{ label: "Open book: Électricité" }, { label: "Zoom in" }],
      "electricite",
    ),
    [{ label: "Open book: Électricité" }],
  );
});
