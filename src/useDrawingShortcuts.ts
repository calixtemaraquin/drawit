import { useEffect } from "react";
import { clipboardImage } from "./imageClipboard";
import type { useDrawingClipboard } from "./useDrawingClipboard";
import type { useDrawingGroups } from "./useDrawingGroups";
import type { IText } from "fabric";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingView } from "./useDrawingView";
import type { DrawingTools, Tool } from "./useDrawingTools";
import type { DrawingPages } from "./useDrawingPages";
import type { DrawingFiles } from "./useDrawingFiles";

export function useDrawingShortcuts({
  canvas,
  space,
  configure,
  fit,
  setTool,
  syncSelection,
  setEraserSize,
  addPage,
  deletePage,
  adjacentPage,
  movePageBy,
  undo,
  redo,
  duplicate,
  remove,
  exportProject,
  importImage,
  changeGroup,
  copyObjects,
  pasteObjects,
  choosePreset,
}: DrawingSession &
  DrawingView &
  DrawingTools &
  DrawingPages &
  DrawingFiles &
  ReturnType<typeof useDrawingGroups> &
  ReturnType<typeof useDrawingClipboard> & {
    choosePreset: (index: number) => boolean;
  }) {
  useEffect(() => {
    const acceptsEditing = (event: Event) =>
      document.body.dataset.drawitScreen === "book" &&
      !(
        event.target instanceof Element &&
        event.target.closest(
          'input, textarea, select, dialog, [contenteditable="true"]',
        )
      ) &&
      !(canvas.current?.getActiveObject() as IText | undefined)?.isEditing;
    const handlePaste = (event: ClipboardEvent) => {
      if (!acceptsEditing(event)) return;
      const image = clipboardImage(event.clipboardData);
      if (image) {
        event.preventDefault();
        void importImage(image);
      } else if (pasteObjects()) event.preventDefault();
    };
    const handleDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !acceptsEditing(e)) return;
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
        if (!e.repeat)
          (e.shiftKey ? movePageBy : adjacentPage)(
            e.key === "ArrowUp" ? -1 : 1,
          );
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
      if (mod && ["c", "x"].includes(e.key.toLowerCase())) {
        if (!e.repeat && copyObjects(e.key.toLowerCase() === "x"))
          e.preventDefault();
        return;
      }
      if (mod && e.key.toLowerCase() === "g") {
        e.preventDefault();
        if (!e.repeat) changeGroup(e.shiftKey);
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
      if (
        /^[1-9]$/.test(e.key) &&
        !e.repeat &&
        choosePreset(Number(e.key) - 1)
      ) {
        e.preventDefault();
        return;
      }
      const shortcuts: Record<string, Tool> = {
        v: "select",
        h: "hand",
        b: "pencil",
        r: "rectangle",
        l: "line",
        a: "arrow",
        o: "ellipse",
        t: "text",
        s: "text-select",
        i: "eyedropper",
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
    window.addEventListener("paste", handlePaste);
    window.addEventListener("keydown", handleDown);
    window.addEventListener("keyup", handleUp);
    window.addEventListener("blur", release);
    return () => {
      window.removeEventListener("paste", handlePaste);
      window.removeEventListener("keydown", handleDown);
      window.removeEventListener("keyup", handleUp);
      window.removeEventListener("blur", release);
    };
  }, [
    configure,
    changeGroup,
    copyObjects,
    pasteObjects,
    choosePreset,
    duplicate,
    exportProject,
    importImage,
    fit,
    remove,
    redo,
    syncSelection,
    addPage,
    deletePage,
    adjacentPage,
    movePageBy,
    undo,
  ]);
}
