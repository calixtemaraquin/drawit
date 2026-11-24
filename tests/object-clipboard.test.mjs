import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const { clipboardCenter, renewObjectIds } = await loadSource(
  "../src/objectClipboard.ts",
);

test("pasting regenerates nested note and group identities without changing the source", () => {
  const clipPath = { type: "Path", inverted: true, path: [["M", 2, 4]] };
  const original = [
    {
      id: "group",
      userGroup: true,
      objects: [
        { id: "note", annotationKind: "note", noteText: "An independent note" },
        {
          id: "table",
          tableColumns: 2,
          tableRows: 1,
          objects: [{ text: "Cell" }],
        },
        { id: "ink", clipPath },
      ],
    },
  ];
  let seq = 0;
  const paste = () => renewObjectIds(original, () => String(++seq));
  const [first] = paste();
  const [second] = paste();
  assert.deepEqual(
    first.objects.map(({ id }) => id),
    ["2", "3", "5"],
  );
  assert.deepEqual(
    second.objects.map(({ id }) => id),
    ["7", "8", "10"],
  );
  assert.equal(second.objects[1].objects[0].text, "Cell");
  assert.deepEqual(second.objects[2].clipPath, clipPath);
  first.objects[0].noteText = "Edited";
  assert.equal(original[0].objects[0].id, "note");
  assert.equal(second.objects[0].noteText, "An independent note");
});

test("paste centers the combined bounds in the target, including negative positions", () => {
  assert.deepEqual(
    clipboardCenter([
      { left: -6, top: 10, width: 10, height: 4 },
      { left: 12, top: -2, width: 10, height: 3 },
    ]),
    { x: 8, y: 6 },
  );
});
