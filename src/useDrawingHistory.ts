import { useCallback, useState } from "react";
import { ObjectHistory } from "./history";
import { applyObjectChanges, type SerializedObject } from "./canvasHistory";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingPersistence } from "./useDrawingPersistence";

export type DrawingHistory = ReturnType<typeof useDrawingHistory>;

export function useDrawingHistory({
  canvas,
  activeRef,
  pagesRef,
  setPages,
  notify,
  busy,
  restoring,
  histories,
  recentDeletion,
  restoredDeletion,
  pageViews,
  configure,
  syncSelection,
  persist,
}: DrawingSession & DrawingTools & DrawingPersistence) {
  const [historyState, setHistoryState] = useState({
    undo: false,
    redo: false,
  });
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
  return { commit, syncHistory, restore, historyState };
}
