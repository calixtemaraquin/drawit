import { useCallback } from "react";
import { Group, type FabricObject, type TPointerEventInfo } from "fabric";
import { figureGroup, type FigureSettings } from "./solidObjects";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";

export type FigureTarget = { settings: FigureSettings; object: Group };

function figureOf(object: FabricObject | null | undefined) {
  return object instanceof Group && object.solid ? object : undefined;
}

// Solids and surfaces: inserted, replaced in place, and reopened on
// double-click like equations.
export function useDrawingFigures({
  canvas,
  busy,
  colorRef,
  toolRef,
  setTool,
  configure,
  commit,
}: DrawingSession & DrawingTools & DrawingHistory) {
  const placeFigure = useCallback(
    (
      settings: FigureSettings,
      point?: { x: number; y: number },
      target?: Group,
    ) => {
      const c = canvas.current;
      if (!c || busy.current) return false;
      const color =
        (target?.getObjects().find((part) => typeof part.stroke === "string")
          ?.stroke as string | undefined) ?? colorRef.current;
      const figure = figureGroup(settings, color);
      if (target && c.getObjects().includes(target)) {
        figure.set({
          angle: target.angle,
          scaleX: target.scaleX,
          scaleY: target.scaleY,
          id: target.id,
        });
        figure.set({
          left:
            target.left +
            (target.getScaledWidth() - figure.getScaledWidth()) / 2,
          top:
            target.top +
            (target.getScaledHeight() - figure.getScaledHeight()) / 2,
        });
        c.remove(target);
      } else {
        const center = point ?? c.getVpCenter();
        figure.set({
          left: center.x - figure.getScaledWidth() / 2,
          top: center.y - figure.getScaledHeight() / 2,
        });
      }
      c.add(figure);
      toolRef.current = "select";
      setTool("select");
      configure();
      c.setActiveObject(figure);
      c.requestRenderAll();
      commit();
      return true;
    },
    [canvas, busy, colorRef, toolRef, setTool, configure, commit],
  );

  const selectedFigure = useCallback((): FigureTarget | undefined => {
    const object = figureOf(canvas.current?.getActiveObject());
    return object ? { settings: object.solid!, object } : undefined;
  }, [canvas]);

  const watchFigureEdits = useCallback(
    (open: (target: FigureTarget) => void) => {
      const c = canvas.current;
      if (!c) return () => {};
      const handler = (event: TPointerEventInfo) => {
        const object = figureOf(event.target);
        if (object && !busy.current) open({ settings: object.solid!, object });
      };
      c.on("mouse:dblclick", handler);
      return () => {
        c.off("mouse:dblclick", handler);
      };
    },
    [canvas, busy],
  );

  return { placeFigure, selectedFigure, watchFigureEdits };
}
