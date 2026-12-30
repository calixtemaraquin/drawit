import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActiveSelection,
  Ellipse,
  Group,
  IText,
  Rect,
  type FabricObject,
} from "fabric";
import type { AnnotationKind } from "./annotations";
import type { Box } from "./alignObjects";
import type { SelectionMode } from "./selectionGesture";
import type { BrushSettings } from "./toolPreferences";
import type { InkBrush } from "./brushes";
import type { EraserMode } from "./eraser";
import type { Commit, DrawingSession } from "./useDrawingSession";
import {
  loadLuciole,
  LUCIOLE,
  rememberFont,
  sheetFont,
  type SheetFont,
} from "./sheetFont";
import { tableInfo, writeCells } from "./tableCells";
import { t } from "./i18n";

export type Tool =
  | AnnotationKind
  | "select"
  | "hand"
  | "pencil"
  | "rectangle"
  | "ellipse"
  | "text"
  | "text-select"
  | "eyedropper"
  | "eraser"
  | "marker";
export const DEFAULT_HIGHLIGHTER_COLOR = "#ffe14d";
const HIGHLIGHTER_COLOR_KEY = "drawit.highlighter-color";
const TOOL_NAMES: Record<Tool, string> = {
  select: t("Select"),
  hand: t("Pan"),
  pencil: t("Pencil"),
  rectangle: t("Rectangle"),
  ellipse: t("Ellipse"),
  text: t("Text"),
  "text-select": t("Text select"),
  eyedropper: t("Eyedropper"),
  line: t("Line"),
  arrow: t("Arrow"),
  check: t("Checkbox"),
  mask: t("Hide an answer"),
  stamp: t("Stamp"),
  note: t("Note"),
  signature: t("Signature"),
  eraser: t("Eraser"),
  marker: t("Highlighter"),
};
// Tables, figures, equations and groups are drawn by their parts.
const parts = (object: FabricObject): FabricObject[] =>
  object instanceof Group ? object.getObjects().flatMap(parts) : [object];

// The texts someone typed. Those of a figure, a code block or a stamp keep
// their own font.
export const typedTexts = (object: FabricObject) =>
  parts(object).filter((part) => part instanceof IText);

function setTextFont(object: FabricObject, font: SheetFont) {
  const info = tableInfo(object);
  if (info) writeCells(info, info.cells, "#26324b", font);
  else if (object instanceof Group) {
    object.getObjects().forEach((child) => setTextFont(child, font));
    if (typedTexts(object).length) object.triggerLayout();
  } else if (object instanceof IText) object.set("fontFamily", font);
  object.setCoords();
}

function readHighlighterColor() {
  try {
    const saved = localStorage.getItem(HIGHLIGHTER_COLOR_KEY);
    if (saved && /^#[0-9a-f]{6}$/i.test(saved)) return saved.toLowerCase();
  } catch {}
  return DEFAULT_HIGHLIGHTER_COLOR;
}

export type DrawingTools = ReturnType<typeof useDrawingTools>;

export function useDrawingTools({
  canvas,
  busy,
  notify,
  commit,
  rememberColor,
}: DrawingSession & {
  commit: Commit;
  rememberColor: (color: string) => void;
}) {
  const [tool, setToolState] = useState<Tool>("pencil");
  const [selectionMode, setSelectionMode] =
    useState<SelectionMode>("rectangle");
  const selectionModeRef = useRef<SelectionMode>(selectionMode);
  const toolRef = useRef<Tool>(tool);
  const beforeEyedropper = useRef<Tool>("pencil");
  const setTool = useCallback((next: Tool) => {
    if (next === "eyedropper" && toolRef.current !== "eyedropper")
      beforeEyedropper.current = toolRef.current;
    setToolState(next);
  }, []);
  const [color, setColor] = useState("#26324b");
  const colorRef = useRef(color);
  const [highlighterColor, setHighlighterColor] =
    useState(readHighlighterColor);
  const highlighterColorRef = useRef(highlighterColor);
  const [strokeWidth, setStrokeWidth] = useState(3);
  const widthRef = useRef(strokeWidth);
  const [eraserSize, setEraserSize] = useState(28);
  const eraserRef = useRef(eraserSize);
  const [eraserMode, setEraserMode] = useState<EraserMode>("partial");
  const eraserModeRef = useRef(eraserMode);
  const [snapToText, setSnapToText] = useState(true);
  const snapToTextRef = useRef(snapToText);
  useEffect(() => {
    snapToTextRef.current = snapToText;
  }, [snapToText]);
  const edgeRef = useRef<InkBrush["edge"]>(undefined);
  const guideStrokes = useCallback((edge?: InkBrush["edge"]) => {
    edgeRef.current = edge;
  }, []);
  const [smoothing, setSmoothing] = useState(0.3);
  const smoothingRef = useRef(smoothing);
  const [assist, setAssist] = useState(false);
  const assistRef = useRef(assist);
  const cursorEl = useRef<HTMLDivElement>(null);
  const [filled, setFilled] = useState(false);
  const filledRef = useRef(filled);
  const [font, setFont] = useState(sheetFont);
  const [opacity, setOpacity] = useState(100);
  const [selected, setSelected] = useState<FabricObject | null>(null);
  const [objects, setObjects] = useState<FabricObject[]>([]);
  // Where the bar of the selection goes; nowhere while the selection changes.
  const [selectionBox, setSelectionBox] = useState<Box | null>(null);
  const space = useRef(false);
  const temporaryEraser = useRef(false);
  const activeTool = useCallback(
    (): Tool =>
      temporaryEraser.current
        ? "eraser"
        : space.current
          ? "hand"
          : toolRef.current,
    [],
  );
  const configure = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const t = activeTool();
    c.isDrawingMode =
      !busy.current && ["pencil", "marker", "eraser"].includes(t);
    c.selection = t === "select" && selectionModeRef.current !== "lasso";
    // Every event has a type: each press counts as one made with Shift.
    c.selectionKey = (
      selectionModeRef.current === "tap" ? "type" : "shiftKey"
    ) as typeof c.selectionKey;
    c.skipTargetFind =
      t === "hand" ||
      t === "pencil" ||
      t === "eraser" ||
      t === "marker" ||
      t === "rectangle" ||
      t === "ellipse" ||
      t === "text" ||
      t === "text-select" ||
      t === "eyedropper" ||
      t === "line" ||
      t === "arrow" ||
      t === "stamp" ||
      t === "signature";
    c.defaultCursor =
      t === "hand"
        ? "grab"
        : t === "select" || t === "text-select"
          ? "default"
          : t === "eraser"
            ? "none"
            : "crosshair";
    c.freeDrawingCursor = t === "eraser" ? "none" : "crosshair";
    c.hoverCursor =
      t === "eraser"
        ? "not-allowed"
        : t === "select"
          ? "move"
          : c.defaultCursor;
    c.getObjects().forEach((o) => {
      // A press on a locked object goes through it; a click still selects it.
      o.selectable = t === "select" && !o.locked;
      // A text being typed has no handles, and gets them back by itself.
      if (o instanceof IText && o.isEditing) return;
      o.set({
        hasControls: !o.locked,
        lockMovementX: !!o.locked,
        lockMovementY: !!o.locked,
      });
      if (o instanceof IText) o.editable = !o.locked;
    });
    const brush = c.freeDrawingBrush as InkBrush;
    if (brush) {
      brush.color =
        t === "marker" ? highlighterColorRef.current : colorRef.current;
      brush.width =
        t === "eraser"
          ? eraserRef.current
          : t === "marker"
            ? Math.max(12, widthRef.current * 4)
            : widthRef.current;
      brush.erasing = t === "eraser";
      brush.eraserMode = eraserModeRef.current;
      brush.marker = t === "marker";
      brush.smoothing = smoothingRef.current;
      brush.assist = assistRef.current;
    }
    if (cursorEl.current && t !== "eraser")
      cursorEl.current.style.display = "none";
    c.requestRenderAll();
  }, [activeTool, busy, canvas]);
  const changeSelectionMode = useCallback(
    (mode: SelectionMode) => {
      selectionModeRef.current = mode;
      setSelectionMode(mode);
      configure();
    },
    [configure],
  );
  const setTemporaryEraser = useCallback(
    (enabled: boolean) => {
      temporaryEraser.current = enabled;
      configure();
    },
    [configure],
  );
  const syncSelection = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const obj = c.getActiveObject() || null;
    setSelected(obj);
    setObjects([...c.getObjects()].reverse());
    setSelectionBox(
      obj && !(obj instanceof IText && obj.isEditing)
        ? obj.getBoundingRect()
        : null,
    );
    if (obj) {
      setOpacity(Math.round(obj.opacity * 100));
      const paint =
        obj instanceof IText || (obj.fill && obj.fill !== "transparent")
          ? obj.fill
          : obj.stroke;
      if (typeof paint === "string" && /^#[0-9a-f]{6}$/i.test(paint)) {
        setColor(paint);
        colorRef.current = paint;
      }
    }
  }, [canvas]);
  useEffect(() => {
    toolRef.current = tool;
    if (tool !== "select") canvas.current?.discardActiveObject();
    configure();
    syncSelection();
  }, [tool, configure, syncSelection, canvas]);
  useEffect(() => {
    colorRef.current = color;
    widthRef.current = strokeWidth;
    filledRef.current = filled;
    configure();
  }, [color, strokeWidth, filled, configure]);

  useEffect(() => {
    eraserRef.current = eraserSize;
    eraserModeRef.current = eraserMode;
    smoothingRef.current = smoothing;
    assistRef.current = assist;
    configure();
  }, [eraserSize, eraserMode, smoothing, assist, configure]);
  const setToolColor = useCallback(
    (target: Tool, value: string) => {
      if (target === "marker") {
        highlighterColorRef.current = value;
        setHighlighterColor(value);
        try {
          localStorage.setItem(HIGHLIGHTER_COLOR_KEY, value);
        } catch {}
      } else {
        setColor(value);
        colorRef.current = value;
      }
      rememberColor(value);
    },
    [rememberColor],
  );

  const pickColor = useCallback(
    (value: string) => {
      const previous = beforeEyedropper.current;
      setToolColor(previous, value);
      setTool(previous);
    },
    [setTool, setToolColor],
  );

  const applyBrushSettings = useCallback(
    (preset: BrushSettings) => {
      if (busy.current) return false;
      canvas.current?.discardActiveObject();
      toolRef.current = preset.tool;
      setTool(preset.tool);
      setToolColor(preset.tool, preset.color);
      widthRef.current = preset.width;
      setStrokeWidth(preset.width);
      smoothingRef.current = preset.smoothing;
      setSmoothing(preset.smoothing);
      configure();
      return true;
    },
    [busy, canvas, configure, setTool, setToolColor],
  );

  const editable = useCallback(
    () =>
      canvas.current?.getActiveObjects().filter((object) => !object.locked) ??
      [],
    [canvas],
  );
  const changeColor = useCallback(
    (value: string) => {
      if (busy.current) return;
      setToolColor(toolRef.current, value);
      configure();
      if (toolRef.current === "marker") return;
      const c = canvas.current;
      editable()
        .flatMap(parts)
        .forEach((o) => {
          o.set(o.stroke && o.strokeWidth ? "stroke" : "fill", value);
        });
      c?.requestRenderAll();
      if (editable().length) commit();
    },
    [busy, canvas, commit, configure, editable, setToolColor],
  );
  const changeFont = useCallback(
    async (value: SheetFont) => {
      if (value === LUCIOLE && !(await loadLuciole()))
        return notify(t("Could not load the Luciole font."));
      if (busy.current) return;
      setFont(value);
      rememberFont(value);
      const texts = editable().filter((o) => typedTexts(o).length);
      if (!texts.length) return;
      texts.forEach((o) => setTextFont(o, value));
      const active = canvas.current?.getActiveObject();
      if (active instanceof ActiveSelection) active.triggerLayout();
      active?.setCoords();
      canvas.current?.requestRenderAll();
      commit();
    },
    [busy, canvas, commit, editable, notify],
  );
  const changeOpacity = useCallback(
    (value: number) => {
      if (busy.current) return;
      setOpacity(value);
      const c = canvas.current;
      editable().forEach((o) => o.set("opacity", value / 100));
      c?.requestRenderAll();
      if (editable().length) commit();
    },
    [busy, canvas, commit, editable],
  );
  const changeWidth = useCallback(
    (value: number) => {
      if (busy.current) return;
      setStrokeWidth(value);
      widthRef.current = value;
      const c = canvas.current;
      editable().forEach((o) => {
        if (o.stroke) o.set("strokeWidth", value);
      });
      c?.requestRenderAll();
      if (editable().length) commit();
    },
    [busy, canvas, commit, editable],
  );
  const remove = useCallback(() => {
    const c = canvas.current;
    if (!c || busy.current) return;
    const objects = editable();
    if (!objects.length) return;
    c.remove(...objects);
    c.discardActiveObject();
    commit();
  }, [busy, canvas, commit, editable]);
  const selectObject = useCallback(
    (obj: FabricObject) => {
      const c = canvas.current;
      if (!c) return;
      toolRef.current = "select";
      setTool("select");
      configure();
      c.setActiveObject(obj);
      c.requestRenderAll();
      syncSelection();
    },
    [canvas, configure, setTool, syncSelection],
  );
  const addShape = useCallback(
    (object: FabricObject) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      object.selectable = toolRef.current === "select";
      c.add(object);
      rememberColor(object.stroke as string);
      commit();
    },
    [busy, canvas, commit, rememberColor],
  );
  const toggleVisibility = useCallback(
    (obj: FabricObject) => {
      obj.set("visible", !obj.visible);
      canvas.current?.requestRenderAll();
      commit();
    },
    [canvas, commit],
  );
  const reorder = useCallback(
    (front: boolean) => {
      if (busy.current) return;
      const c = canvas.current,
        o = c?.getActiveObject();
      if (!c || !o || o.locked) return;
      if (front) c.bringObjectForward(o);
      else c.sendObjectBackwards(o);
      commit();
    },
    [busy, canvas, commit],
  );
  const changeFilled = useCallback(
    (value: boolean) => {
      if (busy.current) return;
      setFilled(value);
      filledRef.current = value;
      const c = canvas.current;
      editable().forEach((object) => {
        if (object instanceof Rect || object instanceof Ellipse)
          object.set({
            fill: value ? colorRef.current : "transparent",
            stroke: value ? undefined : colorRef.current,
            strokeWidth: value ? 0 : widthRef.current,
          });
      });
      c?.requestRenderAll();
      if (editable().length) commit();
    },
    [busy, canvas, commit, editable],
  );
  return {
    tool,
    setTool,
    toolName: TOOL_NAMES[tool],
    color: tool === "marker" ? highlighterColor : color,
    toolRef,
    selectionMode,
    selectionModeRef,
    changeSelectionMode,
    activeTool,
    setTemporaryEraser,
    colorRef,
    widthRef,
    eraserRef,
    filledRef,
    cursorEl,
    eraserSize,
    setEraserSize,
    eraserMode,
    setEraserMode,
    smoothing,
    setSmoothing,
    snapToText,
    setSnapToText,
    snapToTextRef,
    assist,
    setAssist,
    configure,
    syncSelection,
    changeColor,
    font,
    changeFont,
    pickColor,
    applyBrushSettings,
    changeOpacity,
    changeWidth,
    strokeWidth,
    filled,
    setFilled: changeFilled,
    opacity,
    selected,
    selectionBox,
    setSelectionBox,
    objects,
    remove,
    selectObject,
    edgeRef,
    guideStrokes,
    addShape,
    toggleVisibility,
    reorder,
    space,
  };
}
