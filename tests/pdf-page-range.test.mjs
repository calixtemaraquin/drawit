import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { formatPageRange, parsePageRange } = await loadSource(
  "../src/pdfPageRange.ts",
);

test("reads page lists, ranges and open ranges", () => {
  assert.deepEqual(parsePageRange("3-5, 8", 10), { pages: [3, 4, 5, 8] });
  assert.deepEqual(parsePageRange(" 8 2;2 ", 10), { pages: [2, 8] });
  assert.deepEqual(parsePageRange("9-", 10), { pages: [9, 10] });
  assert.deepEqual(parsePageRange("5–3", 10), { pages: [3, 4, 5] });
  assert.deepEqual(parsePageRange("2 - 4 7", 10), { pages: [2, 3, 4, 7] });
  assert.deepEqual(parsePageRange("", 10), { pages: [] });
});

test("rejects text and pages outside the document", () => {
  assert.match(parsePageRange("two", 10).error, /not a page number/);
  assert.match(parsePageRange("0", 10).error, /10 pages/);
  assert.match(parsePageRange("4-12", 10).error, /10 pages/);
  assert.match(parsePageRange("2", 1).error, /1 page\./);
});

test("writes compact page lists that read back to the same pages", () => {
  assert.equal(formatPageRange([8, 3, 4, 5, 5]), "3-5, 8");
  assert.equal(formatPageRange([1, 2, 7]), "1, 2, 7");
  assert.equal(formatPageRange([]), "");
  const pages = [1, 2, 3, 6, 9, 10, 11, 30];
  assert.deepEqual(parsePageRange(formatPageRange(pages), 30).pages, pages);
});
