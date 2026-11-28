import { useMemo, useRef, useState, type FormEvent } from "react";
import { CommandDialog } from "./CommandDialogs";
import {
  DEFAULT_FIGURE,
  faceFill,
  figureShapes,
  type FigureSettings,
  type FigureShape,
} from "./solidObjects";
import { CAVALIER } from "./solids";
import { t } from "./i18n";
import "./figure.css";

const SHAPES: [FigureShape, string][] = [
  ["cube", t("Cube")],
  ["box", t("Rectangular box")],
  ["pyramid", t("Square pyramid")],
  ["prism", t("Triangular prism")],
  ["tetrahedron", t("Tetrahedron")],
  ["cylinder", t("Cylinder")],
  ["cone", t("Cone")],
  ["sphere", t("Sphere")],
  ["surface", t("Surface z = f(x, y)")],
];

type Field = "width" | "depth" | "height";
const FIELDS: Record<FigureShape, [Field, string][]> = {
  surface: [],
  cube: [["width", t("Edge")]],
  box: [
    ["width", t("Length")],
    ["depth", t("Depth")],
    ["height", t("Height")],
  ],
  pyramid: [
    ["width", t("Base length")],
    ["depth", t("Base depth")],
    ["height", t("Height")],
  ],
  prism: [
    ["width", t("Base")],
    ["height", t("Height")],
    ["depth", t("Length")],
  ],
  tetrahedron: [
    ["width", t("Base")],
    ["depth", t("Depth")],
    ["height", t("Height")],
  ],
  cylinder: [
    ["width", t("Diameter")],
    ["height", t("Height")],
  ],
  cone: [
    ["width", t("Diameter")],
    ["height", t("Height")],
  ],
  sphere: [["width", t("Diameter")]],
};
const POLYHEDRA: FigureShape[] = [
  "cube",
  "box",
  "pyramid",
  "prism",
  "tetrahedron",
];
const PREVIEW_INK = "#2c2b28";
// Surfaces have no cavalier drawing; they start from this angle.
const SURFACE_VIEW = { kind: "free" as const, yaw: 35, pitch: 25 };

function bounds(shapes: ReturnType<typeof figureShapes>) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const path of shapes.paths)
    for (const [, x, y] of path.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) {
      xs.push(Number(x));
      ys.push(Number(y));
    }
  for (const label of shapes.labels) {
    xs.push(label.x - 12, label.x + 12);
    ys.push(label.y - 14, label.y + 14);
  }
  if (!xs.length) return "0 0 1 1";
  const pad = 16;
  const left = Math.min(...xs) - pad;
  const top = Math.min(...ys) - pad;
  return `${left} ${top} ${Math.max(...xs) - left + pad} ${Math.max(...ys) - top + pad}`;
}

export function FigureDialog({
  initial,
  submit,
  close,
}: {
  initial?: FigureSettings;
  submit: (settings: FigureSettings) => boolean;
  close: () => void;
}) {
  const [settings, setSettings] = useState<FigureSettings>(
    initial ?? DEFAULT_FIGURE,
  );
  const drag = useRef<{ id: number; x: number; y: number }>(undefined);
  const surface = settings.shape === "surface";
  const view =
    surface && settings.view.kind === "cavalier" ? SURFACE_VIEW : settings.view;
  const result = useMemo(() => {
    try {
      return { shapes: figureShapes({ ...settings, view }) };
    } catch (reason) {
      return {
        error:
          reason instanceof Error ? reason.message : t("Could not draw this."),
      };
    }
  }, [settings, view]);
  const valid =
    !!result.shapes &&
    [settings.width, settings.depth, settings.height, settings.range].every(
      (value) => Number.isFinite(value) && value > 0 && value <= 100,
    );

  const update = (change: Partial<FigureSettings>) =>
    setSettings((current) => ({ ...current, ...change }));
  const free = view.kind === "free" ? view : { yaw: 30, pitch: 20 };
  const turn = (yaw: number, pitch: number) =>
    update({
      view: {
        kind: "free",
        yaw: Math.round(((((yaw + 180) % 360) + 360) % 360) - 180),
        pitch: Math.round(Math.max(-10, Math.min(85, pitch))),
      },
    });

  function confirm(event?: FormEvent) {
    event?.preventDefault();
    if (!valid) return;
    if (submit({ ...settings, view })) close();
  }

  return (
    <CommandDialog
      id="figure-title"
      title={initial ? t("Edit figure") : t("Solid or surface")}
      close={close}
      className="figure-dialog"
    >
      <form onSubmit={confirm}>
        <div className="figure-layout">
          <div className="figure-controls">
            <label>
              {t("Figure")}
              <select
                value={settings.shape}
                onChange={(event) =>
                  update({ shape: event.target.value as FigureShape })
                }
              >
                {SHAPES.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {surface ? (
              <>
                <label>
                  z =
                  <input
                    value={settings.formula}
                    spellCheck={false}
                    aria-describedby="figure-status"
                    aria-invalid={!!result.error}
                    onChange={(event) =>
                      update({ formula: event.target.value })
                    }
                  />
                </label>
                <label>
                  {t("x and y from −a to a, with a =")}
                  <input
                    type="number"
                    min="0.5"
                    max="20"
                    step="0.5"
                    value={settings.range}
                    onChange={(event) =>
                      update({ range: event.target.valueAsNumber })
                    }
                  />
                </label>
              </>
            ) : (
              <div className="figure-sizes">
                {FIELDS[settings.shape].map(([field, label]) => (
                  <label key={field}>
                    {label}
                    <input
                      type="number"
                      min="0.5"
                      max="100"
                      step="0.5"
                      value={settings[field]}
                      onChange={(event) =>
                        update({ [field]: event.target.valueAsNumber })
                      }
                    />
                  </label>
                ))}
              </div>
            )}
            {!surface && (
              <fieldset className="figure-views">
                <legend>{t("Drawing")}</legend>
                <label>
                  <input
                    type="radio"
                    name="figure-view"
                    checked={view.kind === "cavalier"}
                    onChange={() => update({ view: CAVALIER })}
                  />
                  {t("Cavalier perspective")}
                </label>
                <label>
                  <input
                    type="radio"
                    name="figure-view"
                    checked={view.kind === "free"}
                    onChange={() => turn(free.yaw, free.pitch)}
                  />
                  {t("Free view")}
                </label>
              </fieldset>
            )}
            {view.kind === "free" && (
              <div className="figure-angles">
                <label>
                  {t("Turn")}
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    value={view.yaw}
                    onChange={(event) =>
                      turn(event.target.valueAsNumber, view.pitch)
                    }
                  />
                </label>
                <label>
                  {t("Tilt")}
                  <input
                    type="range"
                    min="-10"
                    max="85"
                    value={view.pitch}
                    onChange={(event) =>
                      turn(view.yaw, event.target.valueAsNumber)
                    }
                  />
                </label>
              </div>
            )}
            {POLYHEDRA.includes(settings.shape) && (
              <label className="figure-check">
                <input
                  type="checkbox"
                  checked={settings.labelled}
                  onChange={(event) =>
                    update({ labelled: event.target.checked })
                  }
                />
                {t("Name the vertices")}
              </label>
            )}
          </div>
          <div
            className="figure-preview"
            role="img"
            aria-label={t("Preview of the figure")}
            title={t("Drag to turn the figure")}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
              };
            }}
            onPointerMove={(event) => {
              const start = drag.current;
              if (start?.id !== event.pointerId) return;
              turn(
                free.yaw + (event.clientX - start.x) * 0.6,
                free.pitch + (event.clientY - start.y) * 0.4,
              );
              drag.current = { ...start, x: event.clientX, y: event.clientY };
            }}
            onPointerUp={() => (drag.current = undefined)}
            onLostPointerCapture={() => (drag.current = undefined)}
          >
            {result.shapes && (
              <svg viewBox={bounds(result.shapes)} aria-hidden="true">
                {result.shapes.paths.map((path, index) => (
                  <path
                    key={index}
                    d={path.d}
                    fill={path.kind === "face" ? faceFill(path.light) : "none"}
                    stroke={PREVIEW_INK}
                    strokeWidth={
                      path.kind === "face"
                        ? 0.8
                        : path.kind === "hidden"
                          ? 2
                          : 2.5
                    }
                    strokeDasharray={path.kind === "hidden" ? "8 6" : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {result.shapes.labels.map((label) => (
                  <text
                    key={label.name}
                    x={label.x}
                    y={label.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="22"
                    fill={PREVIEW_INK}
                  >
                    {label.name}
                  </text>
                ))}
              </svg>
            )}
          </div>
        </div>
        <p
          id="figure-status"
          role="status"
          className={result.error ? "figure-error" : undefined}
        >
          {result.error ??
            (result.shapes && result.shapes.scale < 1
              ? t("Heights are scaled by {scale} to fit.", {
                  scale: Math.round(result.shapes.scale * 1000) / 1000,
                })
              : view.kind === "free"
                ? t("Drag the preview to turn the figure.")
                : t("Hidden edges are dashed, as in textbooks."))}
        </p>
        <div className="clip-actions">
          <button type="button" className="secondary-button" onClick={close}>
            {t("Cancel")}
          </button>
          <button type="submit" className="primary-button" disabled={!valid}>
            {initial ? t("Update figure") : t("Insert figure")}
          </button>
        </div>
      </form>
    </CommandDialog>
  );
}
