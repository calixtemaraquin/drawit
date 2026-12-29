import { plain } from "./contentSearch";
import type { IconName } from "./icons";
import type { Template } from "./templates";
import type { Tool } from "./useDrawing";
import { t } from "./i18n";

export const TOOLS: { id: Tool; icon: IconName; label: string; key: string }[] =
  [
    { id: "select", icon: "cursor", label: t("Select"), key: "V" },
    { id: "hand", icon: "hand", label: t("Pan"), key: "H" },
    { id: "pencil", icon: "pencil", label: t("Pencil"), key: "B" },
    { id: "marker", icon: "marker", label: t("Highlighter"), key: "M" },
    { id: "eraser", icon: "eraser", label: t("Eraser"), key: "E" },
    { id: "rectangle", icon: "rectangle", label: t("Rectangle"), key: "R" },
    { id: "ellipse", icon: "circle", label: t("Ellipse"), key: "O" },
    { id: "text", icon: "text", label: t("Text"), key: "T" },
    { id: "eyedropper", icon: "eyedropper", label: t("Eyedropper"), key: "I" },
    {
      id: "text-select",
      icon: "textSelect",
      label: t("Text select"),
      key: "S",
    },
  ];
export const ANNOTATION_CONTROLS = [
  { id: "line", icon: "line", label: t("Line"), key: "L" },
  { id: "arrow", icon: "arrow", label: t("Arrow"), key: "A" },
  { id: "check", icon: "checkbox", label: t("Checkbox") },
  { id: "mask", icon: "eyeOff", label: t("Hide an answer") },
  { id: "stamp", icon: "stamp", label: t("Stamp") },
  { id: "note", icon: "note", label: t("Note") },
  { id: "signature", icon: "signature", label: t("Signature") },
] as const;

export const TEMPLATES: { id: Template; label: string; keywords: string }[] = [
  {
    id: "exercises",
    label: t("Exercise sheet"),
    keywords: "modèle template td exercices devoir homework",
  },
  {
    id: "course",
    label: t("Course notes"),
    keywords: "modèle template cours cornell notes",
  },
  {
    id: "study",
    label: t("Study sheet"),
    keywords: "modèle template fiche révision réviser revision",
  },
  {
    id: "week",
    label: t("Week"),
    keywords: "modèle template semaine planning agenda planner",
  },
];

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
  // Shown where a shortcut would be, such as when a book was last edited.
  hint?: string;
  // The words of the label that answer the search.
  found?: string;
};

const studioShortcuts: Record<string, string> = {
  check: "X",
  stamp: "D",
  note: "N",
  signature: "Shift+S",
  table: "Shift+T",
  "table-cell": "C",
  figure: "F",
  grid: "G",
  "zoom-in": "Plus",
  "zoom-out": "-",
  "smaller-eraser": "Shift+ArrowLeft",
  "larger-eraser": "Shift+ArrowRight",
  "tool-settings": "Ctrl+B",
};

export const toolCommands = [...TOOLS, ...ANNOTATION_CONTROLS];
const commandDefinitions: Definition[] = [
  ...toolCommands.map((tool) => ({
    id: tool.id,
    label: tool.label,
    key: "key" in tool ? tool.key : undefined,
  })),
  { id: "palette", label: t("Command palette"), key: "Ctrl+K" },
  { id: "settings", label: t("Settings") },
  { id: "shortcuts", label: t("Shortcut settings") },
  { id: "help", label: t("Help and shortcuts"), key: "?" },
  { id: "light", label: t("Light theme") },
  { id: "dark", label: t("Dark theme") },
  { id: "system", label: t("Follow system theme") },
  { id: "library", label: t("Home") },
  { id: "resume", label: t("Back to the open book") },
  { id: "project", label: t("Open current project") },
  { id: "new-project", label: t("New project") },
  { id: "new-book", label: t("New book") },
  { id: "rename-project", label: t("Rename project") },
  { id: "import", label: t("Import PDF, image, or Drawit book") },
  { id: "pdf", label: t("Export book as PDF") },
  { id: "png", label: t("Export current sheet as PNG") },
  { id: "replay", label: t("Sheet replay and video") },
  { id: "svg", label: t("Export current sheet as SVG") },
  { id: "selection-png", label: t("Export selection as PNG") },
  { id: "selection-svg", label: t("Export selection as SVG") },
  { id: "book", label: t("Export editable Drawit book"), key: "Ctrl+S" },
  { id: "clip", label: t("Clip from PDF") },
  { id: "open-clip-source", label: t("Open clip source") },
  { id: "find", label: t("Find in PDF book"), key: "Ctrl+F" },
  { id: "sheets", label: t("Show sheet list") },
  { id: "objects", label: t("Show the objects of the sheet") },
  { id: "new-sheet", label: t("New sheet"), key: "Ctrl+Enter" },
  ...TEMPLATES.map(({ id, label }) => ({
    id: `template-${id}`,
    label: t("New sheet: {name}", { name: label }),
  })),
  { id: "previous-sheet", label: t("Previous sheet"), key: "Alt+ArrowUp" },
  { id: "next-sheet", label: t("Next sheet"), key: "Alt+ArrowDown" },
  { id: "move-up", label: t("Move sheet up"), key: "Alt+Shift+ArrowUp" },
  { id: "move-down", label: t("Move sheet down"), key: "Alt+Shift+ArrowDown" },
  { id: "delete-sheet", label: t("Delete sheet"), key: "Ctrl+Shift+Backspace" },
  { id: "duplicate-sheet", label: t("Duplicate sheet") },
  { id: "rename-sheet", label: t("Rename sheet") },
  { id: "restore-sheet", label: t("Restore deleted sheet") },
  { id: "undo", label: t("Undo"), key: "Ctrl+Z", fixed: true },
  {
    id: "redo",
    label: t("Redo"),
    key: "Ctrl+Shift+Z",
    alternate: "Ctrl+Y",
    fixed: true,
  },
  { id: "copy", label: t("Copy selection"), key: "Ctrl+C", fixed: true },
  { id: "cut", label: t("Cut selection"), key: "Ctrl+X", fixed: true },
  { id: "paste", label: t("Paste objects"), key: "Ctrl+V", fixed: true },
  { id: "group", label: t("Group selection"), key: "Ctrl+G" },
  { id: "ungroup", label: t("Ungroup selection"), key: "Ctrl+Shift+G" },
  {
    id: "delete",
    label: t("Delete selection"),
    key: "Delete",
    alternate: "Backspace",
  },
  { id: "duplicate", label: t("Duplicate selection"), key: "Ctrl+D" },
  {
    id: "lock",
    label: t("Lock or unlock the selection"),
    key: "Ctrl+Shift+L",
  },
  { id: "hide-answers", label: t("Hide all answers") },
  { id: "show-answers", label: t("Show all answers") },
  { id: "deselect", label: t("Clear selection"), key: "Escape" },
  { id: "smaller-eraser", label: t("Decrease eraser size"), alternate: "[" },
  { id: "larger-eraser", label: t("Increase eraser size"), alternate: "]" },
  { id: "pan", label: t("Temporarily pan"), key: "Space" },
  { id: "fit", label: t("Reset view"), key: "0" },
  { id: "zoom-in", label: t("Zoom in") },
  { id: "zoom-out", label: t("Zoom out") },
  { id: "grid", label: t("Toggle grid display") },
  { id: "alignment", label: t("Alignment settings") },
  { id: "snap-grid", label: t("Toggle snap to grid") },
  { id: "show-rulers", label: t("Toggle rulers") },
  { id: "presentation", label: t("Start presentation"), key: "P" },
  {
    id: "presentation-laser",
    label: t("Presentation laser pointer"),
    presentationOnly: true,
    key: "Q",
  },
  {
    id: "presentation-ink",
    label: t("Presentation temporary ink"),
    presentationOnly: true,
    key: "N",
  },
  { id: "fullscreen", label: t("Full screen") },
  { id: "controls", label: t("Toggle studio controls"), key: "Tab" },
  { id: "tool-settings", label: t("Toggle tool settings") },
  { id: "presets", label: t("Manage tool presets") },
  { id: "table", label: t("Insert table") },
  { id: "insert-menu", label: t("Insert menu"), key: "/" },
  { id: "equation", label: t("Insert equation"), key: "Ctrl+M" },
  { id: "paper-plain", label: t("Plain paper") },
  { id: "paper-lines", label: t("Lined paper") },
  { id: "paper-squares", label: t("Squared paper (5 mm)") },
  { id: "paper-seyes", label: t("Seyès paper") },
  { id: "paper-graph", label: t("Graph paper (mm)") },
  { id: "paper-dots", label: t("Dotted paper") },
  { id: "edit-equation", label: t("Edit equation") },
  { id: "figure", label: t("Insert a solid or surface") },
  { id: "curve", label: t("Insert a function curve") },
  { id: "code", label: t("Insert code") },
  { id: "edit-figure", label: t("Edit figure") },
  { id: "edit-code", label: t("Edit code") },
  { id: "table-cell", label: t("Type in a table cell") },
  { id: "table-cells", label: t("Edit table cells") },
  { id: "ruler", label: t("Ruler") },
  { id: "set-square", label: t("Set square") },
  { id: "compass", label: t("Compass") },
  { id: "read-aloud", label: t("Read aloud or stop") },
  { id: "sample", label: t("Try with an exercise") },
  ...Array.from({ length: 9 }, (_, index) => ({
    id: `preset-${index + 1}`,
    label: t("Tool preset {value}", { value: index + 1 }),
    key: String(index + 1),
  })),
];
export const definitions: Definition[] = commandDefinitions.map((command) => ({
  ...command,
  key: studioShortcuts[command.id] ?? command.key,
}));

export function shortcutFor(bindings: Bindings, id: string) {
  return bindings[id] ?? definitions.find((item) => item.id === id)?.key ?? "";
}

export function shortcutLabel(key: string) {
  return key
    .replace(/\bSpace\b/g, t("Space"))
    .replace(/\bShift\b/g, t("Shift"))
    .replace(/ArrowUp/g, "↑")
    .replace(/ArrowDown/g, "↓")
    .replace(/ArrowLeft/g, "←")
    .replace(/ArrowRight/g, "→")
    .replace(/\bPlus\b/g, "+");
}

export function alternateFor(bindings: Bindings, id: string) {
  return bindings[id] === undefined
    ? definitions.find((item) => item.id === id)?.alternate
    : undefined;
}

export const ARROWS: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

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
  const altGraph = key.length === 1 && event.getModifierState?.("AltGraph");
  return [
    event.metaKey || (event.ctrlKey && !altGraph) ? "Ctrl" : "",
    event.altKey && !altGraph ? "Alt" : "",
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
    return {
      id: "presentation-navigation",
      label: t("Presentation navigation"),
    };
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
    // Added defaults yield to saved custom keys in the same shortcut scope.
    const canYield = (id: string) =>
      id === "presentation" || Object.hasOwn(studioShortcuts, id);
    for (const { id, key, alternate } of definitions) {
      if (
        canYield(id) &&
        result[id] === undefined &&
        [key, alternate].some((choice) => {
          const conflict = choice && shortcutConflict(result, id, choice);
          return conflict && result[conflict.id] === choice;
        })
      )
        result[id] = "";
    }
    let invalid: string[];
    do {
      invalid = Object.keys(result).filter(
        (id) => result[id] && shortcutConflict(result, id, result[id]),
      );
      invalid.forEach((id) => delete result[id]);
    } while (invalid.length);
    return result;
  } catch {
    return {};
  }
}

function fuzzyScore(label: string, query: string) {
  const text = plain(label);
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
  const query = plain(input.trim().replace(/^\/\s*/, ""));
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

// With nothing typed, the palette opens on where you were: the latest books,
// then the commands you ran last.
export function paletteGroups<T extends { id: string }>(
  commands: T[],
  recent: string[],
) {
  const books = commands.filter(({ id }) => id.startsWith("book:")).slice(0, 5);
  const used = recent.flatMap(
    (id) => commands.find((command) => command.id === id) ?? [],
  );
  const first = new Set([...books, ...used]);
  return [
    { label: t("Recent books"), commands: books },
    { label: t("Recent commands"), commands: used },
    {
      label: t("All commands"),
      commands: commands.filter((command) => !first.has(command)),
    },
  ].filter((group) => group.commands.length);
}
