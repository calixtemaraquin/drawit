import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const { clipboardImage } = await loadSource("../src/imageClipboard.ts");

test("clipboard only returns PNG and JPEG files and never reads string data", () => {
  const png = { name: "a.png", type: "image/png" };
  const jpeg = { name: "b.jpg", type: "image/jpeg" };
  const text = {
    type: "text/plain",
    kind: "string",
    getAsFile: () => assert.fail(),
  };
  const gif = {
    type: "image/gif",
    kind: "file",
    getAsFile: () => assert.fail(),
  };
  const noTextRead = () => assert.fail();
  assert.equal(clipboardImage(null), undefined);
  assert.equal(
    clipboardImage({
      files: [gif, png],
      items: [text, gif],
      getData: noTextRead,
    }),
    png,
  );
  assert.equal(
    clipboardImage({ files: [], items: [text, gif], getData: noTextRead }),
    undefined,
  );
  assert.equal(
    clipboardImage({
      files: [],
      items: [
        text,
        gif,
        { type: "image/jpeg", kind: "file", getAsFile: () => jpeg },
      ],
      getData: noTextRead,
    }),
    jpeg,
  );
});
