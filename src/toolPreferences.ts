import { t } from "./i18n";
export type BrushSettings = {
  tool: "pencil" | "marker";
  color: string;
  width: number;
  smoothing: number;
};

export type BrushPreset = BrushSettings & { id: string; name: string };
export type ToolPreferences = { recent: string[]; presets: BrushPreset[] };

export const MAX_PRESETS = 9;
export const DEFAULT_TOOL_PREFERENCES: ToolPreferences = {
  recent: [],
  presets: [
    {
      id: "fine-pen",
      name: t("Fine pen"),
      tool: "pencil",
      color: "#26324b",
      width: 2,
      smoothing: 0.45,
    },
    {
      id: "felt-tip",
      name: t("Felt-tip"),
      tool: "pencil",
      color: "#4364df",
      width: 8,
      smoothing: 0.35,
    },
    {
      id: "highlighter",
      name: t("Highlighter"),
      tool: "marker",
      color: "#ffe14d",
      width: 4,
      smoothing: 0.3,
    },
  ],
};

// Default presets keep the English name they were saved with; show it in the
// interface language instead.
const DEFAULT_NAMES: Record<string, string> = {
  "fine-pen": "Fine pen",
  "felt-tip": "Felt-tip",
  highlighter: "Highlighter",
};

function isColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

function isPreset(value: unknown): value is BrushPreset {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<BrushPreset>;
  return (
    typeof p.id === "string" &&
    !!p.id &&
    typeof p.name === "string" &&
    !!p.name.trim() &&
    (p.tool === "pencil" || p.tool === "marker") &&
    isColor(p.color) &&
    typeof p.width === "number" &&
    p.width >= 1 &&
    p.width <= 40 &&
    typeof p.smoothing === "number" &&
    p.smoothing >= 0 &&
    p.smoothing <= 1
  );
}

export function normalizeToolPreferences(value: unknown): ToolPreferences {
  if (!value || typeof value !== "object") return DEFAULT_TOOL_PREFERENCES;
  const { recent, presets } = value as Partial<ToolPreferences>;
  const unique = new Map<string, BrushPreset>();
  if (Array.isArray(presets)) {
    for (const preset of presets)
      if (isPreset(preset) && !unique.has(preset.id)) {
        const name = preset.name.trim().slice(0, 36);
        unique.set(preset.id, {
          ...preset,
          name: name === DEFAULT_NAMES[preset.id] ? t(name) : name,
          color: preset.color.toLowerCase(),
        });
      }
  }
  return {
    recent: Array.isArray(recent)
      ? [
          ...new Set(
            recent.filter(isColor).map((color) => color.toLowerCase()),
          ),
        ].slice(0, 12)
      : [],
    presets: Array.isArray(presets)
      ? [...unique.values()].slice(0, MAX_PRESETS)
      : DEFAULT_TOOL_PREFERENCES.presets,
  };
}

export function rememberRecent(colors: string[], value: string) {
  const color = value.toLowerCase();
  if (!isColor(color) || colors[0] === color) return colors;
  return [color, ...colors.filter((entry) => entry !== color)].slice(0, 12);
}

export function pixelHex(r: number, g: number, b: number, alpha: number) {
  return (
    "#" +
    [r, g, b]
      .map((channel) =>
        Math.round((channel * alpha) / 255 + 255 - alpha)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
