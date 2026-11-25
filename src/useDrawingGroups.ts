import { useCallback } from "react";
import { groupSelection, ungroupSelection } from "./grouping";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";

export function useDrawingGroups({
  canvas,
  busy,
  toolRef,
  commit,
}: DrawingSession & DrawingTools & DrawingHistory) {
  const changeGroup = useCallback(
    (ungroup = false) => {
      const c = canvas.current;
      if (!c || busy.current || toolRef.current !== "select") return;
      if ((ungroup ? ungroupSelection : groupSelection)(c)) {
        c.requestRenderAll();
        commit();
      }
    },
    [busy, canvas, commit, toolRef],
  );
  return { changeGroup };
}
