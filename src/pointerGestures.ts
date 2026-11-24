type Point = { x: number; y: number };
type TouchPair = readonly [Point, Point];
type View = { zoom: number; x: number; y: number };
export type Pointer = {
  pointerId: number;
  pointerType: string;
  isPrimary: boolean;
};

export function canStartPointer(
  active: Pointer | undefined,
  event: Pointer,
  touchLocked: boolean,
  penSeen = false,
) {
  return (
    !active &&
    event.isPrimary &&
    !(event.pointerType === "touch" && (touchLocked || penSeen))
  );
}

export function isActivePointer(active: Pointer | undefined, event: Pointer) {
  return (
    active?.pointerId === event.pointerId &&
    active.pointerType === event.pointerType
  );
}

export function penEraserPressed(
  event: Pick<PointerEvent, "pointerType" | "buttons">,
) {
  return event.pointerType === "pen" && (event.buttons & (32 | 2)) !== 0;
}

function midpoint([a, b]: TouchPair) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function distance([a, b]: TouchPair) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function pinchView(view: View, from: TouchPair, to: TouchPair): View {
  const start = midpoint(from);
  const end = midpoint(to);
  const zoom = Math.max(
    0.1,
    Math.min(4, (view.zoom * distance(to)) / Math.max(1, distance(from))),
  );
  const scale = zoom / view.zoom;
  return {
    zoom,
    x: end.x - (start.x - view.x) * scale,
    y: end.y - (start.y - view.y) * scale,
  };
}
