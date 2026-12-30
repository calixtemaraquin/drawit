import type { PdfClipSource } from "./pdfClip";
import type { CodeBlock } from "./codeObject";
import type { FigureSettings } from "./solidObjects";
import { useEffect } from "react";
import { snapPoint } from "./alignment";
import { attachAlignment } from "./canvasAlignment";
import type { DrawingAlignment } from "./useDrawingAlignment";
import {
  BaseFabricObject,
  Canvas,
  Ellipse,
  FabricText,
  InteractiveFabricObject,
  IText,
  Rect,
  type FabricObject,
  type Point,
} from "fabric";
import { pdfHighlights } from "./pdfHighlights";
import type { usePdfText } from "./usePdfText";
import { attachAnnotationGestures } from "./annotationGestures";
import { tapPart } from "./annotations";
import type { DrawingAnnotations } from "./useDrawingAnnotations";
import { attachLasso } from "./selectionGesture";
import { pixelHex } from "./toolPreferences";
import { InkBrush } from "./brushes";
import { attachCanvasPointers, isPdfTextTarget } from "./canvasPointers";
import { loadStoredLibrary, loadTrash, scheduleAssetCleanup } from "./storage";
import { loadPage } from "./documents";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingView } from "./useDrawingView";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingPersistence } from "./useDrawingPersistence";
import type { DrawingHistory } from "./useDrawingHistory";
import { t } from "./i18n";
import { sheetFont } from "./sheetFont";

declare module "fabric" {
  interface FabricObject {
    id?: string;
    label?: string;
    // The words of an exercise, which is a picture on its sheet.
    statement?: string;
    pdfClip?: PdfClipSource;
    tableRows?: number;
    tableColumns?: number;
    latex?: string;
    equationSize?: number;
    solid?: FigureSettings;
    code?: CodeBlock;
  }
  interface SerializedObjectProps {
    id?: string;
    label?: string;
    statement?: string;
    pdfClip?: PdfClipSource;
    tableRows?: number;
    tableColumns?: number;
    latex?: string;
    equationSize?: number;
    solid?: FigureSettings;
    code?: CodeBlock;
  }
}
BaseFabricObject.customProperties = [
  "id",
  "label",
  "statement",
  "pdfClip",
  "tableRows",
  "tableColumns",
  "latex",
  "equationSize",
  "solid",
  "code",
  "annotationKind",
  "noteText",
  "userGroup",
  "locked",
  "timing",
];
Object.assign(BaseFabricObject.ownDefaults, {
  originX: "left",
  originY: "top",
});
Object.assign(InteractiveFabricObject.ownDefaults, {
  cornerColor: "#ffffff",
  cornerStrokeColor: "#526fde",
  borderColor: "#526fde",
  cornerSize: 9,
  transparentCorners: false,
  borderScaleFactor: 1.5,
  padding: 4,
});
// As in Canva, text is never stretched: only its corners resize it, it is
// drawn live instead of from a scaled cache, and the scale becomes font size.
Object.assign(FabricText.ownDefaults, { objectCaching: false });
FabricText.createControls = () => {
  const { tl, tr, bl, br, mtr } =
    InteractiveFabricObject.createControls().controls;
  return { controls: { tl, tr, bl, br, mtr } };
};

function settleTextScale(object: FabricObject | undefined) {
  if (
    !(object instanceof FabricText) ||
    object.group ||
    (object.scaleX === 1 && object.scaleY === 1)
  )
    return false;
  object.set({
    fontSize: object.fontSize * object.scaleY,
    scaleX: 1,
    scaleY: 1,
  });
  object.setCoords();
  return true;
}

export function useDrawingCanvas({
  initial,
  canvasEl,
  stageEl,
  canvas,
  busy,
  gestureActive,
  pagesRef,
  setPages,
  activeRef,
  setActivePage,
  nameRef,
  setName,
  projectIdRef,
  bookVersionRef,
  setProjectId,
  setLibrary,
  setFolders,
  setTrash,
  deletedRef,
  setDeletedPages,
  nextPageNumber,
  setLoading,
  setLibraryReadFailed,
  notify,
  commit,
  configure,
  arrive,
  syncView,
  centerOn,
  syncSelection,
  setSelectionBox,
  activeTool,
  setTemporaryEraser,
  toolRef,
  colorRef,
  filledRef,
  widthRef,
  cursorEl,
  eraserRef,
  setTool,
  pickColor,
  rememberColor,
  snapToTextRef,
  edgeRef,
  pdfTextRef,
  annotationRef,
  selectionModeRef,
  alignment: { liveOptions, x, y, getGuides },
}: DrawingSession &
  DrawingView &
  DrawingTools &
  DrawingPersistence &
  DrawingHistory & {
    annotationRef: React.RefObject<DrawingAnnotations>;
    alignment: DrawingAlignment;
    rememberColor: (color: string) => void;
  } & Pick<ReturnType<typeof usePdfText>, "pdfTextRef">) {
  useEffect(() => {
    if (!canvasEl.current || !stageEl.current) return;
    const stage = stageEl.current;
    const c = new Canvas(canvasEl.current, {
      width: stage.clientWidth,
      height: stage.clientHeight,
      preserveObjectStacking: true,
      selectionColor: "#526fde18",
      selectionBorderColor: "#526fde",
      enableRetinaScaling: true,
      stopContextMenu: true,
      enablePointerEvents: true,
    });
    canvas.current = c;
    c.upperCanvasEl.tabIndex = 0;
    c.upperCanvasEl.setAttribute("aria-label", t("Drawing canvas"));
    const brush = new InkBrush(c);
    brush.snapText = (points, width, color) => {
      const active = pdfTextRef.current;
      if (snapToTextRef.current && active?.sheet === activeRef.current)
        return pdfHighlights(active.text, points, width, color);
    };
    brush.edge = (start) => edgeRef.current?.(start);
    brush.onComplete = () => {
      if (!brush.erasing) rememberColor(brush.color);
      commit();
    };
    brush.onRecognized = (label) => notify(label);
    c.freeDrawingBrush = brush;
    let disposed = false;
    const initialize = async () => {
      try {
        const stored = await loadStoredLibrary(initial);
        if (disposed) return;
        const project = stored.project;
        bookVersionRef.current = stored.version;
        projectIdRef.current = stored.activeId;
        setProjectId(stored.activeId);
        setLibrary(stored.entries);
        setFolders(stored.folders);
        pagesRef.current = project.pages;
        setPages(project.pages);
        activeRef.current = project.activePage;
        setActivePage(project.activePage);
        nameRef.current = project.name;
        setName(project.name);
        deletedRef.current = project.deletedPages;
        setDeletedPages(project.deletedPages);
        nextPageNumber.current = project.nextPageNumber;
        const page =
          project.pages.find((p) => p.id === project.activePage) ||
          project.pages[0];
        await loadPage(c, page);
        if (disposed) return;
        c.clipPath = undefined;
        busy.current = false;
        arrive();
        configure();
        commit();
        setLoading(false);
        if (stored.repaired)
          notify(t("Library recovered. Your books are in Recovered books."));
        scheduleAssetCleanup();
        void loadTrash().then(setTrash, () => {});
      } catch {
        if (!disposed) setLibraryReadFailed(true);
      }
    };
    void initialize();
    const resize = new ResizeObserver(() => {
      c.setDimensions({ width: stage.clientWidth, height: stage.clientHeight });
      syncView();
    });
    resize.observe(stage);
    c.on("selection:created", syncSelection);
    c.on("selection:updated", syncSelection);
    c.on("selection:cleared", syncSelection);
    c.on("object:modified", ({ target }) => {
      settleTextScale(target);
      commit();
    });
    c.on("text:editing:entered", () => setSelectionBox(null));
    c.on("text:editing:exited", () => commit());

    const alignmentEvents = attachAlignment(c, {
      liveOptions,
      x,
      y,
      getGuides,
    });
    const gridPoint = (point: { x: number; y: number }) =>
      snapPoint(point, liveOptions.current);
    let pan: { x: number; y: number } | null = null;
    let shape: Rect | Ellipse | null = null;
    let origin = { x: 0, y: 0 };
    let textOrigin: Point | undefined;
    let eyedropperStart: Point | undefined;
    const annotationGestures = attachAnnotationGestures(
      c,
      annotationRef,
      activeTool,
      () => colorRef.current,
      () => busy.current,
      () => commit(),
      gridPoint,
    );
    let pressed: Point | undefined;
    c.on({
      "mouse:down": ({ e }) => {
        pressed = c.getViewportPoint(e);
        setSelectionBox(null);
      },
      // Runs last: whatever the press did, the bar comes back.
      "mouse:up": ({ e, target }) => {
        if (busy.current || activeTool() !== "select") return;
        const still =
          pressed && c.getViewportPoint(e).distanceFrom(pressed) < 5;
        if (target?.locked && still) c.setActiveObject(target);
        // A tap that ticks a box or shows an answer leaves it in plain sight.
        else if (still && tapPart(target)) return setSelectionBox(null);
        if (c.getActiveObject()) syncSelection();
      },
    });
    const lasso = attachLasso(
      c,
      () =>
        !busy.current &&
        activeTool() === "select" &&
        selectionModeRef.current === "lasso",
    );
    const pointers = attachCanvasPointers(c, {
      busy: () => busy.current,
      viewChanged: syncView,
      setTemporaryEraser,
      cancelDrawing: () => {
        brush.cancel();
        annotationGestures.cancel();
        lasso.cancel();
        alignmentEvents.clear();
        pan = null;
        textOrigin = undefined;
        eyedropperStart = undefined;
        if (shape) {
          c.remove(shape);
          shape = null;
        }
      },
    });
    gestureActive.current = pointers.active;
    function insertText(p: Point) {
      const text = new IText(t("Your text"), {
        left: p.x,
        top: p.y,
        fontSize: 36,
        fontFamily: sheetFont(),
        fill: colorRef.current,
      });
      c.add(text);
      rememberColor(colorRef.current);
      toolRef.current = "select";
      setTool("select");
      configure();
      c.setActiveObject(text);
      text.enterEditing();
      text.selectAll();
      commit();
    }
    c.on("mouse:down", ({ e }) => {
      if (busy.current) return;
      const t = activeTool();
      const event = "touches" in e ? e.touches[0] || e.changedTouches[0] : e;
      if (t === "hand" || ("button" in e && e.button === 1)) {
        e.preventDefault();
        pan = { x: event.clientX, y: event.clientY };
        c.setCursor("grabbing");
        return;
      }
      const p = c.getScenePoint(e);
      if (t === "eyedropper" && (!("button" in e) || e.button === 0)) {
        eyedropperStart = c.getViewportPoint(e);
        return;
      }

      if (t === "text") {
        if ("pointerType" in e && e.pointerType === "touch") textOrigin = p;
        else insertText(p);
      }
      if (t === "rectangle" || t === "ellipse") {
        origin = gridPoint(p);
        const props = {
          left: origin.x,
          top: origin.y,
          fill: filledRef.current ? colorRef.current : "transparent",
          stroke: filledRef.current ? undefined : colorRef.current,
          strokeWidth: filledRef.current ? 0 : widthRef.current,
          selectable: false,
          evented: false,
        };
        shape =
          t === "rectangle"
            ? new Rect({ ...props, width: 1, height: 1, rx: 3, ry: 3 })
            : new Ellipse({ ...props, rx: 1, ry: 1 });
        c.add(shape);
      }
    });
    c.on("mouse:move", ({ e }) => {
      const cursor = cursorEl.current;
      if (cursor && activeTool() === "eraser") {
        const p = c.getViewportPoint(e),
          diameter = eraserRef.current * c.getZoom();
        cursor.style.display = "block";
        cursor.style.width = `${diameter}px`;
        cursor.style.height = `${diameter}px`;
        cursor.style.transform = `translate(${p.x - diameter / 2}px, ${p.y - diameter / 2}px)`;
      }
      if (pan) {
        const event = "touches" in e ? e.touches[0] || e.changedTouches[0] : e;
        const v = [...c.viewportTransform] as typeof c.viewportTransform;
        v[4] += event.clientX - pan.x;
        v[5] += event.clientY - pan.y;
        pan = { x: event.clientX, y: event.clientY };
        c.setViewportTransform(v);
        syncView();
      }
      if (shape) {
        const p = gridPoint(c.getScenePoint(e));
        const w = Math.abs(p.x - origin.x),
          h = Math.abs(p.y - origin.y);
        shape.set({
          left: Math.min(p.x, origin.x),
          top: Math.min(p.y, origin.y),
        });
        if (shape instanceof Ellipse) shape.set({ rx: w / 2, ry: h / 2 });
        else shape.set({ width: w, height: h });
        c.requestRenderAll();
      }
    });
    c.on("mouse:up", ({ e }) => {
      const eyedropper = eyedropperStart;
      eyedropperStart = undefined;
      if (eyedropper && activeTool() === "eyedropper" && !busy.current) {
        const point = c.getViewportPoint(e);
        if (point.distanceFrom(eyedropper) > 6) return;
        const canvas = c.lowerCanvasEl;
        const x = Math.floor((point.x * canvas.width) / c.width);
        const y = Math.floor((point.y * canvas.height) / c.height);
        if (x >= 0 && y >= 0 && x < canvas.width && y < canvas.height) {
          try {
            const [r, g, b, a] = c.getContext().getImageData(x, y, 1, 1).data;
            pickColor(pixelHex(r, g, b, a));
          } catch {
            notify(t("Could not pick a color from this sheet."));
          }
        }
        return;
      }
      if (textOrigin) {
        const point = textOrigin;
        textOrigin = undefined;
        insertText(point);
      }
      if (pan) {
        pan = null;
        configure();
        // Without a drag, the hand brings the point it pressed to the middle.
        if (
          activeTool() === "hand" &&
          pressed &&
          c.getViewportPoint(e).distanceFrom(pressed) < 5
        ) {
          const { x, y } = c.getScenePoint(e);
          centerOn(x, y);
        }
      }
      if (shape) {
        // Without a drag, a shape gets a common size.
        if (shape.width < 3 && shape.height < 3)
          shape.set(
            shape instanceof Ellipse
              ? { rx: 80, ry: 50 }
              : { width: 160, height: 100 },
          );
        if (shape.width < 3 || shape.height < 3) c.remove(shape);
        else {
          rememberColor(colorRef.current);
          shape.evented = true;
          shape.setCoords();
          c.setActiveObject(shape);
        }
        shape = null;
        toolRef.current = "select";
        setTool("select");
        configure();
        commit();
      }
    });
    const zoomWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      c.zoomToPoint(
        c.getViewportPoint(e),
        Math.min(4, Math.max(0.1, c.getZoom() * 0.998 ** e.deltaY)),
      );
      syncView();
    };
    c.on("mouse:wheel", ({ e }) => zoomWheel(e));
    const textWheel = (e: WheelEvent) => {
      if (isPdfTextTarget(e.target, stage)) zoomWheel(e);
    };
    stage.addEventListener("wheel", textWheel, { passive: false });
    const hideCursor = () => {
      if (cursorEl.current) cursorEl.current.style.display = "none";
    };
    stage.addEventListener("pointerleave", hideCursor);
    return () => {
      disposed = true;
      pointers.dispose();
      gestureActive.current = () => false;
      annotationGestures.release();
      alignmentEvents.dispose();
      lasso.release();
      brush.cancel();
      stage.removeEventListener("pointerleave", hideCursor);
      stage.removeEventListener("wheel", textWheel);
      resize.disconnect();
      void c.dispose();
      canvas.current = null;
    };
  }, [
    initial,
    arrive,
    configure,
    commit,
    syncSelection,
    setSelectionBox,
    syncView,
    centerOn,
    notify,
    activeTool,
    setTemporaryEraser,
    pickColor,
    rememberColor,
    canvasEl,
    stageEl,
    canvas,
    liveOptions,
    x,
    y,
    getGuides,
    annotationRef,
    gestureActive,
    pdfTextRef,
    snapToTextRef,
    edgeRef,
    activeRef,
    pagesRef,
    setPages,
    setActivePage,
    nameRef,
    setName,
    deletedRef,
    setDeletedPages,
    nextPageNumber,
    busy,
    setLoading,
    setLibraryReadFailed,
    projectIdRef,
    bookVersionRef,
    setProjectId,
    setLibrary,
    setFolders,
    setTrash,
    colorRef,
    selectionModeRef,
    toolRef,
    setTool,
    filledRef,
    widthRef,
    cursorEl,
    eraserRef,
  ]);
}
