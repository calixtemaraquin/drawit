import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";
const { blankPage, normalizeProject } = await loadSource("../src/project.ts");
const project = () => ({
  version: 1,
  name: "Carnet",
  activePage: "a",
  pages: [{ id: "a", name: "Feuille 1", json: { objects: [] } }],
});

test("free sheets use fixed sizes without changing legacy artwork or names", () => {
  const data = project();
  const [legacy] = data.pages;
  legacy.json.objects = [
    { type: "Rect", left: -100, top: 1250, width: 50, height: 50 },
  ];
  data.deletedPages = [
    { page: { ...legacy, id: "deleted", width: 810, height: 420 }, index: 0 },
  ];
  const a4 = blankPage(2, "a4");
  data.pages.push(a4);
  const result = normalizeProject(data);
  assert.equal(result.name, data.name);
  assert.deepEqual(result.pages[0], { ...legacy, width: 1600, height: 1000 });
  assert.deepEqual(result.deletedPages[0].page, {
    ...result.pages[0],
    id: "deleted",
  });
  assert.deepEqual(result.pages[1], a4);
  assert.deepEqual([a4.width, a4.height], [595, 842]);
  const landscape = blankPage(1);
  assert.deepEqual([landscape.width, landscape.height], [1600, 1000]);
  assert.deepEqual(normalizeProject(result), result);
});
test("PDF backgrounds and sheet dimensions survive normalization", () => {
  const data = project();
  data.pages[0].width = 720;
  data.pages[0].height = 960;
  data.pages[0].document = {
    src: "data:image/jpeg;base64,AA==",
    filename: "notes.pdf",
    pageNumber: 1,
  };
  data.deletedPages = [{ page: { ...data.pages[0], id: "b" }, index: 0 }];
  const result = normalizeProject(data);
  assert.deepEqual(result.pages[0], data.pages[0]);
  assert.deepEqual(result.deletedPages, data.deletedPages);
});
test("invalid duplicate page identifiers and document sources are rejected", () => {
  const duplicate = project();
  duplicate.pages.push({ ...duplicate.pages[0] });
  assert.throws(() => normalizeProject(duplicate));
  const invalid = project();
  invalid.pages[0].document = {
    src: "https://invalid.example/a.jpg",
    filename: "notes.pdf",
    pageNumber: 1,
  };
  assert.throws(() => normalizeProject(invalid));
});
