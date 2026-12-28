import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { fileTitle } = await loadSource("../src/backup.ts");

test("a book name becomes a file name that every system accepts", () => {
  assert.equal(fileTitle("📐 Géométrie, TD 3"), "📐 Géométrie, TD 3");
  assert.equal(fileTitle('AC/DC: "1 < 2"?'), "AC-DC- -1 - 2--");
  assert.equal(fileTitle("  ..caché"), "caché");
  // The flag of England is made of invisible characters.
  assert.equal(
    fileTitle("🏴\u{e0067}\u{e0062}\u{e007f} Anglais"),
    "🏴 Anglais",
  );
  assert.equal(fileTitle("👨‍👩‍👧 Famille"), "👨‍👩‍👧 Famille");
  assert.equal(fileTitle("Aux"), "_Aux");
  assert.equal(fileTitle("Auxiliaires"), "Auxiliaires");
  assert.equal(fileTitle("..."), "Untitled book");
});
