import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const { externalizeImages, embedImages, writeImages } = await loadSource(
  "../src/storageAssets.ts",
);

const png = "data:image/png;base64,AAEC";
const legacy = {
  pages: [
    {
      document: { src: png },
      json: { objects: [{ objects: [{ type: "Image", src: png }] }] },
    },
  ],
  deletedPages: [{ page: { document: { src: png } } }],
};

test("stored images are shared by PDF sheets, image objects and deleted sheets", async () => {
  const { value, blobs } = await externalizeImages(legacy);
  const [id, blob] = [...blobs][0];
  assert.equal(blobs.size, 1);
  assert.equal(blob.type, "image/png");
  assert.deepEqual(
    new Uint8Array(await blob.arrayBuffer()),
    Uint8Array.of(0, 1, 2),
  );
  assert.equal(value.pages[0].document.src, "drawit-asset:" + id);
  assert.equal(
    value.deletedPages[0].page.document.src,
    value.pages[0].document.src,
  );
  assert.deepEqual(
    await embedImages(value, async (key) => blobs.get(key)),
    legacy,
  );
  assert.deepEqual(
    await embedImages(legacy, async () => assert.fail()),
    legacy,
  );
});

test("failed conversion leaves the legacy input readable", async () => {
  const book = structuredClone(legacy);
  book.pages[0].json.objects[0].objects[0].src = "data:image/png;base64,!";
  const before = structuredClone(book);
  await assert.rejects(externalizeImages(book));
  assert.deepEqual(book, before);
  const { value } = await externalizeImages(legacy);
  await assert.rejects(
    embedImages(value, async () => undefined),
    /Stored image not found/,
  );
});

test("existing blobs are skipped on subsequent saves", async () => {
  const stored = new Map();
  let writes = 0;
  const store = {
    getKey(id) {
      const request = { result: stored.has(id) ? id : undefined };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
    add(blob, id) {
      writes++;
      stored.set(id, blob);
    },
  };
  for (let i = 0; i < 2; i++) {
    const { blobs } = await externalizeImages(legacy);
    writeImages(store, blobs);
    await Promise.resolve();
  }
  assert.equal(writes, 1);
});

test("original PDFs share one content-addressed Blob across their sheets", async () => {
  const src = "data:application/pdf;base64,JVBERg==";
  const value = {
    pages: [1, 2, 3].map((pageNumber) => ({
      document: { pageNumber, original: { src } },
    })),
  };
  const saved = await externalizeImages(value);
  assert.equal(saved.blobs.size, 1);
  assert.equal([...saved.blobs.values()][0].type, "application/pdf");
  assert.deepEqual(
    await embedImages(saved.value, async (key) => saved.blobs.get(key)),
    value,
  );
});
