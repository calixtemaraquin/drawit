import { Group, Path, Text, type FabricObject } from "fabric";
import { compileExpression } from "./mathExpression";
import {
  CAVALIER,
  solidDrawing,
  surfaceDrawing,
  type Point,
  type SolidKind,
  type View,
} from "./solids";

export type FigureShape = SolidKind | "surface";

// Everything needed to draw a figure again, stored on the inserted object.
export type FigureSettings = {
  shape: FigureShape;
  width: number;
  depth: number;
  height: number;
  view: View;
  labelled: boolean;
  formula: string;
  range: number;
};

export const DEFAULT_FIGURE: FigureSettings = {
  shape: "cube",
  width: 4,
  depth: 3,
  height: 3,
  view: CAVALIER,
  labelled: true,
  formula: "sin(x) * cos(y)",
  range: 3,
};

// One unit of a figure (a centimetre in an exercise) in sheet units.
const UNIT = 40;

export type FigurePath = {
  d: string;
  kind: "visible" | "hidden" | "face";
  light?: number;
};
export type FigureShapes = {
  paths: FigurePath[];
  labels: { name: string; x: number; y: number }[];
  scale: number;
};

const coordinate = (value: number) => Math.round(value * UNIT * 100) / 100;
const line = (points: Point[], closed = false) =>
  points
    .map(
      ({ x, y }, index) =>
        `${index ? "L" : "M"} ${coordinate(x)} ${coordinate(-y)}`,
    )
    .join(" ") + (closed ? " Z" : "");

// The figure in sheet units, with y pointing down. Throws when a surface
// formula cannot be read.
export function figureShapes(settings: FigureSettings): FigureShapes {
  if (settings.shape === "surface") {
    const height = compileExpression(settings.formula, ["x", "y"]);
    const view =
      settings.view.kind === "free"
        ? settings.view
        : { kind: "free" as const, yaw: 35, pitch: 25 };
    const { faces, scale } = surfaceDrawing(
      (x, y) => height({ x, y }),
      view,
      settings.range,
    );
    return {
      paths: faces.map((face) => ({
        d: line(face.points, true),
        kind: "face",
        light: face.light,
      })),
      labels: [],
      scale,
    };
  }
  const drawing = solidDrawing(
    {
      kind: settings.shape,
      width: settings.width,
      depth: settings.shape === "cube" ? settings.width : settings.depth,
      height: settings.shape === "cube" ? settings.width : settings.height,
    },
    settings.view,
    settings.labelled,
  );
  return {
    paths: [
      ...drawing.hidden.map((points): FigurePath => ({
        d: line(points),
        kind: "hidden",
      })),
      ...drawing.visible.map((points): FigurePath => ({
        d: line(points),
        kind: "visible",
      })),
    ],
    labels: drawing.labels.map((label) => ({
      name: label.name,
      x: label.x * UNIT,
      y: -label.y * UNIT,
    })),
    scale: 1,
  };
}

// Pale blue facets, lighter where they face the light.
export function faceFill(light = 0.5) {
  const mix = (low: number, high: number) =>
    Math.round(low + (high - low) * light);
  const hex = (value: number) => value.toString(16).padStart(2, "0");
  return `#${hex(mix(196, 241))}${hex(mix(208, 245))}${hex(mix(228, 252))}`;
}

export function figureGroup(settings: FigureSettings, color: string): Group {
  const { paths, labels } = figureShapes(settings);
  const objects: FabricObject[] = [];
  const merge = (kind: FigurePath["kind"]) =>
    paths
      .filter((path) => path.kind === kind)
      .map((path) => path.d)
      .join(" ");
  if (settings.shape === "surface")
    for (const path of paths)
      objects.push(
        new Path(path.d, {
          fill: faceFill(path.light),
          stroke: color,
          strokeWidth: 0.8,
          strokeLineJoin: "round",
          opacity: 1,
        }),
      );
  else {
    const hidden = merge("hidden");
    if (hidden)
      objects.push(
        new Path(hidden, {
          fill: "",
          stroke: color,
          strokeWidth: 2,
          strokeDashArray: [8, 6],
          strokeLineCap: "butt",
          strokeLineJoin: "round",
        }),
      );
    const visible = merge("visible");
    if (visible)
      objects.push(
        new Path(visible, {
          fill: "",
          stroke: color,
          strokeWidth: 2.5,
          strokeLineCap: "round",
          strokeLineJoin: "round",
        }),
      );
    for (const label of labels) {
      const text = new Text(label.name, {
        fontSize: 22,
        fontFamily: "system-ui",
        fill: color,
      });
      text.set({
        left: label.x - text.width / 2,
        top: label.y - text.height / 2,
      });
      objects.push(text);
    }
  }
  if (!objects.length) throw new Error("Empty figure");
  const group = new Group(objects, { subTargetCheck: false });
  group.set({ solid: settings, label: figureName(settings) });
  return group;
}

export function figureName(settings: FigureSettings) {
  return settings.shape === "surface"
    ? `z = ${settings.formula}`
    : settings.shape;
}
