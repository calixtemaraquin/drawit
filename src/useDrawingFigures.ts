import { useCallback } from "react";
import { Group, type FabricObject, type TPointerEventInfo } from "fabric";
import { placeGroup } from "./placeGroup";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";

function figureOf(object: FabricObject | null | undefined) {
  return object instanceof Group &&
    (object.solid || object.code) &&
    !object.locked
    ? object
    : undefined;
}

// Solids, surfaces and listings: inserted, replaced in place, and reopened on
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
      // Built by the window that draws figures, which loads when it opens.
      build: (color: string) => Group,
      point?: { x: number; y: number },
      target?: Group,
    ) => {
      const c = canvas.current;
      if (!c || busy.current) return false;
      const color =
        (target?.getObjects().find((part) => typeof part.stroke === "string")
          ?.stroke as string | undefined) ?? colorRef.current;
      placeGroup(
        { canvas, toolRef, setTool, configure, commit },
        build(color),
        point,
        target,
      );
      return true;
    },
    [canvas, busy, colorRef, toolRef, setTool, configure, commit],
  );

  const selectedFigure = useCallback(
    () => figureOf(canvas.current?.getActiveObject()),
    [canvas],
  );

  const watchFigureEdits = useCallback(
    (open: (target: Group) => void) => {
      const c = canvas.current;
      if (!c) return () => {};
      const handler = (event: TPointerEventInfo) => {
        const object = figureOf(event.target);
        if (object && !busy.current) open(object);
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
