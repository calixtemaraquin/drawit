import { useCallback, useRef, useState } from "react";
import { ActiveSelection, util, type FabricObject } from "fabric";
import { clipboardCenter, renewObjectIds } from "./objectClipboard";
import type { SerializedObject } from "./canvasHistory";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";
import { t } from "./i18n";

type Clipboard = {
  objects: SerializedObject[];
  sheet: string;
  book: string;
  copies: number;
};

export function useDrawingClipboard({
  canvas,
  busy,
  activeRef,
  projectIdRef,
  toolRef,
  setTool,
  configure,
  commit,
  notify,
}: DrawingSession & DrawingTools & DrawingHistory) {
  const buffer = useRef<Clipboard | undefined>(undefined);
  const [hasClipboard, setHasClipboard] = useState(false);

  const copyObjects = useCallback(
    (cut = false) => {
      const c = canvas.current;
      if (!c || busy.current || toolRef.current !== "select") return false;
      const selection = c
        .getActiveObjects()
        .filter((object) => !cut || !object.locked);
      if (!selection.length) return false;
      const ids = new Set(selection.map((object) => object.id));
      // A copy is free to move.
      const objects = (c.toObject().objects as SerializedObject[])
        .filter((object) => ids.has(object.id))
        .map((object) => ({ ...object, locked: undefined }));
      if (!objects.length) return false;
      buffer.current = {
        objects: structuredClone(objects),
        sheet: activeRef.current,
        book: projectIdRef.current,
        copies: 0,
      };
      setHasClipboard(true);
      if (cut) {
        c.discardActiveObject();
        c.remove(...selection);
        c.requestRenderAll();
        commit();
      }
      return true;
    },
    [activeRef, busy, canvas, commit, projectIdRef, toolRef],
  );

  const pasteObjects = useCallback(() => {
    const c = canvas.current;
    const content = buffer.current;
    if (!c || !content || busy.current) return false;
    const book = projectIdRef.current;
    const sheet = activeRef.current;
    const offset =
      content.book === book && content.sheet === sheet
        ? (++content.copies * 16) / c.getZoom()
        : undefined;
    const copies = renewObjectIds(content.objects, () => crypto.randomUUID());
    void util
      .enlivenObjects<FabricObject>(copies)
      .then((objects) => {
        if (
          canvas.current !== c ||
          busy.current ||
          projectIdRef.current !== book ||
          activeRef.current !== sheet
        ) {
          objects.forEach((object) => object.dispose());
          return;
        }
        const center = clipboardCenter(
          objects.map((object) => object.getBoundingRect()),
        );
        const view = c.getVpCenter();
        for (const object of objects) {
          object.set({
            left: object.left + (offset ?? view.x - center.x),
            top: object.top + (offset ?? view.y - center.y),
          });
          object.setCoords();
        }
        c.discardActiveObject();
        c.add(...objects);
        toolRef.current = "select";
        setTool("select");
        configure();
        c.setActiveObject(
          objects.length === 1
            ? objects[0]
            : new ActiveSelection(objects, { canvas: c }),
        );
        c.requestRenderAll();
        commit();
      })
      .catch(() => notify(t("Could not paste the selected objects.")));
    return true;
  }, [
    activeRef,
    busy,
    canvas,
    commit,
    configure,
    notify,
    projectIdRef,
    setTool,
    toolRef,
  ]);

  // A copy and a paste that leave the clipboard as it was.
  const duplicate = useCallback(() => {
    const kept = buffer.current;
    if (!copyObjects()) return;
    pasteObjects();
    buffer.current = kept;
    setHasClipboard(!!kept);
  }, [copyObjects, pasteObjects]);

  return { hasClipboard, copyObjects, pasteObjects, duplicate };
}
