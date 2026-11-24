import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";
const { normalizeProject } = await loadSource("../src/project.ts");
const project = () => ({
  version: 1,
  name: "Carnet",
  activePage: "a",
  pages: [{ id: "a", name: "Feuille 1", json: { objects: [] } }],
});

test("legacy projects retain their objects and receive page dimensions", () => {
  const data = project();
  data.pages[0].json.objects = [{ type: "Rect", width: 50, height: 50 }];
  const result = normalizeProject(data);
  assert.equal(result.pages[0].width, 1000);
  assert.deepEqual(result.pages[0].json.objects, data.pages[0].json.objects);
});
test("PDF backgrounds and deleted-page recovery survive normalization", () => {
  const data = project();
  data.pages[0].document = {
    src: "data:image/jpeg;base64,AA==",
    filename: "notes.pdf",
    pageNumber: 1,
  };
  data.deletedPages = [{ page: { ...data.pages[0], id: "b" }, index: 0 }];
  const result = normalizeProject(data);
  assert.deepEqual(result.pages[0].document, data.pages[0].document);
  assert.equal(result.deletedPages[0].page.document.filename, "notes.pdf");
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
