import { ActiveSelection, type Canvas, type Transform } from "fabric";
import { alignmentCoordinates, alignMovement, type Axis } from "./alignment";
import type { DrawingAlignment } from "./useDrawingAlignment";

export function attachAlignment(
  canvas: Canvas,
  alignment: Pick<DrawingAlignment, "liveOptions" | "x" | "y" | "getGuides">,
) {
  let gesture: Transform | undefined;
  let settings = alignment.liveOptions.current;
  let targets = alignmentCoordinates([], []);

  function show(axis: Axis, value: number | undefined) {
    const line = alignment[axis].current;
    if (!line) return;
    line.hidden = value === undefined;
    if (value !== undefined)
      line.style[axis === "x" ? "left" : "top"] =
        `${value * canvas.getZoom() + canvas.viewportTransform[axis === "x" ? 4 : 5]}px`;
  }

  function clear() {
    gesture = undefined;
    show("x", undefined);
    show("y", undefined);
  }

  const dispose = canvas.on({
    "object:moving": ({ target, transform }) => {
      const options = alignment.liveOptions.current;
      if (
        !options.smart &&
        !options.snap &&
        !gesture &&
        !alignment.getGuides().length
      )
        return;
      if (transform !== gesture || options !== settings) {
        gesture = transform;
        settings = options;
        const members =
          target instanceof ActiveSelection
            ? new Set(target.getObjects())
            : undefined;
        const otherBounds = options.smart
          ? canvas
              .getObjects()
              .filter(
                (object) =>
                  object !== target && object.visible && !members?.has(object),
              )
              .map((object) => object.getBoundingRect())
          : [];
        targets = alignmentCoordinates(otherBounds, alignment.getGuides());
      }
      target.setCoords();
      const { dx, dy, x, y } = alignMovement(
        target.getBoundingRect(),
        targets,
        canvas.getZoom(),
        options,
      );
      if (dx || dy) {
        target.set({ left: target.left + dx, top: target.top + dy });
        target.setCoords();
      }
      show("x", x);
      show("y", y);
    },
    "mouse:up": clear,
  });

  return { clear, dispose };
}
