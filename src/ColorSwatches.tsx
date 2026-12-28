import { Icon } from "./icons";
import { DEFAULT_HIGHLIGHTER_COLOR } from "./useDrawing";
import { t } from "./i18n";

export const COLORS = [
  "#26324b",
  "#4264e8",
  "#8b62c2",
  "#d96572",
  "#df9357",
  "#e9bd45",
  "#4f9978",
  "#4b9eb0",
  "#8f9aaf",
  "#ffffff",
];
const PALE = ["#ffffff", "#e9bd45", DEFAULT_HIGHLIGHTER_COLOR];

export function ColorSwatches({
  colors = COLORS,
  selected,
  choose,
}: {
  colors?: string[];
  selected: string;
  choose: (color: string) => void;
}) {
  return (
    <div className="color-palette">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          className={`swatch ${selected === color ? "selected" : ""}`}
          style={{ background: color }}
          onClick={() => choose(color)}
          aria-label={t("Color {color}", { color: color })}
          aria-pressed={selected === color}
        >
          {selected === color && (
            <Icon
              name="check"
              size={18}
              style={{ color: PALE.includes(color) ? "#26324b" : "#ffffff" }}
            />
          )}
        </button>
      ))}
    </div>
  );
}
