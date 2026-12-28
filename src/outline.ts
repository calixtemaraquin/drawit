import type { Exercise } from "./exerciseDetection";
import { exerciseName, headingRank, NUMBERED_RANK } from "./exerciseHeading";
import type { DrawingPage } from "./project";

export type OutlineRow = {
  sheet: string;
  number: number;
  title: string;
  level: number;
  // Where the exercise starts on its sheet, and where a box fits beside it.
  y: number;
  x: number;
  // The boxes to tick between its title and the next one.
  boxes: string[];
  // Whether they all are; an exercise made of others has no answer.
  done?: boolean;
};

type Saved = {
  type?: string;
  id?: string;
  label?: string;
  statement?: string;
  text?: string;
  annotationKind?: string;
  left?: number;
  top?: number;
  height?: number;
  scaleY?: number;
  objects?: { visible?: boolean }[];
};
type Title = { title: string; y: number; x: number };

// Exercises imported before their statement was kept only have their title.
const isExercise = ({ type, label, statement }: Saved) =>
  type?.toLowerCase() === "image" &&
  !!label &&
  (statement !== undefined ||
    (headingRank(label) !== undefined && !/\.\w{2,4}$/.test(label)));

// The room a box takes on the left of a title.
const BOX_ROOM = 34;

// The exercises of a sheet that are not in its PDF: pictures and typed titles.
function onSheet(page: DrawingPage): Title[] {
  return ((page.json?.objects ?? []) as Saved[]).flatMap((object) => {
    const line = object.text?.split("\n", 1)[0].trim() ?? "";
    const title = isExercise(object)
      ? object.label!
      : line.length <= 80 &&
          (headingRank(line) ?? NUMBERED_RANK) < NUMBERED_RANK
        ? line
        : undefined;
    return title
      ? [
          {
            title,
            y: object.top ?? 0,
            x: Math.max(4, (object.left ?? 0) - BOX_ROOM),
          },
        ]
      : [];
  });
}

export const hasOutline = (pages: DrawingPage[]) =>
  pages.some((page) => page.document?.original || onSheet(page).length > 0);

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
        ? [{ title, y: start!.region.y * page.height, x: 14 }]
        : [];
    });
    const titles = [...onPage, ...onSheet(page)].sort((a, b) => a.y - b.y);
    const boxes = ((page.json?.objects ?? []) as Saved[])
      .filter(({ annotationKind }) => annotationKind === "check")
      .map(({ id = "", top = 0, height = 0, scaleY = 1, objects }) => ({
        id,
        ticked: objects?.[1]?.visible !== false,
        // A box is often a little above the line it goes with.
        y: top + (height * scaleY) / 2 + 12,
      }));
    return titles.map(({ title, y, x }, at) => {
      const own = boxes.filter(
        (box) => box.y >= y && box.y < (titles[at + 1]?.y ?? Infinity),
      );
      return {
        sheet: page.id,
        number: index + 1,
        title: exerciseName(title),
        level: headingRank(title) ?? 0,
        y,
        x,
        boxes: own.map(({ id }) => id),
        done: own.length > 0 && own.every(({ ticked }) => ticked),
      };
    });
  });
  const ranks = [...new Set(rows.map(({ level }) => level))].sort();
  return rows.map((row, index) => ({
    ...row,
    level: ranks.indexOf(row.level),
    done: rows[index + 1]?.level > row.level ? undefined : row.done,
  }));
}
