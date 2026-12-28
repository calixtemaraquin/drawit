import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";
const {
  blankPage,
  DELETED_SHEET_LIMIT,
  normalizeProject,
  rememberDeletedPage,
} = await loadSource("../src/project.ts");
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

test("portable books embed each PDF once and hydrate all its sheets", async () => {
  const { portableProject } = await loadSource("../src/project.ts");
  const data = project();
  const base = data.pages[0];
  const src = "data:application/pdf;base64,JVBERg==";
  base.document = {
    src: "data:image/jpeg;base64,AA==",
    filename: "original.pdf",
    pageNumber: 1,
    original: { src, transform: [0, 1, 1, 0, -15, -20] },
  };
  data.pages.push({
    ...base,
    id: "b",
    document: { ...base.document, pageNumber: 2 },
  });
  data.deletedPages = [{ page: { ...base, id: "c" }, index: 1 }];
  const book = normalizeProject(data);
  const portable = portableProject(book);
  assert.deepEqual(portable.pdfSources, [src]);
  assert.equal(portable.pages[1].document.original.src, "drawit-pdf:0");
  assert.deepEqual(
    normalizeProject(JSON.parse(JSON.stringify(portable))),
    book,
  );
  portable.pdfSources = [];
  assert.equal(
    normalizeProject(portable).pages[0].document.original,
    undefined,
  );
});

test("deleted sheets keep only the most recent restorable entries", () => {
  const deletion = (number) => ({
    page: { id: `deleted-${number}`, name: `Sheet ${number}`, json: null },
    index: 0,
  });
  let deleted = [];
  for (let number = 1; number <= DELETED_SHEET_LIMIT + 5; number++)
    deleted = rememberDeletedPage(deleted, deletion(number));
  assert.equal(deleted.length, DELETED_SHEET_LIMIT);
  assert.equal(deleted[0].page.id, "deleted-6");
  assert.equal(deleted.at(-1).page.id, `deleted-${DELETED_SHEET_LIMIT + 5}`);

  const data = project();
  data.deletedPages = Array.from({ length: DELETED_SHEET_LIMIT + 5 }, (_, i) =>
    deletion(i + 1),
  );
  const result = normalizeProject(data);
  assert.equal(result.deletedPages.length, DELETED_SHEET_LIMIT);
  assert.equal(
    result.deletedPages.at(-1).page.id,
    data.deletedPages.at(-1).page.id,
  );
  assert.equal(result.nextPageNumber, 1 + data.deletedPages.length + 1);
});

test("a book with more than a thousand sheets can be reopened", () => {
  const data = project();
  data.pages = Array.from({ length: 1001 }, (_, index) => ({
    ...data.pages[0],
    id: `sheet-${index}`,
  }));
  data.activePage = "sheet-1000";
  const result = normalizeProject(data);
  assert.equal(result.pages.length, 1001);
  assert.equal(result.activePage, "sheet-1000");
});
