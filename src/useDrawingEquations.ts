import { useCallback } from "react";
import { Group, type FabricObject, type TPointerEventInfo } from "fabric";
import { equationObject } from "./equations";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";

export type EquationTarget = { tex: string; size: number; object: Group };

function equationOf(object: FabricObject | null | undefined) {
  return object instanceof Group && typeof object.latex === "string"
    ? object
    : undefined;
}

export function useDrawingEquations({
  canvas,
  busy,
  colorRef,
  toolRef,
  setTool,
  configure,
  commit,
}: DrawingSession & DrawingTools & DrawingHistory) {
  // Inserts a new equation, or replaces `target` in place with the new text.
  const placeEquation = useCallback(
    async (
      tex: string,
      size: number,
      point?: { x: number; y: number },
      target?: Group,
    ) => {
      const c = canvas.current;
      if (!c || busy.current) return false;
      const color =
        (target?.getObjects()[0]?.fill as string | undefined) ??
        colorRef.current;
      const equation = await equationObject(tex, color, size);
      if (canvas.current !== c) return false;
      if (target && c.getObjects().includes(target)) {
        // Keep how the equation was stretched, on top of the chosen size.
        const resize = size / (target.equationSize ?? size);
        equation.set({
          left: target.left,
          top: target.top,
          angle: target.angle,
          scaleX: target.scaleX * resize,
          scaleY: target.scaleY * resize,
          flipX: target.flipX,
          flipY: target.flipY,
          id: target.id,
        });
        c.remove(target);
      } else {
        const center = point ?? c.getVpCenter();
        equation.set({
          left: center.x - equation.getScaledWidth() / 2,
          top: center.y - equation.getScaledHeight() / 2,
        });
      }
      c.add(equation);
      toolRef.current = "select";
      setTool("select");
      configure();
      c.setActiveObject(equation);
      c.requestRenderAll();
      commit();
      return true;
    },
    [canvas, busy, colorRef, toolRef, setTool, configure, commit],
  );

  const selectedEquation = useCallback((): EquationTarget | undefined => {
    const object = equationOf(canvas.current?.getActiveObject());
    return object
      ? {
          tex: object.latex!,
          size: object.equationSize ?? 40,
          object,
        }
      : undefined;
  }, [canvas]);

  // Calls `open` when an equation is double-clicked.
  const watchEquationEdits = useCallback(
    (open: (target: EquationTarget) => void) => {
      const c = canvas.current;
      if (!c) return () => {};
      const handler = (event: TPointerEventInfo) => {
        const object = equationOf(event.target);
        if (object && !busy.current)
          open({
            tex: object.latex!,
            size: object.equationSize ?? 40,
            object,
          });
      };
      c.on("mouse:dblclick", handler);
      return () => {
        c.off("mouse:dblclick", handler);
      };
    },
    [canvas, busy],
  );

  return { placeEquation, selectedEquation, watchEquationEdits };
}

export type DrawingEquations = ReturnType<typeof useDrawingEquations>;
