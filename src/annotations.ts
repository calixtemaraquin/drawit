import {
  Circle,
  Group,
  Line,
  Path,
  Rect,
  Text,
  type FabricObject,
} from "fabric";
import {
  lineGeometry,
  type Coordinate,
  type LineOptions,
} from "./annotationGeometry";
import { t } from "./i18n";

export type AnnotationKind =
  "line" | "arrow" | "check" | "mask" | "stamp" | "note" | "signature";
export const STAMPS = ["APPROVED", "DRAFT", "REVIEWED", "URGENT"] as const;
export const annotationTools = [
  "line",
  "arrow",
  "check",
  "mask",
  "stamp",
  "note",
  "signature",
] as const;

declare module "fabric" {
  interface FabricObject {
    annotationKind?: AnnotationKind;
    noteText?: string;
  }
  interface SerializedObjectProps {
    annotationKind?: AnnotationKind;
    noteText?: string;
  }
}

function ofKind(kind: AnnotationKind, objects: FabricObject[]): FabricObject[] {
  return objects.flatMap((object) =>
    !object.visible
      ? []
      : object.annotationKind === kind
        ? [object]
        : object instanceof Group && object.userGroup
          ? ofKind(kind, object.getObjects())
          : [],
  );
}
export const sheetNotes = (objects: FabricObject[]) => ofKind("note", objects);
export const sheetMasks = (objects: FabricObject[]) => ofKind("mask", objects);

function annotation(
  kind: AnnotationKind,
  label: string,
  children: FabricObject[],
) {
  return new Group(children, { annotationKind: kind, label });
}

function place(object: FabricObject, point: Coordinate) {
  object.set({ left: point.x, top: point.y });
  object.setCoords();
  return object;
}

function vertices(points: Coordinate[]) {
  return (
    points
      .map(({ x, y }, index) => `${index ? "L" : "M"} ${x} ${y}`)
      .join(" ") + " Z"
  );
}

export function createLine(
  kind: "line" | "arrow",
  start: Coordinate,
  end: Coordinate,
  lock: boolean,
  options: LineOptions,
) {
  const geometry = lineGeometry(start, end, lock, options);
  if (geometry.length < 0.5) return;
  const segment = new Line([start.x, start.y, geometry.end.x, geometry.end.y], {
    stroke: options.color,
    strokeWidth: options.width,
    strokeDashArray: geometry.dash,
    strokeLineCap: geometry.cap,
  });
  const tips = geometry.tips.map(
    (tip) => new Path(vertices(tip), { fill: options.color, strokeWidth: 0 }),
  );
  return annotation(kind, kind === "line" ? t("Line") : t("Arrow"), [
    segment,
    ...tips,
  ]);
}

export function createCheck(
  point: Coordinate,
  color: string,
  cross: boolean,
  ticked = false,
) {
  const box = new Rect({
    left: 0,
    top: 0,
    width: 24,
    height: 24,
    rx: 3,
    ry: 3,
    fill: "transparent",
    stroke: color,
    strokeWidth: 2,
  });
  const mark = new Path(
    cross ? "M 6 6 L 19 19 M 19 6 L 6 19" : "M 5 13 L 10 18 L 21 7",
    {
      fill: "transparent",
      stroke: color,
      strokeWidth: 2.4,
      strokeLineCap: "round",
      strokeLineJoin: "round",
      visible: ticked,
    },
  );
  return place(
    annotation("check", cross ? t("Cross box") : t("Checkbox"), [box, mark]),
    point,
  );
}

// Covers an answer; the outline tells where it is once it shows.
export function createMask(start: Coordinate, end: Coordinate) {
  const frame = {
    width: Math.max(12, Math.abs(end.x - start.x)),
    height: Math.max(12, Math.abs(end.y - start.y)),
    rx: 4,
    ry: 4,
  };
  return place(
    annotation("mask", t("Hidden answer"), [
      new Rect({
        ...frame,
        fill: "transparent",
        stroke: "#8f9aaf",
        strokeDashArray: [6, 5],
      }),
      new Rect({ ...frame, fill: "#dfe3ec", strokeWidth: 0 }),
    ]),
    { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y) },
  );
}

// The tick of a checkbox, the cover of an answer: what a tap shows or hides.
export function tapPart(object?: FabricObject) {
  return object instanceof Group &&
    (object.annotationKind === "check" || object.annotationKind === "mask")
    ? object.item(1)
    : undefined;
}

export function showTapPart(object: FabricObject, visible: boolean) {
  tapPart(object)?.set("visible", visible);
  object.set("dirty", true);
}

export function createStamp(point: Coordinate, value: string, color: string) {
  const text = new Text(value, {
    left: 10,
    top: 7,
    fontFamily: "system-ui",
    fontSize: 23,
    fontWeight: "bold",
    fill: color,
  });
  const frame = new Rect({
    left: 0,
    top: 0,
    width: text.width + 20,
    height: text.height + 14,
    rx: 4,
    ry: 4,
    fill: "transparent",
    stroke: color,
    strokeWidth: 2,
  });
  return place(annotation("stamp", t("Stamp"), [frame, text]), point);
}

export function createNote(point: Coordinate, text: string) {
  const pin = new Circle({
    radius: 12,
    fill: "#ffd264",
    stroke: "#8a6123",
    strokeWidth: 1,
  });
  const icon = new Path("M 6 8 H 19 M 6 13 H 19 M 6 18 H 15", {
    fill: "transparent",
    stroke: "#634619",
    strokeWidth: 1.6,
    strokeLineCap: "round",
  });
  const object = annotation("note", t("Note"), [pin, icon]);
  object.set("noteText", text);
  return place(object, point);
}

export function signatureObject(
  point: Coordinate,
  paths: string[],
  color: string,
) {
  const strokes = paths.map(
    (path) => new Path(path, { fill: color, strokeWidth: 0 }),
  );
  const object = annotation("signature", t("Signature"), strokes);
  object.scale(
    Math.min(
      1.5,
      180 / Math.max(1, object.width),
      80 / Math.max(1, object.height),
    ),
  );
  return place(object, point);
}
