import { t } from "./i18n";
export type ExerciseLayout = "below" | "beside" | "current";

export const EXERCISE_LAYOUTS: {
  id: ExerciseLayout;
  label: string;
  hint: string;
}[] = [
  { id: "below", label: t("Answer below"), hint: t("New portrait sheet") },
  { id: "beside", label: t("Answer beside"), hint: t("New landscape sheet") },
  { id: "current", label: t("This sheet"), hint: t("Insert as an image") },
];

const MAX_ENLARGEMENT = 2.2;

// Places a cropped statement, measured in PDF points, on a sheet. The scale
// converts points to sheet units and leaves room to write the answer.
export function exercisePlacement(
  layout: ExerciseLayout,
  size: { width: number; height: number },
  sheet: { width: number; height: number },
) {
  if (layout === "beside") {
    const scale = Math.min(
      MAX_ENLARGEMENT,
      (sheet.width * 0.5 - 70) / size.width,
      (sheet.height - 120) / size.height,
    );
    return { left: 50, top: 60, scale };
  }
  if (layout === "below") {
    const scale = Math.min(
      MAX_ENLARGEMENT,
      (sheet.width - 120) / size.width,
      (sheet.height * 0.75) / size.height,
    );
    return { left: 60, top: 60, scale };
  }
  const scale = Math.min(1.5, 600 / size.width, 450 / size.height);
  return { left: 0, top: 0, scale };
}

export function exerciseSheetName(file: string, exercise: string) {
  const base = file.replace(/\.pdf$/i, "");
  const room = 57 - exercise.length;
  const prefix =
    base.length <= room ? base : `${base.slice(0, Math.max(8, room - 1))}…`;
  return `${prefix} · ${exercise}`.slice(0, 60);
}
