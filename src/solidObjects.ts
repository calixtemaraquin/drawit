import { Group, Path, Text, type FabricObject } from "fabric";
import { curveDrawing, validWindow, type CurveWindow } from "./curve";
import { t } from "./i18n";
import { compileExpression } from "./mathExpression";
import {
  CAVALIER,
  solidDrawing,
  surfaceDrawing,
  type Point,
  type SolidKind,
  type View,
} from "./solids";

export type FigureShape = SolidKind | "surface" | "curve";

export const SHAPES: [FigureShape, string][] = [
  ["cube", t("Cube")],
  ["box", t("Rectangular box")],
  ["pyramid", t("Square pyramid")],
  ["prism", t("Triangular prism")],
  ["tetrahedron", t("Tetrahedron")],
  ["cylinder", t("Cylinder")],
  ["cone", t("Cone")],
  ["sphere", t("Sphere")],
  ["surface", t("Surface z = f(x, y)")],
  ["curve", t("Curve y = f(x)")],
];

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
  // Only curves use it; figures saved before curves existed have none.
  window?: CurveWindow;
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
export const DEFAULT_CURVE: FigureSettings = {
  ...DEFAULT_FIGURE,
  shape: "curve",
  formula: "x^2",
  window: { xMin: -5, xMax: 5, yMin: -5, yMax: 5 },
};

export type FigurePath = {
  d: string;
  kind: "visible" | "hidden" | "face" | "axis";
  light?: number;
};
export type FigureShapes = {
  paths: FigurePath[];
  labels: { name: string; x: number; y: number }[];
  labelSize: number;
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

// The figure in sheet units, with y pointing down. Throws when a formula
// cannot be read or shows nothing.
export function figureShapes(settings: FigureSettings): FigureShapes {
  if (settings.shape === "curve") {
    const view = settings.window ?? DEFAULT_CURVE.window!;
    if (!validWindow(view))
      throw new Error(t("Each axis must start before it ends."));
    const value = compileExpression(settings.formula, ["x"]);
    const { axes, curve, labels } = curveDrawing((x) => value({ x }), view);
    if (!curve.length)
      throw new Error(t("The curve is outside these axes. Change the bounds."));
    return {
      paths: [
        ...axes.map((points): FigurePath => ({
          d: line(points),
          kind: "axis",
        })),
        ...curve.map((points): FigurePath => ({
          d: line(points),
          kind: "visible",
        })),
      ],
      labels: labels.map(({ name, x, y }) => ({
        name,
        x: x * UNIT,
        y: -y * UNIT,
      })),
      labelSize: 14,
      scale: 1,
    };
  }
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
      labelSize: 22,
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
    labelSize: 22,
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
  const { paths, labels, labelSize } = figureShapes(settings);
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
    const axes = merge("axis");
    if (axes)
      objects.push(
        new Path(axes, {
          fill: "",
          stroke: color,
          strokeWidth: 1.2,
          strokeLineCap: "round",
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
        fontSize: labelSize,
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
  if (settings.shape === "surface") return `z = ${settings.formula}`;
  if (settings.shape === "curve") return `y = ${settings.formula}`;
  return settings.shape;
}
