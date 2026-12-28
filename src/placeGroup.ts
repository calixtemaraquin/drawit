import { Point, type Group } from "fabric";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";

type Drawing = Pick<
  DrawingSession & DrawingTools & DrawingHistory,
  "canvas" | "toolRef" | "setTool" | "configure" | "commit"
>;

// Inserts an equation or a figure, or swaps it for `target` where it stands.
export function placeGroup(
  { canvas, toolRef, setTool, configure, commit }: Drawing,
  group: Group,
  point?: { x: number; y: number },
  target?: Group,
  resize = 1,
) {
  const c = canvas.current;
  if (!c) return;
  if (target && c.getObjects().includes(target)) {
    group.set({
      angle: target.angle,
      scaleX: target.scaleX * resize,
      scaleY: target.scaleY * resize,
      flipX: target.flipX,
      flipY: target.flipY,
      id: target.id,
    });
    // A figure keeps its center; an equation keeps its start, like a text.
    const [x, y] = group.solid
      ? (["center", "center"] as const)
      : (["left", "top"] as const);
    group.setPositionByOrigin(target.getPointByOrigin(x, y), x, y);
    c.remove(target);
  } else {
    const center = point ? new Point(point) : c.getVpCenter();
    group.setPositionByOrigin(center, "center", "center");
  }
  c.add(group);
  toolRef.current = "select";
  setTool("select");
  configure();
  c.setActiveObject(group);
  c.requestRenderAll();
  commit();
}
