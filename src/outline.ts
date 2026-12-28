import { exerciseName, headingRank, type Exercise } from "./exerciseDetection";
import type { DrawingPage } from "./project";

export type OutlineRow = {
  sheet: string;
  number: number;
  title: string;
  level: number;
  // Where the exercise starts on its sheet.
  y: number;
};

type SavedImage = {
  type?: string;
  label?: string;
  statement?: string;
  top?: number;
};

// Exercises imported before their statement was kept only have their title.
const isExercise = ({ type, label, statement }: SavedImage) =>
  type?.toLowerCase() === "image" &&
  !!label &&
  (statement !== undefined ||
    (headingRank(label) !== undefined && !/\.\w{2,4}$/.test(label)));

const cutOut = (page: DrawingPage) =>
  ((page.json?.objects ?? []) as SavedImage[]).filter(isExercise);

export const hasOutline = (pages: DrawingPage[]) =>
  pages.some((page) => page.document?.original || cutOut(page).length > 0);

// `found` holds the exercises of each PDF of the book, by source.
export function bookOutline(
  pages: DrawingPage[],
  found: Map<string, Pick<Exercise, "title" | "parts">[]>,
): OutlineRow[] {
  const kept = new Set(
    pages.map(
      ({ document }) => `${document?.pageNumber} ${document?.original?.src}`,
    ),
  );
  const rows = pages.flatMap((page, index) => {
    const source = page.document?.original?.src ?? "";
    const onPage = (found.get(source) ?? []).flatMap(({ title, parts }) => {
      const start = parts.find((part) =>
        kept.has(`${part.pageNumber} ${source}`),
      );
      return start?.pageNumber === page.document?.pageNumber
        ? [{ title, y: start!.region.y * page.height }]
        : [];
    });
    const pictures = cutOut(page).map(({ label, top }) => ({
      title: label!,
      y: top ?? 0,
    }));
    return [...onPage, ...pictures]
      .sort((a, b) => a.y - b.y)
      .map(({ title, y }) => ({
        sheet: page.id,
        number: index + 1,
        title: exerciseName(title),
        level: headingRank(title) ?? 0,
        y,
      }));
  });
  const ranks = [...new Set(rows.map(({ level }) => level))].sort();
  return rows.map((row) => ({ ...row, level: ranks.indexOf(row.level) }));
}
