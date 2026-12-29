import {
  ActiveSelection,
  Intersection,
  type Canvas,
  type Point,
  type TEvent,
} from "fabric";
import { insideLasso } from "./lassoGeometry";

export type SelectionMode = "rectangle" | "lasso" | "tap";

export function attachLasso(canvas: Canvas, enabled: () => boolean) {
  let points: Point[] | undefined;
  let frame = 0;

  function cancel() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (points) canvas.clearContext(canvas.contextTop);
    points = undefined;
  }

  function append(e: TEvent["e"]) {
    if (!points) return;
    const point = canvas.getScenePoint(e);
    if (point.distanceFrom(points[points.length - 1]) * canvas.getZoom() >= 2)
      points.push(point);
  }

  const release = canvas.on({
    "mouse:down": ({ e, target }) => {
      if (enabled() && !target && (!("button" in e) || e.button === 0)) {
        points = [canvas.getScenePoint(e)];
        canvas.upperCanvasEl.focus({ preventScroll: true });
      }
    },
    "mouse:move": ({ e }) => {
      if (!points) return;
      append(e);
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!points) return;
        const ctx = canvas.contextTop;
        canvas.clearContext(ctx);
        const viewport = points.map((point) =>
          point.transform(canvas.viewportTransform),
        );
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(viewport[0].x, viewport[0].y);
        for (const point of viewport.slice(1)) ctx.lineTo(point.x, point.y);
        ctx.closePath();
        ctx.fillStyle = "#526fde18";
        ctx.fill();
        ctx.strokeStyle = "#526fde";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 3]);
        ctx.stroke();
        ctx.restore();
      });
    },
    "mouse:up": ({ e }) => {
      append(e);
      const polygon = points;
      cancel();
      if (!enabled() || !polygon || polygon.length < 3) return;
      const selected = canvas.getObjects().filter((object) => {
        if (!object.visible || !object.selectable || !object.evented)
          return false;
        const corners = object.getCoords();
        return (
          corners.some((point) => insideLasso(point, polygon)) ||
          polygon.some((point) => insideLasso(point, corners)) ||
          Intersection.intersectPolygonPolygon(polygon, corners).points.length >
            0
        );
      });
      if (selected.length > 1)
        canvas.setActiveObject(new ActiveSelection(selected, { canvas }), e);
      else if (selected.length) canvas.setActiveObject(selected[0], e);
      canvas.requestRenderAll();
    },
  });

  return { cancel, release };
}
