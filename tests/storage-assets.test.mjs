import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./load-source.mjs";

const {
  assetReferences,
  embeddedPieces,
  embedImages,
  externalizeImages,
  writeImages,
} = await loadSource("../src/storageAssets.ts");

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
  const { value, assets } = await externalizeImages(legacy);
  const [id, asset] = [...assets][0];
  assert.equal(assets.size, 1);
  assert.equal(asset.type, "image/png");
  assert.deepEqual(asset.bytes, Uint8Array.of(0, 1, 2));
  assert.equal(value.pages[0].document.src, "drawit-asset:" + id);
  assert.equal(
    value.deletedPages[0].page.document.src,
    value.pages[0].document.src,
  );
  assert.deepEqual(
    await embedImages(value, async (key) => assets.get(key)),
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

test("existing assets are skipped on subsequent saves", async () => {
  const stored = new Map();
  let writes = 0;
  const store = {
    getKey(id) {
      const request = { result: stored.has(id) ? id : undefined };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
    add(asset, id) {
      writes++;
      stored.set(id, asset);
    },
  };
  for (let i = 0; i < 2; i++) {
    const { assets } = await externalizeImages(legacy);
    writeImages(store, assets);
    await Promise.resolve();
  }
  assert.equal(writes, 1);
});

test("original PDFs share one content-addressed asset across their sheets", async () => {
  const src = "data:application/pdf;base64,JVBERg==";
  const value = {
    pages: [1, 2, 3].map((pageNumber) => ({
      document: { pageNumber, original: { src } },
    })),
  };
  const saved = await externalizeImages(value);
  assert.equal(saved.assets.size, 1);
  assert.equal([...saved.assets.values()][0].type, "application/pdf");
  assert.deepEqual(
    await embedImages(saved.value, async (key) => saved.assets.get(key)),
    value,
  );
});

test("old IndexedDB Blob assets remain readable", async () => {
  const { value } = await externalizeImages(legacy);
  const previousAsset = new Blob([Uint8Array.of(0, 1, 2)], {
    type: "image/png",
  });
  assert.deepEqual(await embedImages(value, async () => previousAsset), legacy);
});

test("asset references list every stored file a book still needs", async () => {
  const pdf = "data:application/pdf;base64,JVBERg==";
  const { value, assets } = await externalizeImages({
    ...legacy,
    pages: [
      ...legacy.pages,
      { document: { src: png, original: { src: pdf } } },
    ],
  });
  assert.deepEqual(assetReferences(value), new Set(assets.keys()));
  assert.deepEqual(assetReferences(legacy), new Set());
  const shared = assetReferences(value);
  assetReferences(value, shared);
  assert.equal(shared.size, 2);
});

test("repeated saves reuse identifiers without hashing unchanged files again", async () => {
  const pdf = "data:application/pdf;base64,JVBERi0xLjQ=";
  const book = { pages: [{ document: { original: { src: pdf } } }] };
  const first = await externalizeImages(book);
  const subtle = Object.getPrototypeOf(crypto.subtle);
  const digest = subtle.digest;
  let calls = 0;
  subtle.digest = function (...args) {
    calls++;
    return digest.apply(this, args);
  };
  try {
    const second = await externalizeImages(book);
    assert.equal(calls, 0);
    assert.deepEqual(second.value, first.value);
    const [[id, asset]] = second.assets;
    assert.equal(id, [...first.assets.keys()][0]);
    assert.deepEqual(
      asset.bytes,
      Uint8Array.from(atob("JVBERi0xLjQ="), (c) => c.charCodeAt(0)),
    );
    await externalizeImages({ pages: [{ document: { src: png } }] });
    assert.equal(calls, 1);
  } finally {
    subtle.digest = digest;
  }
});

test("the pieces of a book make the same text as the book in one go", async () => {
  const bytes = new Uint8Array(2_000_001).map((_, index) => index * 7);
  const pdf = `data:application/pdf;base64,${Buffer.from(bytes).toString("base64")}`;
  const book = {
    pdfSources: [pdf],
    pages: [{ document: { src: png }, json: { text: 'Écrit "été" 🏴' } }],
  };
  const { value, assets } = await externalizeImages({
    ...book,
    pdfSources: [{ src: pdf }],
  });
  const packed = { ...value, pdfSources: [value.pdfSources[0].src] };
  // A text that only looks like a reference stays a text.
  for (const item of [book, packed])
    item.pages[0].json.label = 'drawit-asset:a"b';
  const pieces = [];
  const read = async (id) => assets.get(id);
  for await (const piece of embeddedPieces(
    packed,
    assetReferences(value),
    read,
  ))
    pieces.push(piece);
  assert.ok(pieces.join("") === JSON.stringify(book));
  assert.ok(Math.max(...pieces.map((piece) => piece.length)) < 1_100_000);
  await assert.rejects(async () => {
    for await (const piece of embeddedPieces(
      packed,
      assetReferences(value),
      async () => undefined,
    ))
      assert.ok(piece);
  });
});
