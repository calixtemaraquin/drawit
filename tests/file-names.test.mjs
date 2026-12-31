import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import test from "node:test";

// Imports name no extension, and Windows and macOS ignore the case: there,
// "./SheetObjects" once loaded sheetObjects.ts instead of SheetObjects.tsx.
test("no two modules differ only by their case or extension", async () => {
  const seen = new Map();
  for (const file of await readdir("src", { recursive: true })) {
    if (!/\.tsx?$/.test(file)) continue;
    const name = file.replace(/\.tsx?$/, "").toLowerCase();
    assert.equal(seen.get(name), undefined, `${file} and ${seen.get(name)}`);
    seen.set(name, file);
  }
});
