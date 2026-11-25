import type { Dispatch, SetStateAction } from "react";
import { Icon, type IconName } from "./icons";
import type { useDrawing, Tool } from "./useDrawing";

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

export type StudioMenu = "export" | "sheets" | "table" | "annotations" | null;

export function IconButton({
  icon,
  label,
  onClick,
  disabled,
  active,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={`icon-button ${active ? "active" : ""}`}
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

export type StudioScreen = "home" | "project" | "book";
export type StudioDrawing = ReturnType<typeof useDrawing>;
export type ToggleMenu = (menu: Exclude<StudioMenu, null>) => void;
export type Setter<T> = Dispatch<SetStateAction<T>>;
