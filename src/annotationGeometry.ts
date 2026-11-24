export type Coordinate = { x: number; y: number };
export type LineHeads = "none" | "arrow" | "double";
export type LineStyle = "solid" | "dotted" | "dashed";
export type LineOptions = {
  heads: LineHeads;
  style: LineStyle;
  width: number;
  color: string;
};

export function lineGeometry(
  start: Coordinate,
  end: Coordinate,
  lock: boolean,
  options: LineOptions,
) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  const step = Math.PI / 12;
  let angle = Math.atan2(dy, dx);
  if (lock) angle = Math.round(angle / step) * step;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const point = lock
    ? { x: start.x + length * ux, y: start.y + length * uy }
    : end;
  const depth = Math.min(length / 3, Math.max(9, options.width * 3));
  const half = depth * 0.47;
  function tip(vertex: Coordinate, sign: 1 | -1) {
    const x = vertex.x - depth * ux * sign;
    const y = vertex.y - depth * uy * sign;
    return [
      vertex,
      { x: x - half * uy, y: y + half * ux },
      { x: x + half * uy, y: y - half * ux },
    ];
  }
  const tips = options.heads === "none" ? [] : [tip(point, 1)];
  if (options.heads === "double") tips.push(tip(start, -1));
  const dash =
    options.style === "solid"
      ? []
      : options.style === "dotted"
        ? [0.01, options.width * 2.4]
        : [options.width * 3.5, options.width * 2.1];
  return {
    end: point,
    tips,
    dash,
    length,
    cap: options.style === "dotted" ? ("round" as const) : ("butt" as const),
  };
}

const pdfStampGlyph =
  /^[\u0020-\u007e\u00a0-\u00ffŒœŠšŸŽžƒˆ˜–—‘’‚“”„†‡•…‰‹›€™]$/u;

export function unsupportedStampCharacters(value: string) {
  return [
    ...new Set(
      [...value].filter((character) => !pdfStampGlyph.test(character)),
    ),
  ];
}

export function vectorStampText(value: string) {
  return unsupportedStampCharacters(value).length === 0;
}

export function simpleText(value: string) {
  return value.normalize("NFC").trim().replace(/\s+/g, " ").slice(0, 60);
}
