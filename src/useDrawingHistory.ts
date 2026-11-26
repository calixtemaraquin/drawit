import { useCallback, useState } from "react";
import type { useDrawingTiming } from "./drawingTiming";
import { moveSheet } from "./sheetOrder";
import { ObjectHistory } from "./history";
import { applyObjectChanges, type SerializedObject } from "./canvasHistory";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingPersistence } from "./useDrawingPersistence";
import { t } from "./i18n";

export type DrawingHistory = ReturnType<typeof useDrawingHistory>;

export function useDrawingHistory({
  timing: { record: recordTiming },
  projectIdRef,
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
}: DrawingSession &
  DrawingTools &
  DrawingPersistence & { timing: ReturnType<typeof useDrawingTiming> }) {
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
  }, [activeRef, histories, recentDeletion, restoredDeletion]);
  const snapshot = useCallback(() => {
    const c = canvas.current;
    if (!c) return null;
    const data = c.toObject();
    delete data.clipPath;
    delete data.backgroundImage;
    return data;
  }, [canvas]);
  const commit = useCallback(
    (addHistory = true, replay?: -1 | 1) => {
      const c = canvas.current;
      if (!c || restoring.current) return;
      const ids = new Set<string>();
      let idsChanged = false;
      for (const object of c.getObjects()) {
        if (!object.id || ids.has(object.id)) {
          object.id = crypto.randomUUID();
          idsChanged = true;
        }
        ids.add(object.id);
      }
      const page = pagesRef.current.find((p) => p.id === activeRef.current);
      if (page)
        recordTiming(
          projectIdRef.current,
          page,
          c.getObjects(),
          !!histories.current[page.id] && addHistory && !replay,
        );
      const json = snapshot();
      if (!json) return;
      const objects = json.objects as SerializedObject[];
      const h = histories.current[activeRef.current];
      let changed = idsChanged || !!replay;
      if (!h) histories.current[activeRef.current] = new ObjectHistory(objects);
      else if (replay) h.advance(replay, objects);
      else if (addHistory) {
        changed = h.record(objects);
        if (changed) {
          recentDeletion.current = false;
          restoredDeletion.current = null;
        }
      } else changed = !h.matches(objects);
      pageViews.current[activeRef.current] = [...c.viewportTransform];
      if (changed) {
        const updatedAt = Date.now();
        pagesRef.current = pagesRef.current.map((p) =>
          p.id === activeRef.current
            ? { ...p, json, ...(h ? { updatedAt } : {}) }
            : p,
        );
        setPages(pagesRef.current);
      }
      syncSelection();
      syncHistory();
      persist(changed && !!h);
    },
    [
      canvas,
      restoring,
      pagesRef,
      recordTiming,
      projectIdRef,
      histories,
      snapshot,
      activeRef,
      pageViews,
      syncSelection,
      syncHistory,
      persist,
      recentDeletion,
      restoredDeletion,
      setPages,
    ],
  );

  const reorderPage = useCallback(
    (id: string, to: number) => {
      const h = histories.current[activeRef.current];
      if (busy.current || !h) return;
      const pages = pagesRef.current;
      const next = moveSheet(pages, id, to);
      if (next === pages) return;
      h.recordMove({ id, from: pages.findIndex((page) => page.id === id), to });
      pagesRef.current = next;
      setPages(next);
      recentDeletion.current = false;
      restoredDeletion.current = null;
      syncHistory();
      persist();
    },
    [
      histories,
      activeRef,
      busy,
      pagesRef,
      setPages,
      recentDeletion,
      restoredDeletion,
      syncHistory,
      persist,
    ],
  );

  const restore = useCallback(
    async (direction: -1 | 1) => {
      const c = canvas.current,
        h = histories.current[activeRef.current];
      if (!c || !h || busy.current) return;
      const move = h.peekMove(direction);
      if (move) {
        const next = moveSheet(
          pagesRef.current,
          move.id,
          direction === -1 ? move.from : move.to,
        );
        pagesRef.current = next;
        setPages(next);
        h.advance(direction);
        syncHistory();
        persist();
        return;
      }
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
        notify(t("Could not restore this step."));
      } finally {
        restoring.current = false;
        busy.current = false;
        configure();
      }
    },
    [
      canvas,
      histories,
      activeRef,
      busy,
      restoring,
      configure,
      pagesRef,
      setPages,
      syncHistory,
      persist,
      commit,
      notify,
    ],
  );
  return { commit, syncHistory, restore, historyState, reorderPage };
}
