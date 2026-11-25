import type { IconName } from "./icons";
import type { Tool } from "./useDrawing";

export const TOOLS: { id: Tool; icon: IconName; label: string; key: string }[] =
  [
    { id: "select", icon: "cursor", label: "Select", key: "V" },
    { id: "hand", icon: "hand", label: "Pan", key: "H" },
    { id: "pencil", icon: "pencil", label: "Pencil", key: "B" },
    { id: "marker", icon: "marker", label: "Highlighter", key: "M" },
    { id: "eraser", icon: "eraser", label: "Eraser", key: "E" },
    { id: "rectangle", icon: "rectangle", label: "Rectangle", key: "R" },
    { id: "ellipse", icon: "circle", label: "Ellipse", key: "O" },
    { id: "text", icon: "text", label: "Text", key: "T" },
    { id: "eyedropper", icon: "eyedropper", label: "Eyedropper", key: "I" },
    { id: "text-select", icon: "textSelect", label: "Text select", key: "S" },
  ];
export const ANNOTATION_CONTROLS = [
  { id: "line", icon: "line", label: "Line", key: "L" },
  { id: "arrow", icon: "arrow", label: "Arrow", key: "A" },
  { id: "check", icon: "checkbox", label: "Checkbox" },
  { id: "stamp", icon: "stamp", label: "Stamp" },
  { id: "note", icon: "note", label: "Note" },
  { id: "signature", icon: "signature", label: "Signature" },
] as const;

type Definition = {
  id: string;
  label: string;
  key?: string;
  alternate?: string;
  fixed?: boolean;
  presentationOnly?: boolean;
};
export type Bindings = Record<string, string>;
export type Command = Definition & {
  run: () => unknown;
  repeat?: boolean;
};

export const toolCommands = [...TOOLS, ...ANNOTATION_CONTROLS];
export const definitions: Definition[] = [
  ...toolCommands.map((tool) => ({
    id: tool.id,
    label: tool.label,
    key: "key" in tool ? tool.key : undefined,
  })),
  { id: "palette", label: "Command palette", key: "Ctrl+K" },
  { id: "settings", label: "Settings" },
  { id: "shortcuts", label: "Shortcut settings" },
  { id: "help", label: "Help and shortcuts", key: "?" },
  { id: "light", label: "Light theme" },
  { id: "dark", label: "Dark theme" },
  { id: "system", label: "Follow system theme" },
  { id: "library", label: "Open library" },
  { id: "resume", label: "Resume drawing" },
  { id: "project", label: "Open current project" },
  { id: "new-project", label: "New project" },
  { id: "new-book", label: "New book" },
  { id: "rename-project", label: "Rename project" },
  { id: "import", label: "Import PDF, image, or Drawit book" },
  { id: "pdf", label: "Export book as PDF" },
  { id: "png", label: "Export current sheet as PNG" },
  { id: "replay", label: "Sheet replay and video" },
  { id: "svg", label: "Export current sheet as SVG" },
  { id: "selection-png", label: "Export selection as PNG" },
  { id: "selection-svg", label: "Export selection as SVG" },
  { id: "book", label: "Export editable Drawit book", key: "Ctrl+S" },
  { id: "clip", label: "Clip from PDF" },
  { id: "open-clip-source", label: "Open clip source" },
  { id: "find", label: "Find in PDF book", key: "Ctrl+F" },
  { id: "sheets", label: "Show sheet list" },
  { id: "new-sheet", label: "New sheet", key: "Ctrl+Enter" },
  { id: "previous-sheet", label: "Previous sheet", key: "Alt+ArrowUp" },
  { id: "next-sheet", label: "Next sheet", key: "Alt+ArrowDown" },
  { id: "move-up", label: "Move sheet up", key: "Alt+Shift+ArrowUp" },
  { id: "move-down", label: "Move sheet down", key: "Alt+Shift+ArrowDown" },
  { id: "delete-sheet", label: "Delete sheet", key: "Ctrl+Shift+Backspace" },
  { id: "duplicate-sheet", label: "Duplicate sheet" },
  { id: "rename-sheet", label: "Rename sheet" },
  { id: "restore-sheet", label: "Restore deleted sheet" },
  { id: "undo", label: "Undo", key: "Ctrl+Z", fixed: true },
  {
    id: "redo",
    label: "Redo",
    key: "Ctrl+Shift+Z",
    alternate: "Ctrl+Y",
    fixed: true,
  },
  { id: "copy", label: "Copy selection", key: "Ctrl+C", fixed: true },
  { id: "cut", label: "Cut selection", key: "Ctrl+X", fixed: true },
  { id: "paste", label: "Paste objects", key: "Ctrl+V", fixed: true },
  { id: "group", label: "Group selection", key: "Ctrl+G" },
  { id: "ungroup", label: "Ungroup selection", key: "Ctrl+Shift+G" },
  {
    id: "delete",
    label: "Delete selection",
    key: "Delete",
    alternate: "Backspace",
  },
  { id: "duplicate", label: "Duplicate selection", key: "Ctrl+D" },
  { id: "deselect", label: "Clear selection", key: "Escape" },
  { id: "smaller-eraser", label: "Decrease eraser size", key: "[" },
  { id: "larger-eraser", label: "Increase eraser size", key: "]" },
  { id: "pan", label: "Temporarily pan", key: "Space" },
  { id: "fit", label: "Reset view", key: "0" },
  { id: "zoom-in", label: "Zoom in" },
  { id: "zoom-out", label: "Zoom out" },
  { id: "grid", label: "Toggle grid display" },
  { id: "alignment", label: "Alignment settings" },
  { id: "snap-grid", label: "Toggle snap to grid" },
  { id: "show-rulers", label: "Toggle rulers" },
  { id: "presentation", label: "Start presentation", key: "P" },
  {
    id: "presentation-laser",
    label: "Presentation laser pointer",
    presentationOnly: true,
    key: "Q",
  },
  {
    id: "presentation-ink",
    label: "Presentation temporary ink",
    presentationOnly: true,
    key: "N",
  },
  { id: "fullscreen", label: "Full screen" },
  { id: "controls", label: "Toggle studio controls", key: "Tab" },
  { id: "tool-settings", label: "Toggle tool settings" },
  { id: "presets", label: "Manage tool presets" },
  { id: "table", label: "Insert table" },
  { id: "table-cells", label: "Edit table cells" },
  { id: "sample", label: "Open sample sheet" },
  ...Array.from({ length: 9 }, (_, index) => ({
    id: `preset-${index + 1}`,
    label: `Tool preset ${index + 1}`,
    key: String(index + 1),
  })),
];

export function shortcutFor(bindings: Bindings, id: string) {
  return bindings[id] ?? definitions.find((item) => item.id === id)?.key ?? "";
}

export function shortcutLabel(key: string) {
  return key
    .replace(/ArrowUp/g, "↑")
    .replace(/ArrowDown/g, "↓")
    .replace(/ArrowLeft/g, "←")
    .replace(/ArrowRight/g, "→");
}

export function alternateFor(bindings: Bindings, id: string) {
  return bindings[id] === undefined
    ? definitions.find((item) => item.id === id)?.alternate
    : undefined;
}

export function eventShortcut(event: KeyboardEvent) {
  const { key } = event;
  if (
    event.isComposing ||
    !key ||
    /^(Alt|AltGraph|Control|Meta|Shift|CapsLock|NumLock|Dead|Unidentified|Process)$/.test(
      key,
    )
  )
    return "";
  return [
    event.ctrlKey || event.metaKey ? "Ctrl" : "",
    event.altKey ? "Alt" : "",
    event.shiftKey && (key.length > 1 || /^[a-z ]$/i.test(key)) ? "Shift" : "",
    key === " "
      ? "Space"
      : key === "+"
        ? "Plus"
        : key.length === 1
          ? key.toUpperCase()
          : key,
  ]
    .filter(Boolean)
    .join("+");
}

export function shortcutConflict(bindings: Bindings, id: string, key: string) {
  const scope = definitions.find((item) => item.id === id)?.presentationOnly;
  if (
    scope &&
    ["ArrowRight", "ArrowLeft", "PageUp", "PageDown", "Escape"].includes(key)
  )
    return { id: "presentation-navigation", label: "Presentation navigation" };
  return definitions.find(
    (item) =>
      item.id !== id &&
      (item.fixed || item.presentationOnly === scope) &&
      (shortcutFor(bindings, item.id) === key ||
        alternateFor(bindings, item.id) === key),
  );
}

export function readBindings(value: string | null): Bindings {
  try {
    const parsed = JSON.parse(value || "{}") as Bindings | null;
    const result: Bindings = {};
    for (const item of definitions) {
      const key = parsed?.[item.id];
      if (!item.fixed && typeof key === "string" && key.length < 48)
        result[item.id] = key;
    }
    if (
      result.presentation === undefined &&
      Object.entries(result).some(
        ([id, key]) =>
          key === "P" &&
          !definitions.find((item) => item.id === id)?.presentationOnly,
      )
    )
      result.presentation = "";
    let invalid = Object.entries(result).filter(
      ([id, key]) => key && shortcutConflict(result, id, key),
    );
    while (invalid.length) {
      invalid.forEach(([id]) => delete result[id]);
      invalid = Object.entries(result).filter(
        ([id, key]) => key && shortcutConflict(result, id, key),
      );
    }
    return result;
  } catch {
    return {};
  }
}

function fuzzyScore(label: string, query: string) {
  const text = label.toLowerCase();
  const index = text.indexOf(query);
  if (index >= 0) return index + (text.length - query.length) / 100;
  let cursor = 0;
  let score = 20;
  for (const letter of query) {
    const next = text.indexOf(letter, cursor);
    if (next < 0) return Infinity;
    score += next - cursor;
    cursor = next + 1;
  }
  return score + text.length / 100;
}

export function findCommands<T extends { label: string }>(
  commands: T[],
  input: string,
) {
  const query = input
    .trim()
    .replace(/^\/\s*/, "")
    .toLowerCase();
  if (!query) return commands;
  return commands
    .map((command) => ({
      command,
      score: Math.min(
        fuzzyScore(command.label, query),
        fuzzyScore(
          command.label.replace(/\s+/g, ""),
          query.replace(/\s+/g, ""),
        ) + 0.5,
      ),
    }))
    .filter(({ score }) => Number.isFinite(score))
    .sort((a, b) => a.score - b.score)
    .map(({ command }) => command);
}
