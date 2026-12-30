import { createContext, useContext, useState, type ReactNode } from "react";
import type { StudioDrawing } from "./studioControls";
import { useStudioAction } from "./useStudioAction";

function pick<T, K extends keyof T>(source: T, ...keys: K[]): Pick<T, K> {
  return Object.fromEntries(keys.map((key) => [key, source[key]])) as Pick<
    T,
    K
  >;
}

export function useSnapshot<T extends object>(fields: T) {
  const [previous, setPrevious] = useState(fields);
  if (
    (Object.keys(fields) as (keyof T)[]).some(
      (key) => !Object.is(previous[key], fields[key]),
    )
  ) {
    setPrevious(fields);
    return fields;
  }
  return previous;
}

type ProviderProps = { model: StudioDrawing; children: ReactNode };

function domain<T extends object>(
  name: string,
  select: (model: StudioDrawing) => T,
) {
  const Context = createContext<T | null>(null);
  Context.displayName = name;
  function Provider({ model, children }: ProviderProps) {
    const value = useSnapshot(select(model));
    return <Context value={value}>{children}</Context>;
  }
  function useDomain() {
    const value = useContext(Context);
    if (!value) throw new Error(name + " requires StudioProvider.");
    return value;
  }
  return [Provider, useDomain] as const;
}

const [Books, useStudioBooks] = domain("Books", (d) =>
  pick(
    d,
    "name",
    "saveState",
    "loading",
    "projectId",
    "folders",
    "library",
    "flushProject",
    "createFolder",
    "deleteFolder",
    "renameFolder",
    "removeProject",
    "renameBook",
    "markFavorite",
    "trash",
    "restoreBook",
    "deleteForGood",
  ),
);
const [Sheets, useStudioSheets] = domain("Sheets", (d) =>
  pick(
    d,
    "pages",
    "activePage",
    "addPage",
    "adjacentPage",
    "deletePage",
    "reorderPage",
    "duplicatePage",
    "deletedPages",
    "renamePage",
    "setPaper",
    "restoreDeletedPage",
    "sheetSize",
    "setSheetSize",
    "switchPage",
    "showExercise",
    "markExercise",
  ),
);
const [History, useStudioHistory] = domain("History", (d) =>
  pick(d, "historyState", "undo", "redo"),
);
const [Exports, useStudioExports] = domain("Exports", (d) =>
  pick(
    d,
    "imageOptions",
    "setImageOptions",
    "exportImage",
    "exportPdf",
    "exportProject",
  ),
);
const [Tools, useStudioTools] = domain("Tools", (d) =>
  pick(
    d,
    "tool",
    "setTool",
    "assist",
    "setAssist",
    "changeColor",
    "color",
    "changeFont",
    "font",
    "changeWidth",
    "strokeWidth",
    "changeSelectionMode",
    "selectionMode",
    "eraserMode",
    "setEraserMode",
    "eraserSize",
    "setEraserSize",
    "filled",
    "setFilled",
    "guideStrokes",
    "addShape",
    "snapToText",
    "setSnapToText",
    "smoothing",
    "setSmoothing",
    "choosePreset",
  ),
);
const [Selection, useStudioSelection] = domain("Selection", (d) =>
  pick(
    d,
    "objects",
    "showObjects",
    "selected",
    "selectionBox",
    "align",
    "adjust",
    "toggleLock",
    "selectedTable",
    "addTable",
    "updateTableCells",
    "tableCellEditor",
    "editTableCell",
    "openTableCell",
    "opacity",
    "changeOpacity",
    "changeGroup",
    "duplicate",
    "remove",
    "reorder",
    "copyObjects",
    "pasteObjects",
    "hasClipboard",
  ),
);
const [View, useStudioView] = domain("Viewport", (d) =>
  pick(
    d,
    "view",
    "fit",
    "zoom",
    "centerOn",
    "canvasEl",
    "stageEl",
    "cursorEl",
    "pageMotion",
    "pdfText",
    "operation",
    "alignment",
  ),
);
const [Annotations, useStudioAnnotations] = domain("Annotations", (d) =>
  pick(
    d.annotations,
    "lineHeads",
    "lineStyle",
    "cross",
    "setCross",
    "setLineHeads",
    "setLineStyle",
    "stamp",
    "stampPreset",
    "setStamp",
    "setStampPreset",
    "signature",
    "signatureOpen",
    "saveSignature",
    "insertSignature",
    "setSignatureOpen",
    "note",
    "closeNote",
    "editNote",
    "saveNote",
  ),
);
const [Presets, useStudioPresets] = domain("Presets", (d) =>
  pick(
    d.preferences,
    "presets",
    "recent",
    "selectedPreset",
    "removePreset",
    "savePreset",
  ),
);

export {
  useStudioBooks,
  useStudioSheets,
  useStudioHistory,
  useStudioExports,
  useStudioTools,
  useStudioSelection,
  useStudioView,
  useStudioAnnotations,
  useStudioPresets,
};

const providers = [
  Books,
  Sheets,
  History,
  Exports,
  Tools,
  Selection,
  View,
  Annotations,
  Presets,
];

export function StudioProvider({ model: drawing, children }: ProviderProps) {
  const a = drawing.annotations,
    p = drawing.preferences;
  const model = {
    ...drawing,
    deletePage: useStudioAction(drawing.deletePage),
    alignment: useSnapshot(drawing.alignment),
    annotations: {
      ...a,
      closeNote: useStudioAction(a.closeNote),
      saveNote: useStudioAction(a.saveNote),
      saveSignature: useStudioAction(a.saveSignature),
      setStamp: useStudioAction(a.setStamp),
    },
    preferences: {
      ...p,
      savePreset: useStudioAction(p.savePreset),
      removePreset: useStudioAction(p.removePreset),
    },
  };
  return providers.reduceRight<ReactNode>(
    (content, Provider) => <Provider model={model}>{content}</Provider>,
    children,
  );
}
