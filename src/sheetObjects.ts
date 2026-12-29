import {
  Ellipse,
  FabricImage,
  FabricText,
  Group,
  Line,
  Path,
  Rect,
  type FabricObject,
} from "fabric";
import { around, type Box } from "./alignObjects";
import { behindCover, tapPart } from "./annotations";
import { SHAPES } from "./solidObjects";
import { t } from "./i18n";

export type SheetItem = { ids: string[]; kind: string; text: string };

// Strokes this close make one drawing, wider than high like a written line.
const NEAR = { x: 60, y: 12 };
// What starts within this height is read from left to right.
const ROW = 20;

// The cells of a table, one row after the other.
function cells(texts: string[], columns = texts.length) {
  const rows: string[] = [];
  for (let at = 0; at < texts.length; at += columns)
    rows.push(
      texts
        .slice(at, at + columns)
        .map((text) => text || t("empty"))
        .join(", "),
    );
  return rows.join(". ");
}

function describe(object: FabricObject): [kind: string, text?: string] {
  const { annotationKind, label, solid } = object;
  if (object.statement !== undefined)
    return [t("Exercise"), object.statement || label];
  if (object.latex) return [t("Equation"), object.latex];
  if (object.code) return [t("Code"), object.code.source];
  if (solid)
    return [
      SHAPES.find(([shape]) => shape === solid.shape)?.[1] ?? t("Drawing"),
      ["surface", "curve"].includes(solid.shape) ? label : undefined,
    ];
  if (object instanceof FabricImage) return [t("Image"), label];
  if (object instanceof FabricText) return [t("Text"), object.text];
  if (annotationKind === "note") return [t("Note"), object.noteText];
  const part = tapPart(object);
  if (part)
    return annotationKind === "mask"
      ? [t("Hidden answer"), part.visible ? t("covered") : t("shown")]
      : [t("Checkbox"), part.visible ? t("ticked") : t("not ticked")];
  if (object instanceof Group) {
    const inside = object.getObjects();
    if (object.userGroup)
      return [
        t("Group"),
        inside
          .map((item) => describe(item).filter(Boolean).join(" "))
          .join(". "),
      ];
    const texts = inside.flatMap((item) =>
      item instanceof FabricText ? [item.text] : [],
    );
    return [
      object.tableColumns ? t("Table") : (label ?? t("Group")),
      cells(texts, object.tableColumns),
    ];
  }
  if (object instanceof Rect) return [t("Rectangle")];
  if (object instanceof Ellipse) return [t("Ellipse")];
  if (object instanceof Line) return [t("Line")];
  return [label ?? t("Drawing")];
}

const near = (a: Box, b: Box) =>
  a.left < b.left + b.width + NEAR.x &&
  b.left < a.left + a.width + NEAR.x &&
  a.top < b.top + b.height + NEAR.y &&
  b.top < a.top + a.height + NEAR.y;

// What a sheet holds, in words and in the order one reads it. `objects` comes
// front first, as the canvas gives them to the studio.
export function sheetItems(objects: FabricObject[]): SheetItem[] {
  const hidden = behindCover(objects);
  const placed: { objects: FabricObject[]; box: Box }[] = [];
  for (const object of [...objects].reverse()) {
    if (!object.visible) continue;
    const box = object.getBoundingRect();
    const drawing =
      object instanceof Path && !object.locked
        ? placed.find(
            ({ objects: [first], box: other }) =>
              near(other, box) &&
              first instanceof Path &&
              !first.locked &&
              first.label === object.label,
          )
        : undefined;
    if (drawing) {
      drawing.objects.push(object);
      drawing.box = around([drawing.box, box]);
    } else placed.push({ objects: [object], box });
  }
  placed.sort((a, b) => a.box.top - b.box.top);
  const rows: (typeof placed)[] = [];
  for (const item of placed) {
    const row = rows.at(-1);
    if (row && item.box.top < row[0].box.top + ROW) row.push(item);
    else rows.push([item]);
  }
  return rows
    .flatMap((row) => row.sort((a, b) => a.box.left - b.box.left))
    .map(({ objects: [object, ...others] }) => {
      const [kind, text = ""] = others.length
        ? [
            t("Drawn by hand"),
            t("{count} strokes", { count: others.length + 1 }),
          ]
        : describe(object);
      // A statement is always read; an answer still covered never is.
      const secret = object.statement === undefined && hidden(object);
      return {
        ids: [object, ...others].map(({ id = "" }) => id),
        kind,
        text: [secret ? t("behind a hidden answer") : text]
          .concat(object.locked ? t("locked") : [])
          .filter(Boolean)
          .join(", "),
      };
    });
}
