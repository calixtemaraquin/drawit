import {
  inkOpacity,
  slideSwipe,
  type PresentationTool,
  type Position,
} from "./presentationGestures";

type Mark = { points: Position[]; expires: number };
type Dot = Position & { time: number };

export function attachPresentationSurface(
  canvas: HTMLCanvasElement,
  options: () => { tool: PresentationTool; seconds: number },
  navigate: (direction: number) => void,
) {
  const ctx = canvas.getContext("2d")!;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const events = new AbortController();
  const listener = { signal: events.signal };
  let marks: Mark[] = [];
  let trail: Dot[] = [];
  let head: Position | undefined;
  let pointer:
    { id: number; start: Position; swipe: boolean; mark?: Mark } | undefined;
  let frame = 0;
  let timer = 0;
  function paint(now: number) {
    frame = 0;
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    const reduced = motion.matches;
    const trailMs = reduced ? 65 : 300;
    trail = trail.filter((dot) => now - dot.time < trailMs);
    marks = marks.filter((mark) => mark.expires > now);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    function line(
      points: Position[],
      width: number,
      color: string,
      opacity: number,
    ) {
      if (!points.length) return;
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = width;
      const first = points[0];
      ctx.beginPath();
      if (points.length === 1) {
        ctx.arc(first.x, first.y, width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(first.x, first.y);
        for (let i = 1; i < points.length; i++)
          ctx.lineTo(points[i].x, points[i].y);
        ctx.stroke();
      }
    }
    for (const mark of marks)
      line(mark.points, 4, "#ce3438", inkOpacity(now, mark.expires, reduced));
    for (let i = 1; i < trail.length; i++)
      line(
        [trail[i - 1], trail[i]],
        4,
        "#e12931",
        Math.min(1, 1 - (now - trail[i - 1].time) / trailMs),
      );
    if (head) {
      line([head], 14, "#fff", 0.92);
      line([head], 10, "#e31925", 1);
    }
    ctx.globalAlpha = 1;
    const expires = marks.reduce(
      (next, mark) => Math.min(next, mark.expires),
      Infinity,
    );
    if (trail.length || (!reduced && expires - now <= 230)) schedule();
    else if (Number.isFinite(expires))
      timer = window.setTimeout(
        schedule,
        Math.max(1, expires - now - (reduced ? 0 : 230)),
      );
  }
  function schedule() {
    clearTimeout(timer);
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function resetLaser() {
    head = undefined;
    trail = [];
    schedule();
  }
  function point(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function laser(p: Position) {
    head = p;
    trail.push({ ...p, time: performance.now() });
    schedule();
  }
  function finish(e: PointerEvent, cancelled: boolean) {
    if (pointer?.id !== e.pointerId) return;
    const end = point(e);
    const direction =
      !cancelled && pointer.swipe ? slideSwipe(pointer.start, end) : 0;
    if (pointer.mark) {
      if (cancelled || direction)
        marks = marks.filter((mark) => mark !== pointer?.mark);
      else {
        pointer.mark.points.push(end);
        pointer.mark.expires = performance.now() + options().seconds * 1000;
      }
    }
    pointer = undefined;
    if (e.pointerType === "touch" || cancelled) head = undefined;
    schedule();
    if (direction) navigate(direction);
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (pointer || e.button !== 0 || !e.isPrimary) return;
      const start = point(e);
      const laserMode = options().tool === "laser";
      const swipe =
        e.pointerType === "touch" &&
        (laserMode || start.x < 40 || start.x > canvas.clientWidth - 40);
      pointer = { id: e.pointerId, start, swipe };
      if (canvas.hasPointerCapture(e.pointerId) || e.isTrusted)
        canvas.setPointerCapture(e.pointerId);
      if (laserMode) laser(start);
      else {
        pointer.mark = { points: [start], expires: Infinity };
        marks.push(pointer.mark);
        schedule();
      }
    },
    listener,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!e.isPrimary || (pointer && pointer.id !== e.pointerId)) return;
      if (pointer?.mark) {
        const samples = e.getCoalescedEvents?.() ?? [];
        pointer.mark.points.push(
          ...(samples.length ? samples : [e]).map(point),
        );
        schedule();
      } else if (options().tool === "laser") laser(point(e));
    },
    listener,
  );
  canvas.addEventListener("pointerup", (e) => finish(e, false), listener);
  canvas.addEventListener("pointercancel", (e) => finish(e, true), listener);
  canvas.addEventListener(
    "lostpointercapture",
    (e) => finish(e, true),
    listener,
  );
  canvas.addEventListener(
    "pointerleave",
    () => {
      head = undefined;
      schedule();
    },
    listener,
  );
  const resize = new ResizeObserver(() => {
    const ratio = Math.min(2, devicePixelRatio);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    schedule();
  });
  resize.observe(canvas);
  return {
    resetLaser,
    dispose() {
      events.abort();
      resize.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    },
  };
}
