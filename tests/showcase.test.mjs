import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";

const read = (language) =>
  readFile(new URL(`../${language}/index.html`, import.meta.url), "utf8");

test("the presentation page says the same thing in both languages", async () => {
  const [french, english] = await Promise.all(["fr", "en"].map(read));
  const outline = (html) =>
    [...html.slice(html.indexOf("<body>")).matchAll(/<(\w+)/g)].map(
      ([, tag]) => tag,
    );
  assert.deepEqual(outline(french), outline(english));
});

test("the presentation page opens every example book, in its language", async () => {
  const links = await Promise.all(
    ["fr", "en"].map(async (language) =>
      [...(await read(language)).matchAll(/\?example=([^"]+)"/g)].map(
        ([, name]) => {
          assert.ok(name.endsWith(`-${language}`), name);
          return `${name}.drawit.json`;
        },
      ),
    ),
  );
  const books = new URL("../public/examples/", import.meta.url);
  assert.deepEqual(links.flat().sort(), (await readdir(books)).sort());
});
