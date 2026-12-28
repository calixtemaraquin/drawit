import {
  BaseBrush,
  config,
  FabricObject,
  Line,
  Path,
  type Point,
  Rect,
  type Canvas,
  type TEvent,
} from "fabric";
import { finishStroke } from "./drawingTiming";
import { eraseGesture, type EraserMode } from "./eraser";
import type { Follow } from "./geometry";
import { recognizeShape, strokePath, type InkPoint } from "./strokes";
import { t } from "./i18n";

config.configure({ minCacheSideLimit: 48 });

export class InkBrush extends BaseBrush {
  smoothing = 0.3;
  assist = false;
  marker = false;
  erasing = false;
  eraserMode: EraserMode = "partial";
  snapText?: (
    points: InkPoint[],
    width: number,
    color: string,
  ) => Rect[] | undefined;
  // The ruler or the compass a stroke starts along, if any.
  edge?: (start: Point) => Follow | undefined;
  onComplete: () => void = () => {};
  onRecognized: (label: string) => void = () => {};
  private points: InkPoint[] = [];
  private follow?: Follow;
  private started = 0;
  private pen = false;
  private frame = 0;
  private drawing = false;
  private previewedPoints = 0;

  constructor(canvas: Canvas) {
    super(canvas);
  }

  onMouseDown(pointer: Point, { e }: TEvent) {
    if (!this.canvas._isMainEvent(e)) return;
    this.cancel();
    this.drawing = true;
    this.started = performance.now();
    this.pen = "pointerType" in e && e.pointerType === "pen";
    this.follow = this.erasing ? undefined : this.edge?.(pointer);
    this.points = [];
    this.points = this.sample(pointer, e);
    this.previewedPoints = 0;
    this._render();
  }

  onMouseMove(pointer: Point, { e }: TEvent) {
    if (!this.drawing || !this.canvas._isMainEvent(e)) return;
    const events =
      "getCoalescedEvents" in e ? (e as PointerEvent).getCoalescedEvents() : [];
    if (events.length > 1) {
      for (const sample of events)
        this.append(this.canvas.getScenePoint(sample), sample);
    } else this.append(pointer, e);
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this._render();
      });
  }

  onMouseUp({ e }: TEvent) {
    if (!this.canvas._isMainEvent(e)) return true;
    if (!this.drawing) return false;
    this.append(this.canvas.getScenePoint(e), e);
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.erasing) this._render();
    this.drawing = false;
    this.canvas.clearContext(this.canvas.contextTop);
    if (this.erasing) {
      const changed = eraseGesture(
        this.canvas,
        strokePath(this.points, this.width, 0, this.pen, true, true),
        this.eraserMode,
      );
      if (changed) {
        this.canvas.requestRenderAll();
        this.onComplete();
      }
    } else {
      const snapped =
        this.marker && !this.follow
          ? this.snapText?.(this.points, this.width, this.color)
          : undefined;
      if (snapped?.length) {
        snapped.forEach((object) => finishStroke(object, this.started));
        this.canvas.add(...snapped);
        this.onComplete();
        return false;
      }
      const recognized =
        this.assist && !this.uniform
          ? recognizeShape(this.points, this.canvas.getZoom())
          : null;
      const style = {
        stroke: this.color,
        strokeWidth: this.width,
        fill: "transparent",
        strokeLineCap: "round" as const,
        strokeLineJoin: "round" as const,
      };
      let object: FabricObject;
      if (recognized?.kind === "line") {
        object = new Line(
          [
            recognized.start.x,
            recognized.start.y,
            recognized.end.x,
            recognized.end.y,
          ],
          style,
        );
        object.label = t("Line straightened");
      } else if (recognized?.kind === "rectangle") {
        object = new Rect({
          ...style,
          left: recognized.x,
          top: recognized.y,
          width: recognized.width,
          height: recognized.height,
          rx: 2,
          ry: 2,
        });
        object.label = t("Rectangle straightened");
      } else {
        const path = strokePath(
          this.points,
          this.width,
          this.smoothing,
          this.pen,
          true,
          this.uniform,
        );
        object = new Path(path, {
          fill: this.color,
          strokeWidth: 0,
          opacity: this.marker ? 0.3 : 1,
          objectCaching: true,
        });
        object.objectCaching =
          this.points.length >= 24 && object.width * object.height <= 250_000;
        object.label = this.marker
          ? t("Highlighter stroke")
          : t("Pencil stroke");
      }
      finishStroke(
        object,
        this.started,
        object instanceof Path
          ? {
              points: this.points,
              width: this.width,
              smoothing: this.smoothing,
              pen: this.pen,
              uniform: this.uniform,
            }
          : undefined,
      );
      object.selectable = false;
      this.canvas.add(object);
      if (recognized)
        this.onRecognized(
          recognized.kind === "line"
            ? t("Line straightened")
            : t("Rectangle straightened"),
        );
      this.canvas.requestRenderAll();
      this.onComplete();
    }
    return false;
  }

  // A line drawn along a ruler has the same width all the way.
  private get uniform() {
    return this.marker || !!this.follow;
  }

  private sample(p: Point, e: TEvent["e"]): InkPoint[] {
    const pressure =
      "pressure" in e && Number(e.pressure) > 0 ? Number(e.pressure) : 0.5;
    return (this.follow?.(p, this.points.at(-1)) ?? [p]).map(({ x, y }) => ({
      x,
      y,
      pressure,
    }));
  }

  private append(p: Point, e: TEvent["e"]) {
    const last = this.points.at(-1);
    const points = this.sample(p, e);
    const { x, y } = points.at(-1)!;
    if (
      !last ||
      Math.hypot(x - last.x, y - last.y) * this.canvas.getZoom() >=
        (this.erasing ? 1 : 0.5)
    )
      this.points.push(...points);
  }

  _render() {
    if (!this.points.length) return;
    if (this.erasing) {
      this.previewEraser();
      return;
    }
    const path = strokePath(
      this.points,
      this.width,
      this.erasing ? 0 : this.smoothing,
      this.pen,
      !this.drawing,
      this.erasing || this.uniform,
    );
    const ctx = this.canvas.contextTop;
    this.canvas.clearContext(ctx);
    this._saveAndTransform(ctx);
    ctx.globalAlpha = this.marker ? 0.3 : 1;
    ctx.fillStyle = this.color;
    ctx.fill(new Path2D(path));
    ctx.restore();
  }

  private previewEraser() {
    const ctx = this.canvas.contextTop;
    const start = Math.max(0, this.previewedPoints - 1);
    const points = this.points.slice(start);
    if (!points.length) return;
    this._saveAndTransform(ctx);
    ctx.strokeStyle = "#89aef0";
    ctx.fillStyle = "#89aef0";
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = this.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (this.previewedPoints === 0) {
      ctx.beginPath();
      ctx.arc(points[0].x, points[0].y, this.width / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++)
        ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
    }
    ctx.restore();
    this.previewedPoints = this.points.length;
  }

  cancel() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.drawing = false;
    this.previewedPoints = 0;
    this.canvas.clearContext(this.canvas.contextTop);
  }
}
