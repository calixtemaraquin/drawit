import { type Canvas, type FabricObject, type TEvent } from "fabric";
import {
  annotationTools,
  createCheck,
  createLine,
  createMask,
  createStamp,
  showTapPart,
  tapPart,
} from "./annotations";
import {
  lineGeometry,
  simpleText,
  vectorStampText,
  type Coordinate,
} from "./annotationGeometry";
import type { DrawingAnnotations } from "./useDrawingAnnotations";
import type { DrawingTools } from "./useDrawingTools";

export function attachAnnotationGestures(
  canvas: Canvas,
  controls: React.RefObject<DrawingAnnotations>,
  activeTool: DrawingTools["activeTool"],
  color: () => string,
  blocked: () => boolean,
  commit: () => void,
  snapPoint: (value: Coordinate) => Coordinate,
) {
  type Gesture = {
    tool: ReturnType<typeof activeTool>;
    start: Coordinate;
    target?: FabricObject;
  };
  let gesture: Gesture | undefined;
  // A line whose first end was tapped, waiting for the other one.
  let begun: Gesture | undefined;

  function cancel() {
    const current = gesture ?? begun;
    if (current && ["line", "arrow", "mask"].includes(current.tool))
      canvas.clearContext(canvas.contextTop);
    gesture = begun = undefined;
  }

  function drawPreview(event: TEvent["e"]) {
    if (begun && begun.tool !== activeTool()) cancel();
    const current = gesture ?? begun;
    if (gesture?.tool === "mask") {
      const { x, y } = gesture.start;
      const end = canvas.getScenePoint(event);
      const ctx = canvas.contextTop;
      canvas.clearContext(ctx);
      ctx.save();
      ctx.transform(...canvas.viewportTransform);
      ctx.fillStyle = "#dfe3ecb3";
      ctx.fillRect(x, y, end.x - x, end.y - y);
      ctx.restore();
      return;
    }
    if (!current || (current.tool !== "line" && current.tool !== "arrow"))
      return;
    const { tool } = current;
    const start = snapPoint(current.start);
    const options = controls.current.lineOptions(tool);
    const geometry = lineGeometry(
      start,
      snapPoint(canvas.getScenePoint(event)),
      event.shiftKey,
      options,
    );
    const ctx = canvas.contextTop;
    canvas.clearContext(ctx);
    ctx.save();
    ctx.transform(...canvas.viewportTransform);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(geometry.end.x, geometry.end.y);
    ctx.strokeStyle = options.color;
    ctx.lineWidth = options.width;
    ctx.lineCap = geometry.cap;
    ctx.setLineDash(geometry.dash);
    ctx.stroke();
    ctx.fillStyle = options.color;
    for (const [tip, left, right] of geometry.tips) {
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.lineTo(left.x, left.y);
      ctx.lineTo(right.x, right.y);
      ctx.fill();
    }
    ctx.restore();
  }

  const release = canvas.on({
    "mouse:down": ({ e, target }) => {
      const first = begun;
      cancel();
      const tool = activeTool();
      if (blocked() || ("button" in e && e.button !== 0)) return;
      if (
        tool === "select"
          ? !target?.annotationKind
          : !annotationTools.some((kind) => kind === tool)
      )
        return;
      gesture =
        first?.tool === tool
          ? first
          : { tool, start: canvas.getScenePoint(e), target };
      if (gesture === first) drawPreview(e);
    },
    "mouse:move": ({ e }) => drawPreview(e),
    // Another sheet: its line does not start on this one.
    "canvas:cleared": cancel,
    "mouse:up": ({ e }) => {
      const current = gesture;
      cancel();
      if (!current || blocked()) return;
      const { start, target, tool } = current;
      const point = canvas.getScenePoint(e);
      const d = controls.current;
      const distance =
        Math.hypot(point.x - start.x, point.y - start.y) * canvas.getZoom();
      if (tool === "line" || tool === "arrow") {
        if (distance < 3) {
          begun = current;
          drawPreview(e);
          return;
        }
        const item = createLine(
          tool,
          snapPoint(start),
          snapPoint(point),
          e.shiftKey,
          d.lineOptions(tool),
        );
        if (item) d.place(item);
        return;
      }
      if (distance > 5) {
        if (tool === "mask") d.place(createMask(start, point), true);
        return;
      }
      const part = tapPart(target);
      if (
        target &&
        part &&
        (tool === target.annotationKind || tool === "select")
      ) {
        showTapPart(target, !part.visible);
        canvas.requestRenderAll();
        commit();
      } else if (tool === "mask")
        d.place(
          createMask(
            { x: point.x - 100, y: point.y - 24 },
            { x: point.x + 100, y: point.y + 24 },
          ),
          true,
        );
      else if (
        target?.annotationKind === "note" &&
        (tool === "note" || tool === "select")
      ) {
        d.editNote(point, target);
      } else if (tool === "check")
        d.place(createCheck(point, color(), d.settings.current.cross));
      else if (tool === "stamp") {
        const text = simpleText(d.settings.current.stamp);
        if (text && vectorStampText(text))
          d.place(createStamp(snapPoint(point), text, color()));
      } else if (tool === "note") d.editNote(point);
      else if (tool === "signature") {
        if (d.settings.current.signature.length) d.insertSignature(point);
        else d.setSignatureOpen(true);
      }
    },
  });
  return { cancel, release };
}
