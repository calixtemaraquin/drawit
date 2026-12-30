import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const { readTrueType } = await loadSource("../src/trueType.ts");
const { hasVectorAnnotations } = await loadSource("../src/pdfMode.ts");
const { LUCIOLE, STANDARD } = await loadSource("../src/sheetFont.ts");
const font = readTrueType(
  new Uint8Array(
    await readFile(
      new URL("../src/fonts/Luciole-Regular.ttf", import.meta.url),
    ),
  ),
);
const width = (text) =>
  font.layout(text).glyphs.reduce((sum, glyph) => sum + glyph.advanceWidth, 0);

test("the widths and the characters of Luciole are read from its file", () => {
  assert.equal(font.unitsPerEm, 1000);
  assert.equal(width("Énergie"), 3615);
  assert.equal(width("E\u0301nergie"), width("Énergie"));
  assert.ok(font.characterSet.length > 700);
  for (const letter of "àéèêëîïôùûüçœÀÉÇŒ«»’€²½≤≥≠√∫→")
    assert.ok(font.layout(letter).glyphs[0].id, letter);
});

test("a letter that Luciole lacks is refused rather than left out", () => {
  assert.throws(() => font.layout("angle γ"), /U\+3b3/);
});

test("a sheet written in Luciole stays text in the PDF", () => {
  const sheet = (...objects) => ({ json: { objects } });
  const text = (fontFamily) => ({ type: "IText", fontFamily });
  assert.equal(hasVectorAnnotations(sheet(text(STANDARD))), false);
  assert.equal(hasVectorAnnotations(sheet(text(LUCIOLE))), true);
  assert.equal(
    hasVectorAnnotations(
      sheet({ type: "Group", objects: [{ type: "Line" }, text(LUCIOLE)] }),
    ),
    true,
  );
});
