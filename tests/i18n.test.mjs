import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { loadSource } from "./load-source.mjs";

const { fr } = await loadSource("../src/locales/fr.ts");
const { plural, t, timeAgo } = await loadSource("../src/i18n.ts");

// Texts passed to t() through a variable.
const DYNAMIC = [
  "Left",
  "Top",
  "Width",
  "Height",
  "Exercises",
  "Pages",
  "Pencil",
  "Eraser",
  "Select",
  "Undo",
  "Commands",
];
const STRING = String.raw`"(?:[^"\\]|\\.)*"`;

async function sourceKeys() {
  const directory = new URL("../src/", import.meta.url);
  const keys = new Set(DYNAMIC);
  for (const name of await readdir(directory)) {
    if (!/\.tsx?$/.test(name) || name === "i18n.ts") continue;
    const source = await readFile(new URL(name, directory), "utf8");
    for (const [, key] of source.matchAll(
      new RegExp(String.raw`\bt\(\s*(${STRING})`, "g"),
    ))
      keys.add(JSON.parse(key));
    for (const [, one, other] of source.matchAll(
      new RegExp(
        String.raw`\bplural\(\s*[^,]+,\s*(${STRING}),\s*(${STRING})`,
        "g",
      ),
    )) {
      keys.add(JSON.parse(one));
      keys.add(JSON.parse(other));
    }
  }
  return keys;
}

test("helpers that build a label or a sample text receive translated text", async () => {
  const directory = new URL("../src/", import.meta.url);
  const untranslated = [];
  for (const name of await readdir(directory)) {
    if (!/\.tsx?$/.test(name)) continue;
    const source = await readFile(new URL(name, directory), "utf8");
    for (const [, text] of source.matchAll(
      new RegExp(
        String.raw`\b(?:title|withShortcut|(?<=add\(\s*|= )text)\(\s*(${STRING})`,
        "g",
      ),
    ))
      untranslated.push(`${name}: ${text}`);
  }
  assert.deepEqual(untranslated, []);
});

const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort();

test("every interface text has a French translation", async () => {
  const missing = [...(await sourceKeys())].filter((key) => !(key in fr));
  assert.deepEqual(missing, []);
});

test("translations keep the placeholders of their English text", () => {
  for (const [english, french] of Object.entries(fr))
    assert.deepEqual(placeholders(french), placeholders(english), english);
});

test("French text uses no-break spaces before double punctuation", () => {
  for (const french of Object.values(fr))
    assert.doesNotMatch(french, / [:;!?»]|« /, french);
});

test("English falls back to the key and fills placeholders", () => {
  assert.equal(t("Open {name}", { name: "TD 3" }), "Open TD 3");
  assert.equal(t("Not translated {x}"), "Not translated {x}");
  assert.equal(plural(1, "{count} sheet", "{count} sheets"), "1 sheet");
  assert.equal(plural(0, "{count} sheet", "{count} sheets"), "0 sheets");
});

test("a date reads as time ago, then as a plain date once it is a month old", () => {
  const now = Date.UTC(2026, 11, 7, 12);
  const minute = 60_000;
  const ago = (minutes) => timeAgo(now - minutes * minute, now);
  assert.equal(ago(0.3), "now");
  assert.equal(ago(-5), "now");
  assert.equal(ago(5), "5 minutes ago");
  assert.equal(ago(3 * 60), "3 hours ago");
  assert.equal(ago(26 * 60), "yesterday");
  assert.equal(ago(6 * 24 * 60), "6 days ago");
  assert.equal(ago(40 * 24 * 60), "Oct 28, 2026");
});
