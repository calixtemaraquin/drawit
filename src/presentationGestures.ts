export type PresentationTool = "laser" | "ink";
export type Position = { x: number; y: number };

export function slideSwipe(from: Position, to: Position) {
  const dx = to.x - from.x;
  return Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(to.y - from.y) * 1.5
    ? dx < 0
      ? 1
      : -1
    : 0;
}

export function inkOpacity(now: number, expires: number, reduced: boolean) {
  if (now >= expires) return 0;
  return reduced ? 1 : Math.min(1, (expires - now) / 230);
}

export function inkLifetime(value: number) {
  return Number.isFinite(value) && value >= 1 && value <= 5
    ? Math.round(value)
    : 2;
}
