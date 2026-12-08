import assert from "node:assert/strict";
import { test } from "node:test";
import { loadSource } from "./load-source.mjs";

const {
  eventShortcut,
  findCommands,
  paletteGroups,
  readBindings,
  shortcutConflict,
  shortcutFor,
  shortcutLabel,
} = await loadSource("../src/commands.ts");

test("normalizes shortcuts across platforms, shifted punctuation and navigation keys", () => {
  assert.equal(eventShortcut({ key: "k", ctrlKey: true }), "Ctrl+K");
  assert.equal(eventShortcut({ key: "k", metaKey: true }), "Ctrl+K");
  assert.equal(
    eventShortcut({ key: "Z", metaKey: true, shiftKey: true }),
    "Ctrl+Shift+Z",
  );
  assert.equal(eventShortcut({ key: "?", shiftKey: true }), "?");
  assert.equal(eventShortcut({ key: "+", shiftKey: true }), "Plus");
  assert.equal(shortcutLabel("Plus"), "+");
  assert.equal(
    eventShortcut({
      key: "]",
      ctrlKey: true,
      altKey: true,
      getModifierState: (key) => key === "AltGraph",
    }),
    "]",
  );
  assert.equal(
    eventShortcut({ key: "ArrowUp", altKey: true, shiftKey: true }),
    "Alt+Shift+ArrowUp",
  );
  assert.equal(eventShortcut({ key: "Shift", shiftKey: true }), "");
  assert.equal(eventShortcut({ key: "k", isComposing: true }), "");
});

test("new studio shortcuts keep saved custom keys and respect presentation scope", () => {
  assert.equal(shortcutFor({}, "table"), "Shift+T");
  assert.equal(shortcutFor({}, "table-cell"), "C");
  assert.equal(shortcutFor({}, "note"), "N");
  assert.equal(shortcutConflict({}, "presentation-ink", "N"), undefined);
  assert.deepEqual(readBindings('{"pencil":"C","eraser":"Shift+T"}'), {
    pencil: "C",
    eraser: "Shift+T",
    table: "",
    "table-cell": "",
  });
});

test("detects reserved, default and custom shortcut conflicts", () => {
  assert.equal(shortcutConflict({}, "pencil", "Ctrl+C").id, "copy");
  assert.equal(shortcutConflict({}, "pencil", "Backspace").id, "delete");
  assert.equal(shortcutConflict({ eraser: "Q" }, "pencil", "Q").id, "eraser");
  assert.equal(shortcutConflict({ eraser: "Q" }, "pencil", "E"), undefined);
  assert.equal(shortcutFor({ pencil: "J" }, "pencil"), "J");
  assert.deepEqual(readBindings('{"undo":"J","pencil":"Q","unknown":"P"}'), {
    pencil: "Q",
  });
  assert.deepEqual(
    readBindings('{"pencil":"V","select":"J","marker":"J"}'),
    {},
  );
  assert.deepEqual(readBindings("invalid"), {});
});

test("finds fuzzy command and sheet names in relevance order", () => {
  const commands = [
    { label: "Export book as PDF" },
    { label: "Open sheet: Field sketches" },
    { label: "Field notes" },
  ];
  assert.deepEqual(findCommands(commands, "  FSK  "), [commands[1]]);
  assert.deepEqual(findCommands(commands, "field"), [commands[2], commands[1]]);
  assert.deepEqual(findCommands(commands, "expdf"), [commands[0]]);
  assert.deepEqual(findCommands(commands, "missing"), []);
});

test("an empty palette opens on recent books, then on the commands run last", () => {
  const commands = ["pencil", "grid", "book:a", "book:b", "sheet:1"].map(
    (id) => ({ id }),
  );
  const groups = (list, recent) =>
    paletteGroups(list, recent).map(({ label, commands }) => [
      label,
      commands.map(({ id }) => id),
    ]);
  assert.deepEqual(groups(commands, ["grid", "gone"]), [
    ["Recent books", ["book:a", "book:b"]],
    ["Recent commands", ["grid"]],
    ["All commands", ["pencil", "sheet:1"]],
  ]);
  assert.deepEqual(groups(commands.slice(0, 2), []), [
    ["All commands", ["pencil", "grid"]],
  ]);
});
