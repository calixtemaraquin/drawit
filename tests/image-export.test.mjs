import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const { pngResolution, exportMargin, selectionBounds } = await loadSource(
  "../src/exportGeometry.ts",
);

test("sets the requested raster resolution and enforces both memory caps", () => {
  const size = { left: 0, top: 0, width: 1600, height: 1000 };
  assert.deepEqual(pngResolution(size, 1), { width: 1600, height: 1000 });
  assert.deepEqual(pngResolution(size, 2), { width: 3200, height: 2000 });
  assert.deepEqual(pngResolution(size, 3), { width: 4800, height: 3000 });
  assert.deepEqual(pngResolution({ ...size, width: 4096, height: 4096 }, 1), {
    width: 4096,
    height: 4096,
  });
  assert.throws(
    () => pngResolution({ ...size, width: 4097, height: 4096 }, 1),
    /16.8 megapixels/,
  );
  assert.throws(
    () => pngResolution({ ...size, width: 2731, height: 100 }, 3),
    /8,192 px/,
  );
});

test("crops a selection to its scene bounds with an integer margin", () => {
  const objects = [
    { left: -7.3, top: 51.7, width: 15, height: 22.4 },
    { left: 45.1, top: 62, width: 13, height: 29 },
  ];
  assert.deepEqual(selectionBounds(objects, 5), {
    left: -13,
    top: 46,
    width: 77,
    height: 50,
  });
  assert.deepEqual(
    selectionBounds([{ left: 0, top: 0, width: 0, height: 0 }], 0),
    { left: 0, top: 0, width: 1, height: 1 },
  );
  assert.equal(exportMargin(-5), 0);
  assert.equal(exportMargin(900), 128);
  assert.throws(() => selectionBounds([], 8), /visible object/);
});
