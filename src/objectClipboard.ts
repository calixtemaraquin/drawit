type ObjectNode = { id?: string; objects?: ObjectNode[] };

export function renewObjectIds<T extends ObjectNode>(
  objects: T[],
  nextId: () => string,
): T[] {
  const clones = structuredClone(objects);
  function renew(object: ObjectNode) {
    object.id = nextId();
    object.objects?.forEach(renew);
  }
  clones.forEach(renew);
  return clones;
}

type Box = { left: number; top: number; width: number; height: number };

export function clipboardCenter(boxes: Box[]) {
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.left + box.width));
  const bottom = Math.max(...boxes.map((box) => box.top + box.height));
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
}
