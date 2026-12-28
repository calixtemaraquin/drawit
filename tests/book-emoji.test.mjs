import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const { splitBookName, withEmoji } = await loadSource("../src/bookEmoji.ts");

test("the emoji a name starts with is its icon, whole even when made of several signs", () => {
  for (const emoji of ["📐", "⚛️", "🇫🇷", "👩‍🔬", "👍🏽"])
    assert.deepEqual(splitBookName(`${emoji} Analyse, TD 4`), {
      emoji,
      text: "Analyse, TD 4",
    });
  // Digits and plain signs belong to the name, and a name is never empty.
  for (const name of ["2nd term", "# Plan", "Analyse 📐", "", "📐"])
    assert.deepEqual(splitBookName(name), { emoji: "", text: name });
});

test("choosing an emoji replaces the previous one, and none takes it away", () => {
  assert.equal(withEmoji("Analyse", "📐"), "📐 Analyse");
  assert.equal(withEmoji("👩‍🔬 Analyse", "📐"), "📐 Analyse");
  assert.equal(withEmoji("📐 Analyse", ""), "Analyse");
  assert.equal(withEmoji("", "📐"), "📐 ");
  assert.equal(withEmoji("📐 ", "🧪"), "🧪 ");
  assert.equal(withEmoji("📐 ", ""), "");
});
