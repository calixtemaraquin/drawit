import { useCallback } from "react";
import { ActiveSelection, Point, type ModifiedEvent } from "fabric";
import { alignShift, around, type Edge } from "./alignObjects";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";

declare module "fabric" {
  interface FabricObject {
    locked?: boolean;
  }
  interface SerializedObjectProps {
    locked?: boolean;
  }
}

export function useDrawingArrange({
  canvas,
  busy,
  pagesRef,
  activeRef,
  configure,
  commit,
  syncSelection,
}: DrawingSession & DrawingTools & DrawingHistory) {
  // Several objects line up together, a single one with the sheet.
  const align = useCallback(
    (edge: Edge) => {
      const c = canvas.current;
      const page = pagesRef.current.find(({ id }) => id === activeRef.current);
      const objects = c?.getActiveObjects() ?? [];
      if (!c || !page || !objects.length || busy.current) return;
      // Out of the selection, objects are placed on the sheet again.
      c.discardActiveObject();
      const boxes = objects.map((object) => object.getBoundingRect());
      const frame =
        objects.length > 1
          ? around(boxes)
          : { left: 0, top: 0, width: page.width, height: page.height };
      objects.forEach((object, index) => {
        const { x, y } = alignShift(edge, boxes[index], frame);
        object.set({ left: object.left + x, top: object.top + y });
        object.setCoords();
      });
      c.setActiveObject(
        objects.length > 1
          ? new ActiveSelection(objects, { canvas: c })
          : objects[0],
      );
      c.requestRenderAll();
      commit();
    },
    [activeRef, busy, canvas, commit, pagesRef],
  );
  const toggleLock = useCallback(() => {
    const c = canvas.current;
    const objects = c?.getActiveObjects() ?? [];
    if (!c || !objects.length || busy.current) return;
    const locked = !objects.some((object) => object.locked);
    for (const object of objects) object.locked = locked;
    // Locked objects are only selected one by one.
    if (locked && objects.length > 1) c.discardActiveObject();
    configure();
    commit();
  }, [busy, canvas, commit, configure]);
  // Moves, turns or resizes the selection without a drag. While a key is held
  // nothing is saved: its release makes a single step to undo.
  const adjust = useCallback(
    ({ x = 0, y = 0, turn = 0, scale = 1 }, held = false) => {
      const c = canvas.current;
      const target = c?.getActiveObject();
      if (!c || !target || target.locked || busy.current) return;
      const center = target.getCenterPoint();
      target.set({
        angle: target.angle + turn,
        scaleX: target.scaleX * scale,
        scaleY: target.scaleY * scale,
      });
      target.setPositionByOrigin(
        new Point(center.x + x, center.y + y),
        "center",
        "center",
      );
      target.setCoords();
      c.requestRenderAll();
      if (held) syncSelection();
      // As after a drag of its handles.
      else c.fire("object:modified", { target } as ModifiedEvent);
    },
    [busy, canvas, syncSelection],
  );
  return { align, adjust, toggleLock };
}
