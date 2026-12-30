import { useCallback, useLayoutEffect, useRef } from "react";
import { useDrawingSession, type Commit } from "./useDrawingSession";
import { useDrawingPersistence } from "./useDrawingPersistence";
import { useToolPreferences } from "./useToolPreferences";
import { useDrawingView } from "./useDrawingView";
import { useDrawingTiming } from "./drawingTiming";
import { useDrawingTools } from "./useDrawingTools";
import type { OutlineRow } from "./outline";
import { useDrawingArrange } from "./useDrawingArrange";
import { useDrawingLinks } from "./useDrawingLinks";
import { useDrawingClipboard } from "./useDrawingClipboard";
import { useDrawingGroups } from "./useDrawingGroups";
import { useDrawingHistory } from "./useDrawingHistory";
import { useDrawingPages } from "./useDrawingPages";
import { useDrawingBooks } from "./useDrawingBooks";
import { useDrawingFiles } from "./useDrawingFiles";
import { useDrawingCanvas } from "./useDrawingCanvas";
import { useDrawingTables } from "./useDrawingTables";
import { useDrawingEquations } from "./useDrawingEquations";
import { useDrawingFigures } from "./useDrawingFigures";
import { usePdfText } from "./usePdfText";
import { useDrawingAnnotations } from "./useDrawingAnnotations";
import { ActiveSelection, type IText } from "fabric";
import { useDrawingAlignment } from "./useDrawingAlignment";
import { t } from "./i18n";

export { DEFAULT_HIGHLIGHTER_COLOR, type Tool } from "./useDrawingTools";
export type { TableInfo } from "./tableCells";

export function useDrawing() {
  const session = useDrawingSession();
  const commitRef = useRef<Commit>(() => {});
  const commit = useCallback<Commit>(
    (...args) => commitRef.current(...args),
    [],
  );
  const pdf = usePdfText(session);
  const view = useDrawingView(session);
  const persistence = useDrawingPersistence({ ...session, commit });
  const alignment = useDrawingAlignment({ ...session, ...persistence });
  const preferences = useToolPreferences(session.notify);
  const tools = useDrawingTools({
    ...session,
    commit,
    rememberColor: preferences.rememberColor,
  });
  const { presetAt, setSelectedPreset, rememberColor } = preferences;
  const { applyBrushSettings } = tools;
  const choosePreset = useCallback(
    (index: number) => {
      const preset = presetAt(index);
      if (!preset || !applyBrushSettings(preset)) return false;
      setSelectedPreset(preset.id);
      return true;
    },
    [presetAt, setSelectedPreset, applyBrushSettings],
  );
  const configured = { ...session, ...view, ...persistence, ...tools };
  const timing = useDrawingTiming();
  const history = useDrawingHistory({ ...configured, timing });
  const { commit: record } = history;
  useLayoutEffect(() => {
    commitRef.current = record;
  }, [record]);
  const drawing = { ...configured, ...history };
  const groups = useDrawingGroups(drawing);
  const clipboard = useDrawingClipboard(drawing);
  const arrange = useDrawingArrange(drawing);
  const pages = useDrawingPages(drawing);
  const books = useDrawingBooks(drawing);
  const files = useDrawingFiles({ ...drawing, ...pages, ...books });
  const tables = useDrawingTables(drawing);
  const equations = useDrawingEquations(drawing);
  const figures = useDrawingFigures(drawing);
  const annotations = useDrawingAnnotations(drawing);
  const links = useDrawingLinks({ ...drawing, place: annotations.place });
  const annotationRef = useRef(annotations);
  useLayoutEffect(() => {
    annotationRef.current = annotations;
  }, [annotations]);
  useDrawingCanvas({
    ...drawing,
    ...pdf,
    annotationRef,
    rememberColor,
    alignment,
  });
  const isEditingText = () =>
    !!(session.canvas.current?.getActiveObject() as IText | undefined)
      ?.isEditing;
  return {
    ...pdf,
    canReload: () =>
      !session.busy.current &&
      !session.gestureActive.current() &&
      !files.isExportingImage() &&
      !isEditingText(),
    lockForUpdate: () => {
      session.busy.current = true;
      session.setOperation(t("Updating Drawit…"));
      session.setLoading(true);
      tools.configure();
      return () => {
        session.busy.current = false;
        session.setOperation("");
        session.setLoading(false);
        tools.configure();
      };
    },
    alignment,
    timing,
    isEditingText,
    clearSelection: () => {
      session.canvas.current?.discardActiveObject();
      session.canvas.current?.requestRenderAll();
      tools.setTool("select");
      tools.syncSelection();
    },
    setTemporaryPan: (active: boolean) => {
      tools.space.current = active;
      tools.configure();
    },
    preferences,
    choosePreset,
    annotations,
    ...groups,
    ...clipboard,
    ...arrange,
    ...links,
    ...tables,
    ...equations,
    ...figures,
    canvasEl: session.canvasEl,
    stageEl: session.stageEl,
    operation: session.operation,
    name: session.name,
    projectId: session.projectId,
    library: session.library,
    folders: session.folders,
    pages: session.pages,
    sheetSize: session.sheetSize,
    setSheetSize: session.setSheetSize,
    activePage: session.activePage,
    deletedPages: session.deletedPages,
    pageMotion: session.pageMotion,
    toast: session.toast,
    loading: session.loading,
    libraryReadFailed: session.libraryReadFailed,
    notify: session.notify,
    rename: persistence.rename,
    flushProject: persistence.flushProject,
    saveState: persistence.saveState,
    openProject: books.openProject,
    createProject: books.createProject,
    removeProject: books.removeProject,
    createFolder: books.createFolder,
    renameFolder: books.renameFolder,
    deleteFolder: books.deleteFolder,
    renameBook: books.renameBook,
    markFavorite: books.markFavorite,
    trash: session.trash,
    restoreBook: books.restoreBook,
    deleteForGood: books.deleteForGood,
    ...pages,
    deletePage: (id?: string) => void pages.deletePage(undefined, id),
    cursorEl: tools.cursorEl,
    eraserSize: tools.eraserSize,
    setEraserSize: tools.setEraserSize,
    eraserMode: tools.eraserMode,
    setEraserMode: tools.setEraserMode,
    guideStrokes: tools.guideStrokes,
    addShape: tools.addShape,
    snapToText: tools.snapToText,
    setSnapToText: tools.setSnapToText,
    smoothing: tools.smoothing,
    setSmoothing: tools.setSmoothing,
    assist: tools.assist,
    setAssist: tools.setAssist,
    tool: tools.tool,
    setTool: tools.setTool,
    toolName: tools.toolName,
    color: tools.color,
    changeColor: tools.changeColor,
    font: tools.font,
    changeFont: tools.changeFont,
    strokeWidth: tools.strokeWidth,
    changeWidth: tools.changeWidth,
    filled: tools.filled,
    setFilled: tools.setFilled,
    opacity: tools.opacity,
    changeOpacity: tools.changeOpacity,
    selected: tools.selected,
    selectionBox: tools.selectionBox,
    selectionMode: tools.selectionMode,
    changeSelectionMode: tools.changeSelectionMode,
    objects: tools.objects,
    remove: tools.remove,
    selectObject: tools.selectObject,
    // Selects objects found by their ids and brings them to the middle. Added
    // to a selection, those that were already in it leave it.
    showObjects: (ids: string[], add = false) => {
      const c = session.canvas.current;
      if (!c || session.busy.current) return;
      const before = add ? c.getActiveObjects() : [];
      // Out of the selection, objects are placed on the sheet again.
      c.discardActiveObject();
      const found = c
        .getObjects()
        .filter((item) => ids.includes(item.id!) !== before.includes(item));
      // Locked objects are only selected one by one.
      const several = found.filter((item) => !item.locked);
      const target =
        found.length > 1 && several.length > 1
          ? new ActiveSelection(several, { canvas: c })
          : (several[0] ?? found[0]);
      if (!target) return tools.syncSelection();
      const { x, y } = target.getCenterPoint();
      view.centerOn(x, y);
      tools.selectObject(target);
    },
    toggleVisibility: tools.toggleVisibility,
    reorder: tools.reorder,
    view: view.view,
    fit: view.fit,
    zoom: view.zoom,
    centerOn: view.centerOn,
    panBy: view.panBy,
    // Opens a sheet with one of its exercises at the top of the screen.
    showExercise: async (sheet: string, y: number) => {
      if (await pages.switchPage(sheet)) view.startAt(y);
    },
    markExercise: async (row: OutlineRow) => {
      if (row.sheet !== session.activeRef.current) {
        if (!(await pages.switchPage(row.sheet))) return;
        view.startAt(row.y);
      }
      annotations.markExercise(row);
    },
    historyState: history.historyState,
    ...files,
  };
}
