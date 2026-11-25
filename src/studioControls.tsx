import type { Dispatch, SetStateAction } from "react";
import { Icon, type IconName } from "./icons";
import type { useDrawing } from "./useDrawing";

export { ANNOTATION_CONTROLS, TOOLS } from "./commands";

export type StudioMenu =
  "export" | "sheets" | "table" | "annotations" | "reading" | "shapes" | null;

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
