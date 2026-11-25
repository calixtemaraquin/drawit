import type { Canvas, Point } from "fabric";
import {
  canStartPointer,
  isActivePointer,
  penEraserPressed,
  pinchView,
} from "./pointerGestures";

type Options = {
  busy: () => boolean;
  cancelDrawing: () => void;
  setTemporaryEraser: (enabled: boolean) => void;
  viewChanged: () => void;
};

export function isPdfTextTarget(
  target: EventTarget | null,
  stage: Element | null,
) {
  return (
    target instanceof Element &&
    stage?.contains(target) &&
    !!target.closest(".pdf-text-selection")
  );
}

export function attachCanvasPointers(canvas: Canvas, options: Options) {
  const element = canvas.upperCanvasEl;
  const document = element.ownerDocument;
  const listeners = new AbortController();
  const capture = { capture: true, signal: listeners.signal };
  const touches = new Map<number, Point>();
  const textTouches = new Set<number>();
  let active: PointerEvent | undefined;
  let touchLocked = false;
  let penSeen = false;
  let penErasing = false;
  let pinch:
    { pair: [Point, Point]; zoom: number; x: number; y: number } | undefined;

  function block(event: PointerEvent) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function leftButton(type: "pointerup" | "pointerdown", event: PointerEvent) {
    return new PointerEvent(type, {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      isPrimary: true,
      clientX: event.clientX,
      clientY: event.clientY,
      pressure: event.pressure,
      button: 0,
      buttons: event.buttons,
    });
  }

  function finishActive(event: PointerEvent) {
    active = undefined;
    canvas._onMouseUp(leftButton("pointerup", event));
    if (penErasing) {
      penErasing = false;
      options.setTemporaryEraser(false);
    }
  }

  function cancelActive() {
    if (!active) return;
    options.cancelDrawing();
    finishActive(active);
  }

  function startEraser(event: PointerEvent) {
    penErasing = true;
    options.setTemporaryEraser(true);
    active = event;
    canvas._onMouseDown(leftButton("pointerdown", event));
    block(event);
  }

  function touchPair(): [Point, Point] | undefined {
    const [first, second] = touches.values();
    return first && second ? [first, second] : undefined;
  }

  function startPinch() {
    const pair = touchPair();
    const [zoom, , , , x, y] = canvas.viewportTransform;
    pinch = pair ? { pair, zoom, x, y } : undefined;
  }

  function detectPen(event: PointerEvent) {
    if (penSeen || event.pointerType !== "pen") return;
    penSeen = true;
    if (active?.pointerType === "touch") cancelActive();
  }

  function down(event: PointerEvent) {
    detectPen(event);
    const text = isPdfTextTarget(
      event.target,
      element.closest(".sheet-surface"),
    );
    if (event.target !== element && !text) return;
    if (event.pointerType === "touch") {
      touches.set(event.pointerId, canvas.getViewportPoint(event));
      if (text) textTouches.add(event.pointerId);
      if (touches.size === 2) {
        touchLocked = true;
        cancelActive();
        if (textTouches.size) document.getSelection()?.removeAllRanges();
        startPinch();
      }
    }
    if (text && !touchLocked && !options.busy()) return;
    if (
      options.busy() ||
      touches.size >= 2 ||
      !canStartPointer(active, event, touchLocked, penSeen)
    ) {
      block(event);
      return;
    }
    active = event;
    if (penEraserPressed(event)) startEraser(event);
  }

  function move(event: PointerEvent) {
    detectPen(event);
    if (touches.has(event.pointerId)) {
      touches.set(event.pointerId, canvas.getViewportPoint(event));
      const pair = touchPair();
      if (pair && pinch && !options.busy()) {
        const { zoom, x, y } = pinchView(pinch, pinch.pair, pair);
        canvas.setViewportTransform([zoom, 0, 0, zoom, x, y]);
        options.viewChanged();
      }
      if (touchLocked || (penSeen && !textTouches.has(event.pointerId)))
        block(event);
    }
    if (active && !isActivePointer(active, event)) block(event);
    if (!isActivePointer(active, event)) return;
    if (penErasing && !penEraserPressed(event)) {
      finishActive(event);
      block(event);
    } else if (!penErasing && penEraserPressed(event)) {
      cancelActive();
      startEraser(event);
    }
  }

  function end(event: PointerEvent) {
    const wasTouch = touches.delete(event.pointerId);
    const wasText = textTouches.delete(event.pointerId);
    if (isActivePointer(active, event)) {
      if (event.type === "pointercancel") {
        cancelActive();
        block(event);
      } else if (penErasing) {
        finishActive(event);
        block(event);
      } else active = undefined;
    } else if (
      active ||
      (wasTouch && (!wasText || touchLocked)) ||
      event.target === element
    )
      block(event);
    if (wasTouch) {
      if (touchLocked) startPinch();
      if (!touches.size) touchLocked = false;
    }
  }

  function reset() {
    cancelActive();
    touches.clear();
    textTouches.clear();
    touchLocked = false;
    pinch = undefined;
  }

  document.addEventListener("pointerover", detectPen, capture);
  document.addEventListener("pointerdown", down, capture);
  document.addEventListener("pointermove", move, capture);
  document.addEventListener("pointerup", end, capture);
  document.addEventListener("pointercancel", end, capture);
  document.defaultView?.addEventListener("blur", reset, {
    signal: listeners.signal,
  });
  return {
    active: () => !!active || !!touches.size,
    dispose: () => {
      listeners.abort();
      reset();
    },
  };
}
