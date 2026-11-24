import { useCallback, useEffect, useRef, useState } from "react";
import {
  BaseFabricObject,
  Canvas,
  Ellipse,
  FabricImage,
  FabricObject,
  InteractiveFabricObject,
  IText,
  Group,
  Line,
  Point,
  Rect,
  Text,
} from "fabric";
import { InkBrush } from "./brushes";
import { ObjectHistory } from "./history";
import { applyObjectChanges, type SerializedObject } from "./canvasHistory";
import {
  createStoredProject,
  createStoredFolder,
  deleteEmptyStoredFolder,
  deleteStoredProject,
  loadStoredLibrary,
  renameStoredBook,
  renameStoredFolder,
  selectStoredProject,
  storeProject,
  type FolderEntry,
  type LibraryEntry,
  type LibraryIndex,
  type LibrarySnapshot,
} from "./storage";
import {
  createPdf,
  readPdf,
  renderPage,
  loadPage,
  restorePage,
} from "./documents";
import {
  blankPage,
  normalizeProject,
  readProject,
  type DeletedPage,
  type DrawingPage,
  type Project,
  type SheetSize,
} from "./project";

declare module "fabric" {
  interface FabricObject {
    id?: string;
    label?: string;
    tableRows?: number;
    tableColumns?: number;
  }
  interface SerializedObjectProps {
    id?: string;
    label?: string;
    tableRows?: number;
    tableColumns?: number;
  }
}
BaseFabricObject.customProperties = [
  "id",
  "label",
  "tableRows",
  "tableColumns",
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

export type Tool =
  | "select"
  | "hand"
  | "pencil"
  | "rectangle"
  | "ellipse"
  | "text"
  | "eraser"
  | "marker";
type SheetDeletion = { sheetId: string; replacement?: DrawingPage };
type Toast = { message: string; deletedSheetId?: string };
export const DEFAULT_HIGHLIGHTER_COLOR = "#ffe14d";
const HIGHLIGHTER_COLOR_KEY = "drawit.highlighter-color";
const TOOL_NAMES: Record<Tool, string> = {
  select: "Select",
  hand: "Pan",
  pencil: "Pencil",
  rectangle: "Rectangle",
  ellipse: "Ellipse",
  text: "Text",
  eraser: "Eraser",
  marker: "Highlighter",
};
function readHighlighterColor() {
  try {
    const saved = localStorage.getItem(HIGHLIGHTER_COLOR_KEY);
    if (saved && /^#[0-9a-f]{6}$/i.test(saved)) return saved.toLowerCase();
  } catch {}
  return DEFAULT_HIGHLIGHTER_COLOR;
}

export type TableInfo = { rows: number; columns: number; cells: string[] };
function tableInfo(obj: FabricObject | null): TableInfo | null {
  if (!(obj instanceof Group)) return null;
  const match = obj.label?.match(/^(?:Table|Tableau) (\d+) × (\d+)$/);
  const rows = obj.tableRows || Number(match?.[1]);
  const columns = obj.tableColumns || Number(match?.[2]);
  if (!rows || !columns || rows > 12 || columns > 8) return null;
  const texts = obj
    .getObjects()
    .filter((child) => child instanceof Text) as Text[];
  return {
    rows,
    columns,
    cells: Array.from(
      { length: rows * columns },
      (_, i) => texts[i]?.text || "",
    ),
  };
}
function tableCell(
  value: string,
  row: number,
  column: number,
  cellWidth: number,
  color: string,
  offsetX = 0,
  offsetY = 0,
) {
  const cell = new Text(value, {
    left: offsetX + column * cellWidth + 10,
    top: offsetY + row * 52 + 16,
    fontSize: 16,
    fontFamily: "Avenir Next, Segoe UI, sans-serif",
    fill: color,
    selectable: false,
    evented: false,
  });
  cell.scaleX = Math.min(1, (cellWidth - 20) / Math.max(1, cell.width));
  return cell;
}
function motionDelay(milliseconds: number) {
  return new Promise((resolve) =>
    setTimeout(
      resolve,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : milliseconds,
    ),
  );
}
function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useDrawing() {
  const [initial] = useState(readProject);
  const canvasEl = useRef<HTMLCanvasElement>(null);
  const stageEl = useRef<HTMLDivElement>(null);
  const canvas = useRef<Canvas | null>(null);
  const [name, setName] = useState(initial.name);
  const nameRef = useRef(name);
  const [projectId, setProjectId] = useState<string>(() => crypto.randomUUID());
  const projectIdRef = useRef(projectId);
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [folders, setFolders] = useState<FolderEntry[]>([]);
  const [pages, setPages] = useState(initial.pages);
  const pagesRef = useRef(pages);
  const [activePage, setActivePage] = useState(initial.activePage);
  const activeRef = useRef(activePage);
  const [deletedPages, setDeletedPages] = useState(initial.deletedPages);
  const deletedRef = useRef(deletedPages);
  const nextPageNumber = useRef(initial.nextPageNumber);
  const [sheetSize, setSheetSize] = useState<SheetSize>("landscape");
  const recentDeletion = useRef(false);
  const restoredDeletion = useRef<SheetDeletion | null>(null);
  const pageViews = useRef<
    Record<string, [number, number, number, number, number, number]>
  >({});
  const [pageMotion, setPageMotion] = useState<"deleting" | "arriving" | null>(
    null,
  );
  const [tool, setTool] = useState<Tool>("pencil");
  const toolRef = useRef<Tool>(tool);
  const [color, setColor] = useState("#26324b");
  const colorRef = useRef(color);
  const [highlighterColor, setHighlighterColor] =
    useState(readHighlighterColor);
  const highlighterColorRef = useRef(highlighterColor);
  const [strokeWidth, setStrokeWidth] = useState(3);
  const widthRef = useRef(strokeWidth);
  const [eraserSize, setEraserSize] = useState(28);
  const eraserRef = useRef(eraserSize);
  const [smoothing, setSmoothing] = useState(0.3);
  const smoothingRef = useRef(smoothing);
  const [assist, setAssist] = useState(false);
  const assistRef = useRef(assist);
  const cursorEl = useRef<HTMLDivElement>(null);
  const [operation, setOperation] = useState("");
  const [filled, setFilled] = useState(false);
  const filledRef = useRef(filled);
  const [opacity, setOpacity] = useState(100);
  const [selected, setSelected] = useState<FabricObject | null>(null);
  const [objects, setObjects] = useState<FabricObject[]>([]);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const [historyState, setHistoryState] = useState({
    undo: false,
    redo: false,
  });
  const [saveState, setSaveState] = useState("Opening book…");
  const [toast, setToast] = useState<Toast | null>(null);
  const [loading, setLoading] = useState(true);
  const histories = useRef<Record<string, ObjectHistory<SerializedObject>>>({});
  const restoring = useRef(false);
  const busy = useRef(true);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const space = useRef(false);
  const saveRevision = useRef(0);

  const notify = useCallback(
    (message: string, deletedSheetId?: string) =>
      setToast({ message, deletedSheetId }),
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const projectData = useCallback(
    (): Project => ({
      version: 1,
      mode: "paper",
      name: nameRef.current,
      activePage: activeRef.current,
      pages: pagesRef.current,
      deletedPages: deletedRef.current,
      nextPageNumber: nextPageNumber.current,
    }),
    [],
  );
  const saveNow = useCallback(async () => {
    const revision = saveRevision.current;
    try {
      const index = await storeProject(projectData(), projectIdRef.current);
      if (revision === saveRevision.current) {
        setLibrary(index.entries);
        setFolders(index.folders);
        setSaveState("Saved on this device");
      }
      return true;
    } catch {
      if (revision === saveRevision.current)
        setSaveState("Storage unavailable. Download a copy.");
      return false;
    }
  }, [projectData]);
  const persist = useCallback(() => {
    clearTimeout(saveTimer.current);
    saveRevision.current++;
    setSaveState("Saving…");
    setLibrary((entries) =>
      entries.map((entry) =>
        entry.id === projectIdRef.current
          ? {
              ...entry,
              name: nameRef.current || "Untitled book",
              pageCount: pagesRef.current.length,
              updatedAt: Date.now(),
            }
          : entry,
      ),
    );
    saveTimer.current = setTimeout(() => {
      void saveNow();
    }, 600);
  }, [saveNow]);
  useEffect(() => {
    const flush = () => {
      if (busy.current) return;
      clearTimeout(saveTimer.current);
      void saveNow();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [saveNow]);
  const syncView = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    setView({
      zoom: c.getZoom(),
      x: c.viewportTransform[4],
      y: c.viewportTransform[5],
    });
  }, []);
  const fit = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const page = pagesRef.current.find((p) => p.id === activeRef.current);
    if (!c.getObjects().length && !page?.document)
      c.setViewportTransform([1, 0, 0, 1, 0, 0]);
    else {
      const bounds = c.getObjects().map((o) => o.getBoundingRect());
      const left = Math.min(0, ...bounds.map((b) => b.left));
      const top = Math.min(0, ...bounds.map((b) => b.top));
      const width =
        Math.max(
          page?.width || c.width,
          ...bounds.map((b) => b.left + b.width),
        ) - left;
      const height =
        Math.max(
          page?.height || c.height,
          ...bounds.map((b) => b.top + b.height),
        ) - top;
      const z = Math.max(
        0.1,
        Math.min((c.width - 64) / width, (c.height - 64) / height, 1),
      );
      c.setViewportTransform([
        z,
        0,
        0,
        z,
        -left * z + (c.width - width * z) / 2,
        -top * z + (c.height - height * z) / 2,
      ]);
    }
    syncView();
  }, [syncView]);
  const configure = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const t = space.current ? "hand" : toolRef.current;
    c.isDrawingMode =
      !busy.current && ["pencil", "marker", "eraser"].includes(t);
    c.selection = t === "select";
    c.skipTargetFind =
      t === "hand" ||
      t === "pencil" ||
      t === "eraser" ||
      t === "marker" ||
      t === "rectangle" ||
      t === "ellipse" ||
      t === "text";
    c.defaultCursor =
      t === "hand"
        ? "grab"
        : t === "select"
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
      o.selectable = t === "select";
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
      brush.marker = t === "marker";
      brush.smoothing = smoothingRef.current;
      brush.assist = assistRef.current;
    }
    if (cursorEl.current && t !== "eraser")
      cursorEl.current.style.display = "none";
    c.requestRenderAll();
  }, []);
  const syncSelection = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const obj = c.getActiveObject() || null;
    setSelected(obj);
    setObjects([...c.getObjects()].reverse());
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
  }, []);
  const syncHistory = useCallback(() => {
    const h = histories.current[activeRef.current];
    setHistoryState({
      undo: recentDeletion.current || !!h?.canUndo,
      redo:
        restoredDeletion.current?.sheetId === activeRef.current || !!h?.canRedo,
    });
  }, []);
  const snapshot = useCallback(() => {
    const c = canvas.current;
    if (!c) return null;
    const data = c.toObject();
    delete data.clipPath;
    delete data.backgroundImage;
    return data;
  }, []);
  const commit = useCallback(
    (addHistory = true, replay?: -1 | 1) => {
      const c = canvas.current;
      if (!c || restoring.current) return;
      const ids = new Set<string>();
      for (const object of c.getObjects()) {
        if (!object.id || ids.has(object.id)) object.id = crypto.randomUUID();
        ids.add(object.id);
      }
      const json = snapshot();
      if (!json) return;
      const objects = json.objects as SerializedObject[];
      const h = histories.current[activeRef.current];
      if (!h) histories.current[activeRef.current] = new ObjectHistory(objects);
      else if (replay) h.advance(replay, objects);
      else if (addHistory && h.record(objects)) {
        recentDeletion.current = false;
        restoredDeletion.current = null;
      }
      pageViews.current[activeRef.current] = [...c.viewportTransform];
      pagesRef.current = pagesRef.current.map((p) =>
        p.id === activeRef.current ? { ...p, json } : p,
      );
      setPages(pagesRef.current);
      syncSelection();
      syncHistory();
      persist();
    },
    [snapshot, syncSelection, syncHistory, persist],
  );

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
    c.upperCanvasEl.setAttribute(
      "aria-label",
      "Drawing canvas. Press Tab to toggle tools.",
    );
    const brush = new InkBrush(c);
    brush.onComplete = () => commit();
    brush.onRecognized = (label) => notify(`${label} · Ctrl+Z to undo`);
    c.freeDrawingBrush = brush;
    let disposed = false;
    const initialize = async () => {
      try {
        const stored = await loadStoredLibrary(initial).catch(() => null);
        if (disposed) return;
        const project = stored?.project || initial;
        if (stored) {
          projectIdRef.current = stored.activeId;
          setProjectId(stored.activeId);
          setLibrary(stored.entries);
          setFolders(stored.folders);
        }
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
        fit();
        configure();
        commit();
        setLoading(false);
      } catch {
        if (!disposed) {
          notify(
            "This book could not be opened. Try importing a different file.",
          );
          busy.current = false;
          setLoading(false);
        }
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
    c.on("object:modified", () => commit());
    c.on("text:editing:exited", () => commit());

    let pan: { x: number; y: number } | null = null;
    let shape: Rect | Ellipse | null = null;
    let origin = new Point();
    c.on("mouse:down", ({ e, target }) => {
      if (busy.current) return;
      const t = space.current ? "hand" : toolRef.current;
      const event = "touches" in e ? e.touches[0] || e.changedTouches[0] : e;
      if (t === "hand" || ("button" in e && e.button === 1)) {
        e.preventDefault();
        pan = { x: event.clientX, y: event.clientY };
        c.setCursor("grabbing");
        return;
      }
      const p = c.getScenePoint(e);

      if (t === "text") {
        const text = new IText("Your text", {
          left: p.x,
          top: p.y,
          fontSize: 36,
          fontFamily: "sans-serif",
          fill: colorRef.current,
        });
        c.add(text);
        toolRef.current = "select";
        setTool("select");
        configure();
        c.setActiveObject(text);
        text.enterEditing();
        text.selectAll();
        commit();
      }
      if (t === "rectangle" || t === "ellipse") {
        origin = p;
        const props = {
          left: p.x,
          top: p.y,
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
      if (cursor && toolRef.current === "eraser" && !space.current) {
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
        const p = c.getScenePoint(e);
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
    c.on("mouse:up", () => {
      if (pan) {
        pan = null;
        configure();
      }
      if (shape) {
        if (shape.width < 3 || shape.height < 3) c.remove(shape);
        else {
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
    c.on("mouse:wheel", ({ e }) => {
      e.preventDefault();
      e.stopPropagation();
      c.zoomToPoint(
        c.getViewportPoint(e),
        Math.min(4, Math.max(0.1, c.getZoom() * 0.998 ** e.deltaY)),
      );
      syncView();
    });
    const hideCursor = () => {
      if (cursorEl.current) cursorEl.current.style.display = "none";
    };
    stage.addEventListener("pointerleave", hideCursor);
    return () => {
      disposed = true;
      brush.cancel();
      stage.removeEventListener("pointerleave", hideCursor);
      resize.disconnect();
      clearTimeout(saveTimer.current);
      void c.dispose();
      canvas.current = null;
    };
  }, [initial, fit, configure, commit, syncSelection, syncView, notify]);

  useEffect(() => {
    toolRef.current = tool;
    if (tool !== "select") canvas.current?.discardActiveObject();
    configure();
    syncSelection();
  }, [tool, configure, syncSelection]);
  useEffect(() => {
    colorRef.current = color;
    widthRef.current = strokeWidth;
    filledRef.current = filled;
    configure();
  }, [color, strokeWidth, filled, configure]);

  useEffect(() => {
    eraserRef.current = eraserSize;
    smoothingRef.current = smoothing;
    assistRef.current = assist;
    configure();
  }, [eraserSize, smoothing, assist, configure]);
  const rename = useCallback(
    (value: string) => {
      setName(value);
      nameRef.current = value;
      persist();
    },
    [persist],
  );
  const renamePage = useCallback(
    (id: string, value: string) => {
      if (busy.current) return;
      pagesRef.current = pagesRef.current.map((page) =>
        page.id === id ? { ...page, name: value.slice(0, 60) } : page,
      );
      setPages(pagesRef.current);
      persist();
    },
    [persist],
  );
  const activateProject = useCallback(
    async (stored: LibrarySnapshot) => {
      const c = canvas.current;
      if (!c) throw new Error("Canvas unavailable");
      const project = stored.project;
      const page =
        project.pages.find((item) => item.id === project.activePage) ||
        project.pages[0];
      await loadPage(c, page);
      histories.current = {};
      restoredDeletion.current = null;
      pageViews.current = {};
      recentDeletion.current = false;
      projectIdRef.current = stored.activeId;
      setProjectId(stored.activeId);
      setLibrary(stored.entries);
      setFolders(stored.folders);
      nameRef.current = project.name;
      setName(project.name);
      pagesRef.current = project.pages;
      setPages(project.pages);
      deletedRef.current = project.deletedPages;
      setDeletedPages(project.deletedPages);
      nextPageNumber.current = project.nextPageNumber;
      activeRef.current = page.id;
      setActivePage(page.id);
      fit();
    },
    [fit],
  );
  const openProject = useCallback(
    async (id: string): Promise<boolean> => {
      if (busy.current) return false;
      if (id === projectIdRef.current) return true;
      busy.current = true;
      setLoading(true);
      configure();
      commit(false);
      clearTimeout(saveTimer.current);
      try {
        if (!(await saveNow())) throw new Error("Could not save");
        const stored = await selectStoredProject(id);
        restoring.current = true;
        await activateProject(stored);
        restoring.current = false;
        busy.current = false;
        configure();
        commit();
        notify("Book opened.");
        return true;
      } catch {
        notify("Could not open the book. Check browser storage.");
        return false;
      } finally {
        restoring.current = false;
        busy.current = false;
        setLoading(false);
        configure();
      }
    },
    [activateProject, commit, configure, notify, saveNow],
  );
  const createProject = useCallback(
    async (requestedName: string, folderId: string): Promise<boolean> => {
      const c = canvas.current;
      if (!c || busy.current) return false;
      busy.current = true;
      setLoading(true);
      configure();
      commit(false);
      clearTimeout(saveTimer.current);
      try {
        if (!(await saveNow())) throw new Error("Could not save");
        const page = blankPage(1, sheetSize);
        const project: Project = {
          version: 1,
          mode: "paper",
          name: requestedName.trim().slice(0, 60) || "New book",
          activePage: page.id,
          pages: [page],
          deletedPages: [],
          nextPageNumber: 2,
        };
        const stored = await createStoredProject(project, folderId);
        restoring.current = true;
        await activateProject(stored);
        restoring.current = false;
        busy.current = false;
        configure();
        commit();
        notify("Book created.");
        return true;
      } catch {
        notify("Could not create the book. Check browser storage.");
        return false;
      } finally {
        restoring.current = false;
        busy.current = false;
        setLoading(false);
        configure();
      }
    },
    [activateProject, commit, configure, notify, saveNow, sheetSize],
  );
  const removeProject = useCallback(
    async (id: string): Promise<boolean> => {
      if (busy.current) return false;
      if (id === projectIdRef.current) {
        const other = library.find((entry) => entry.id !== id);
        const folderId = library.find((entry) => entry.id === id)?.folderId;
        const moved = other
          ? await openProject(other.id)
          : folderId
            ? await createProject("New book", folderId)
            : false;
        if (!moved) return false;
      }
      try {
        const index = await deleteStoredProject(id);
        setLibrary(index.entries);
        setFolders(index.folders);
        notify("Book deleted from this device.");
        return true;
      } catch {
        notify("Could not delete the book.");
        return false;
      }
    },
    [createProject, library, notify, openProject],
  );
  const createFolder = useCallback(
    async (name: string): Promise<string | null> => {
      try {
        const index = await createStoredFolder(name);
        setFolders(index.folders);
        notify("Project created.");
        return index.folders[0].id;
      } catch {
        notify("Could not create the project.");
        return null;
      }
    },
    [notify],
  );
  const renameFolder = useCallback(
    async (id: string, name: string): Promise<boolean> => {
      try {
        const index = await renameStoredFolder(id, name);
        setFolders(index.folders);
        return true;
      } catch {
        notify("Could not rename the project.");
        return false;
      }
    },
    [notify],
  );
  const deleteFolder = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        const index = await deleteEmptyStoredFolder(id);
        setFolders(index.folders);
        notify("Empty project deleted.");
        return true;
      } catch {
        notify("Remove the books before deleting the project.");
        return false;
      }
    },
    [notify],
  );
  const renameBook = useCallback(
    async (id: string, value: string): Promise<boolean> => {
      if (id === projectIdRef.current) {
        rename(value);
        clearTimeout(saveTimer.current);
        const saved = await saveNow();
        if (!saved) notify("Could not save the book name.");
        return saved;
      }
      try {
        const index: LibraryIndex = await renameStoredBook(id, value);
        setLibrary(index.entries);
        return true;
      } catch {
        notify("Could not rename the book.");
        return false;
      }
    },
    [notify, rename, saveNow],
  );
  const flushProject = useCallback(async (): Promise<boolean> => {
    if (busy.current) return false;
    commit(false);
    clearTimeout(saveTimer.current);
    const saved = await saveNow();
    if (!saved) notify("Could not save. Export this book to keep a copy.");
    return saved;
  }, [commit, notify, saveNow]);
  const zoom = useCallback(
    (factor: number) => {
      const c = canvas.current;
      if (!c) return;
      c.zoomToPoint(
        new Point(c.width / 2, c.height / 2),
        Math.max(0.1, Math.min(4, c.getZoom() * factor)),
      );
      syncView();
    },
    [syncView],
  );
  const changeColor = useCallback(
    (value: string) => {
      if (busy.current) return;
      if (toolRef.current === "marker") {
        highlighterColorRef.current = value;
        setHighlighterColor(value);
        configure();
        try {
          localStorage.setItem(HIGHLIGHTER_COLOR_KEY, value);
        } catch {}
        return;
      }
      setColor(value);
      colorRef.current = value;
      const c = canvas.current;
      c?.getActiveObjects().forEach((o) => {
        if (o instanceof IText || (o.fill && o.fill !== "transparent"))
          o.set("fill", value);
        else o.set("stroke", value);
      });
      c?.requestRenderAll();
      if (c?.getActiveObject()) commit();
    },
    [commit, configure],
  );
  const changeOpacity = useCallback(
    (value: number) => {
      if (busy.current) return;
      setOpacity(value);
      const c = canvas.current;
      c?.getActiveObjects().forEach((o) => o.set("opacity", value / 100));
      c?.requestRenderAll();
      if (c?.getActiveObject()) commit();
    },
    [commit],
  );
  const changeWidth = useCallback(
    (value: number) => {
      if (busy.current) return;
      setStrokeWidth(value);
      widthRef.current = value;
      const c = canvas.current;
      c?.getActiveObjects().forEach((o) => {
        if (o.stroke) o.set("strokeWidth", value);
      });
      c?.requestRenderAll();
      if (c?.getActiveObject()) commit();
    },
    [commit],
  );
  const remove = useCallback(() => {
    const c = canvas.current;
    if (!c || busy.current) return;
    c.remove(...c.getActiveObjects());
    c.discardActiveObject();
    commit();
  }, [commit]);
  const duplicate = useCallback(async () => {
    const c = canvas.current,
      o = c?.getActiveObject();
    if (!c || !o || busy.current) return;
    const copy = await o.clone();
    copy.set({ left: o.left + 24, top: o.top + 24, id: crypto.randomUUID() });
    if (copy.type === "activeselection") {
      notify("Select one object at a time to duplicate it.");
      return;
    }
    c.add(copy);
    c.setActiveObject(copy);
    commit();
  }, [commit, notify]);
  const restore = useCallback(
    async (direction: -1 | 1) => {
      const c = canvas.current,
        h = histories.current[activeRef.current];
      if (!c || !h || busy.current) return;
      const changes = h.peek(direction);
      if (!changes) return;
      busy.current = true;
      restoring.current = true;
      configure();
      try {
        await applyObjectChanges(c, changes, direction);
        restoring.current = false;
        commit(false, direction);
      } catch {
        notify("Could not restore this step.");
      } finally {
        restoring.current = false;
        busy.current = false;
        configure();
      }
    },
    [configure, commit, notify],
  );
  const switchPage = useCallback(
    async (id: string) => {
      const c = canvas.current,
        page = pagesRef.current.find((p) => p.id === id);
      if (!c || !page || busy.current || id === activeRef.current) return;
      commit(false);
      busy.current = true;
      restoring.current = true;
      setLoading(true);
      try {
        await loadPage(c, page);
        activeRef.current = id;
        setActivePage(id);
        recentDeletion.current = false;
        restoredDeletion.current = null;
        configure();
        const previousView = pageViews.current[id];
        if (previousView) {
          c.setViewportTransform(previousView);
          syncView();
        } else fit();
      } catch {
        notify("Could not open the sheet.");
      } finally {
        busy.current = false;
        restoring.current = false;
        setLoading(false);
        configure();
      }
      commit(!histories.current[id]);
    },
    [commit, configure, fit, syncView, notify],
  );
  const addPage = useCallback(() => {
    if (busy.current) return;
    const page = blankPage(nextPageNumber.current++, sheetSize);
    pagesRef.current = [...pagesRef.current, page];
    setPages(pagesRef.current);
    void switchPage(page.id);
  }, [sheetSize, switchPage]);
  const adjacentPage = useCallback(
    (direction: -1 | 1) => {
      const index = pagesRef.current.findIndex(
        (p) => p.id === activeRef.current,
      );
      const page = pagesRef.current[index + direction];
      if (page) void switchPage(page.id);
    },
    [switchPage],
  );
  const deletePage = useCallback(
    async (replay?: SheetDeletion) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      commit(false);
      const index = pagesRef.current.findIndex(
        (p) => p.id === activeRef.current,
      );
      const deleted: DeletedPage = { page: pagesRef.current[index], index };
      busy.current = true;
      restoring.current = true;
      if (!replay) {
        setLoading(true);
        setPageMotion("deleting");
      }
      c.isDrawingMode = false;
      try {
        if (!replay) await motionDelay(300);
        if (canvas.current !== c) return;
        const remaining = pagesRef.current.filter(
          (p) => p.id !== deleted.page.id,
        );
        if (!remaining.length) {
          const replacement =
            replay?.replacement ??
            blankPage(nextPageNumber.current++, sheetSize);
          remaining.push(replacement);
          deleted.replacementId = replacement.id;
        }
        const next = remaining[Math.min(index, remaining.length - 1)];
        await (replay ? restorePage : loadPage)(c, next);
        pagesRef.current = remaining;
        setPages(remaining);
        deletedRef.current = [...deletedRef.current, deleted];
        setDeletedPages(deletedRef.current);
        activeRef.current = next.id;
        setActivePage(next.id);
        const previousView = pageViews.current[next.id];
        if (previousView) {
          c.setViewportTransform(previousView);
          syncView();
        } else fit();
        if (!replay) {
          setPageMotion("arriving");
          await motionDelay(180);
        }
        if (canvas.current !== c) return;
        restoring.current = false;
        configure();
        commit(!histories.current[next.id]);
        recentDeletion.current = true;
        restoredDeletion.current = null;
        syncHistory();
        notify("Sheet deleted. Press Ctrl+Z to restore it.", deleted.page.id);
      } catch {
        notify("Could not delete the sheet.");
      } finally {
        if (canvas.current === c) {
          restoring.current = false;
          busy.current = false;
          setLoading(false);
          setPageMotion(null);
          configure();
        }
      }
    },
    [commit, configure, fit, syncView, syncHistory, notify, sheetSize],
  );
  const restoreDeletedPage = useCallback(async () => {
    const c = canvas.current,
      deleted = deletedRef.current.at(-1);
    if (!c || !deleted || busy.current) return;
    commit(false);
    busy.current = true;
    restoring.current = true;
    configure();
    try {
      await restorePage(c, deleted.page);
      const replacement = pagesRef.current.find(
        (page) =>
          page.id === deleted.replacementId && !page.json?.objects?.length,
      );
      const restoredPages = pagesRef.current.filter(
        (p) =>
          p.id !== deleted.replacementId || (p.json?.objects?.length || 0) > 0,
      );
      restoredPages.splice(
        Math.min(deleted.index, restoredPages.length),
        0,
        deleted.page,
      );
      pagesRef.current = restoredPages;
      setPages(restoredPages);
      deletedRef.current = deletedRef.current.slice(0, -1);
      setDeletedPages(deletedRef.current);
      activeRef.current = deleted.page.id;
      setActivePage(deleted.page.id);
      recentDeletion.current = false;
      const previousView = pageViews.current[deleted.page.id];
      if (previousView) {
        c.setViewportTransform(previousView);
        syncView();
      } else fit();
      configure();
      restoring.current = false;
      commit(!histories.current[deleted.page.id]);
      restoredDeletion.current = { sheetId: deleted.page.id, replacement };
      syncHistory();
      notify("Sheet restored.");
    } catch {
      notify("Could not restore the sheet.");
    } finally {
      restoring.current = false;
      busy.current = false;
      configure();
    }
  }, [commit, configure, fit, syncView, syncHistory, notify]);
  const undo = useCallback(() => {
    if (recentDeletion.current) void restoreDeletedPage();
    else void restore(-1);
  }, [restoreDeletedPage, restore]);
  const redo = useCallback(() => {
    const deletion = restoredDeletion.current;
    if (deletion?.sheetId === activeRef.current) void deletePage(deletion);
    else void restore(1);
  }, [deletePage, restore]);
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
    [configure, syncSelection],
  );
  const toggleVisibility = useCallback(
    (obj: FabricObject) => {
      obj.set("visible", !obj.visible);
      canvas.current?.requestRenderAll();
      commit();
    },
    [commit],
  );
  const reorder = useCallback(
    (front: boolean) => {
      if (busy.current) return;
      const c = canvas.current,
        o = c?.getActiveObject();
      if (!c || !o) return;
      if (front) c.bringObjectForward(o);
      else c.sendObjectBackwards(o);
      commit();
    },
    [commit],
  );
  const exportPng = useCallback(async () => {
    if (busy.current) return;
    commit(false);
    try {
      const page = pagesRef.current.find((p) => p.id === activeRef.current)!;
      const output = await renderPage(page);
      const blob = await new Promise<Blob | null>((resolve) =>
        output.toBlob(resolve, "image/png"),
      );
      if (!blob) throw new Error("export");
      download(blob, `${nameRef.current || "My drawing"}.png`);
      notify("PNG downloaded.");
      output.width = 0;
    } catch {
      notify("Could not export the PNG. Try a smaller sheet.");
    }
  }, [commit, notify]);
  const exportPdf = useCallback(async () => {
    if (busy.current) return;
    commit(false);
    busy.current = true;
    setLoading(true);
    configure();
    try {
      const bytes = await createPdf(pagesRef.current, setOperation);
      download(
        new Blob([bytes as BlobPart], { type: "application/pdf" }),
        `${nameRef.current || "My book"}.pdf`,
      );
      notify("PDF downloaded.");
    } catch {
      notify("Could not export the PDF. Try a smaller book.");
    } finally {
      busy.current = false;
      setLoading(false);
      setOperation("");
      configure();
    }
  }, [commit, configure, notify]);
  const importPdf = useCallback(
    async (file: File) => {
      if (busy.current) return;
      commit(false);
      busy.current = true;
      setLoading(true);
      setOperation("Opening PDF…");
      configure();
      try {
        const imported = await readPdf(file, setOperation);
        pagesRef.current = [...pagesRef.current, ...imported];
        setPages(pagesRef.current);
        persist();
        busy.current = false;
        await switchPage(imported[0].id);
        notify(
          `Added ${imported.length} PDF sheet${imported.length === 1 ? "" : "s"}.`,
        );
      } catch (error) {
        notify(
          error instanceof Error ? error.message : "Could not open the PDF.",
        );
      } finally {
        busy.current = false;
        setLoading(false);
        setOperation("");
        configure();
      }
    },
    [commit, configure, switchPage, notify, persist],
  );
  const exportProject = useCallback(() => {
    if (busy.current) return;
    commit(false);
    download(
      new Blob([JSON.stringify(projectData(), null, 2)], {
        type: "application/json",
      }),
      `${nameRef.current || "My drawing"}.drawit.json`,
    );
    notify("Drawit file downloaded. You can reopen it here.");
  }, [commit, notify, projectData]);
  const importProject = useCallback(
    async (file: File) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      try {
        if (file.size > 100 * 1024 * 1024) throw new Error("size");
        const project = normalizeProject(JSON.parse(await file.text()));
        busy.current = true;
        setLoading(true);
        configure();
        commit(false);
        clearTimeout(saveTimer.current);
        if (!(await saveNow())) throw new Error("storage");
        const folderId = library.find(
          (entry) => entry.id === projectIdRef.current,
        )?.folderId;
        if (!folderId) throw new Error("Project not found");
        const stored = await createStoredProject(project, folderId);
        restoring.current = true;
        await activateProject(stored);
        restoring.current = false;
        busy.current = false;
        configure();
        commit();
        notify("Book added to this project.");
      } catch {
        notify(
          "Could not import the book. Check the .drawit.json file and browser storage.",
        );
      } finally {
        busy.current = false;
        restoring.current = false;
        setLoading(false);
        configure();
      }
    },
    [activateProject, configure, commit, library, notify, saveNow],
  );
  const importImage = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) {
        notify("Choose an image under 15 MB.");
        return;
      }
      const c = canvas.current;
      if (!c || busy.current) return;
      busy.current = true;
      setLoading(true);
      configure();
      try {
        const source = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const image = await FabricImage.fromURL(source);
        image.scale(Math.min(1, 600 / image.width, 450 / image.height));
        const center = c.getVpCenter();
        image.set({
          left: center.x - image.getScaledWidth() / 2,
          top: center.y - image.getScaledHeight() / 2,
          label: file.name,
        });
        c.add(image);
        toolRef.current = "select";
        setTool("select");
        configure();
        c.setActiveObject(image);
        commit();
      } catch {
        notify("Could not open the image. Try a PNG or JPEG.");
      } finally {
        busy.current = false;
        setLoading(false);
        configure();
      }
    },
    [commit, configure, notify],
  );

  const addTable = useCallback(
    (rows: number, columns: number) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      const width = Math.min(540, (c.width * 0.75) / c.getZoom()),
        height = rows * 52;
      const center = c.getVpCenter(),
        lines: Line[] = [];
      const style = {
        stroke: colorRef.current,
        strokeWidth: 2,
        strokeLineCap: "round" as const,
      };
      for (let row = 0; row <= rows; row++)
        lines.push(new Line([0, row * 52, width, row * 52], style));
      for (let col = 0; col <= columns; col++)
        lines.push(
          new Line(
            [(col * width) / columns, 0, (col * width) / columns, height],
            style,
          ),
        );
      const cells = Array.from({ length: rows * columns }, (_, index) =>
        tableCell(
          "",
          Math.floor(index / columns),
          index % columns,
          width / columns,
          colorRef.current,
        ),
      );
      const table = new Group([...lines, ...cells], {
        left: center.x - width / 2,
        top: center.y - height / 2,
      });
      table.label = `Table ${rows} × ${columns}`;
      table.tableRows = rows;
      table.tableColumns = columns;
      c.add(table);
      toolRef.current = "select";
      setTool("select");
      configure();
      c.setActiveObject(table);
      commit();
      notify("Table added. Select it to edit its cells.");
    },
    [configure, commit, notify],
  );
  const updateTableCells = useCallback(
    (values: string[]) => {
      const c = canvas.current;
      const table = c?.getActiveObject();
      const info = tableInfo(table || null);
      if (!c || !(table instanceof Group) || !info || busy.current) return;
      const existing = table
        .getObjects()
        .filter((obj) => obj instanceof Text) as Text[];
      const cellWidth = table.width / info.columns;
      const offsetX = -table.width / 2;
      const offsetY = -table.height / 2;
      const newCells: Text[] = [];
      for (let i = 0; i < info.rows * info.columns; i++) {
        const value = (values[i] || "").replace(/[\r\n]+/g, " ").slice(0, 80);
        const cell = existing[i];
        if (cell) {
          cell.set("text", value);
          cell.scaleX = Math.min(1, (cellWidth - 20) / Math.max(1, cell.width));
        } else {
          newCells.push(
            tableCell(
              value,
              Math.floor(i / info.columns),
              i % info.columns,
              cellWidth,
              colorRef.current,
              offsetX,
              offsetY,
            ),
          );
        }
      }
      if (newCells.length) table.add(...newCells);
      table.dirty = true;
      table.setCoords();
      c.requestRenderAll();
      commit();
      notify("Table cells updated.");
    },
    [commit, notify],
  );
  const changeFilled = useCallback(
    (value: boolean) => {
      if (busy.current) return;
      setFilled(value);
      filledRef.current = value;
      const c = canvas.current;
      c?.getActiveObjects().forEach((object) => {
        if (object instanceof Rect || object instanceof Ellipse)
          object.set({
            fill: value ? colorRef.current : "transparent",
            stroke: value ? undefined : colorRef.current,
            strokeWidth: value ? 0 : widthRef.current,
          });
      });
      c?.requestRenderAll();
      if (c?.getActiveObject()) commit();
    },
    [commit],
  );
  const createExample = useCallback(async () => {
    if (busy.current) return;
    const page = blankPage(nextPageNumber.current++);
    page.name = "Drawit sample sheet";
    pagesRef.current = [...pagesRef.current, page];
    setPages(pagesRef.current);
    await switchPage(page.id);
    const c = canvas.current;
    if (!c || activeRef.current !== page.id) return;
    const text = (
      value: string,
      x: number,
      y: number,
      size: number,
      fill = "#26324b",
      font = "sans-serif",
    ) =>
      new IText(value, {
        left: x,
        top: y,
        fontSize: size,
        fill,
        fontFamily: font,
      });
    c.add(text("Notes for a field sketch", 75, 65, 37, "#26324b", "Georgia"));
    c.add(
      text(
        "A sample of pencil, text, shapes, and tables.",
        77,
        120,
        17,
        "#778299",
      ),
    );
    c.add(
      new Line([77, 163, 315, 161], {
        stroke: "#4264e8",
        strokeWidth: 4,
        strokeLineCap: "round",
      }),
    );
    const tableStyle = { stroke: "#a4b0c5", strokeWidth: 1.5 };
    c.add(
      new Rect({
        left: 75,
        top: 211,
        width: 850,
        height: 61,
        fill: "#eef2ff",
        strokeWidth: 0,
      }),
    );
    for (let row = 0; row <= 4; row++)
      c.add(new Line([75, 211 + row * 61, 925, 211 + row * 61], tableStyle));
    for (let col = 0; col <= 3; col++)
      c.add(
        new Line(
          [75 + (col * 850) / 3, 211, 75 + (col * 850) / 3, 455],
          tableStyle,
        ),
      );
    const cells = [
      ["Subject", "Tool", "Note"],
      ["Leaf rubbing", "Pencil", "Trace the edges"],
      ["Trail map", "Highlighter", "Mark the creek crossing"],
      ["Weather log", "Table", "Record temperature"],
    ];
    cells.forEach((row, ri) =>
      row.forEach((value, ci) =>
        c.add(
          text(
            value,
            93 + (ci * 850) / 3,
            232 + ri * 61,
            16,
            ri ? "#55617a" : "#334a98",
          ),
        ),
      ),
    );
    c.add(
      new Rect({
        left: 680,
        top: 347,
        width: 179,
        height: 20,
        fill: "#f6ce59",
        opacity: 0.35,
        strokeWidth: 0,
        angle: -1,
      }),
    );
    c.add(text("Try the tools", 105, 525, 28, "#4264e8", "Georgia"));
    c.add(
      text(
        "Erase part of a stroke, move a shape,\nor add a note in the margin.",
        108,
        569,
        17,
        "#778299",
      ),
    );
    const note = text("Add a note here", 665, 539, 25, "#b67540", "Georgia");
    note.angle = -5;
    c.add(note);
    c.add(
      new Line([728, 524, 749, 475], {
        stroke: "#b67540",
        strokeWidth: 2,
        strokeLineCap: "round",
      }),
    );
    c.add(
      new Line([749, 475, 734, 486], {
        stroke: "#b67540",
        strokeWidth: 2,
        strokeLineCap: "round",
      }),
    );
    c.add(
      new Line([749, 475, 751, 494], {
        stroke: "#b67540",
        strokeWidth: 2,
        strokeLineCap: "round",
      }),
    );
    configure();
    commit();
    fit();
    notify("Sample sheet added to your book.");
  }, [switchPage, configure, commit, fit, notify]);

  useEffect(() => {
    const handleDown = (e: KeyboardEvent) => {
      if (document.body.dataset.drawitScreen !== "book") return;
      const target = e.target as HTMLElement;
      if (
        target.closest(
          'input, textarea, select, dialog, [contenteditable="true"]',
        ) ||
        (canvas.current?.getActiveObject() as IText | undefined)?.isEditing
      )
        return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat) addPage();
        return;
      }
      if (mod && e.shiftKey && e.key === "Backspace") {
        e.preventDefault();
        if (!e.repeat) void deletePage();
        return;
      }
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        if (!e.repeat) adjacentPage(e.key === "ArrowUp" ? -1 : 1);
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        space.current = true;
        configure();
        return;
      }
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        void duplicate();
        return;
      }
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        exportProject();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove();
        return;
      }
      if (e.key === "Escape") {
        canvas.current?.discardActiveObject();
        canvas.current?.requestRenderAll();
        setTool("select");
        syncSelection();
        return;
      }
      if (mod || e.altKey) return;
      const shortcuts: Record<string, Tool> = {
        v: "select",
        h: "hand",
        b: "pencil",
        r: "rectangle",
        o: "ellipse",
        t: "text",
        e: "eraser",
        m: "marker",
      };
      if (shortcuts[e.key.toLowerCase()])
        setTool(shortcuts[e.key.toLowerCase()]);
      if (e.key === "0") fit();
      if (e.key === "[" || e.key === "]")
        setEraserSize((size) =>
          Math.max(4, Math.min(120, size + (e.key === "]" ? 4 : -4))),
        );
    };
    const release = () => {
      space.current = false;
      configure();
    };
    const handleUp = (e: KeyboardEvent) => {
      if (e.code === "Space") release();
    };
    window.addEventListener("keydown", handleDown);
    window.addEventListener("keyup", handleUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("keydown", handleDown);
      window.removeEventListener("keyup", handleUp);
      window.removeEventListener("blur", release);
    };
  }, [
    configure,
    duplicate,
    exportProject,
    fit,
    remove,
    redo,
    syncSelection,
    addPage,
    deletePage,
    adjacentPage,
    undo,
  ]);

  return {
    addTable,
    updateTableCells,
    createExample,
    cursorEl,
    eraserSize,
    setEraserSize,
    smoothing,
    setSmoothing,
    assist,
    setAssist,
    operation,
    exportPdf,
    importPdf,
    canvasEl,
    stageEl,
    name,
    projectId,
    library,
    folders,
    rename,
    renamePage,
    openProject,
    createProject,
    removeProject,
    createFolder,
    renameFolder,
    deleteFolder,
    renameBook,
    flushProject,
    pages,
    sheetSize,
    setSheetSize,
    activePage,
    deletedPages,
    pageMotion,
    tool,
    setTool,
    toolName: TOOL_NAMES[tool],
    color: tool === "marker" ? highlighterColor : color,
    changeColor,
    strokeWidth,
    changeWidth,
    filled,
    setFilled: changeFilled,
    opacity,
    changeOpacity,
    selected,
    selectedTable: tableInfo(selected),
    objects,
    view,
    fit,
    zoom,
    historyState,
    undo,
    redo,
    saveState,
    toast,
    loading,
    addPage,
    switchPage,
    adjacentPage,
    deletePage: () => void deletePage(),
    restoreDeletedPage,
    remove,
    duplicate,
    selectObject,
    toggleVisibility,
    reorder,
    exportPng,
    exportProject,
    importProject,
    importImage,
    notify,
  };
}
