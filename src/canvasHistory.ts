import { util, type Canvas, type FabricObject } from "fabric";
import type { ObjectChange } from "./history";

export type SerializedObject = ReturnType<
  Canvas["toObject"]
>["objects"][number] & { id: string };

export async function applyObjectChanges(
  canvas: Canvas,
  changes: readonly ObjectChange<SerializedObject>[],
  direction: -1 | 1,
) {
  const existing = new Map(
    canvas.getObjects().map((object) => [object.id, object]),
  );
  const placements = changes
    .map((change) => {
      const target = direction === -1 ? change.before : change.after;
      return { target, change };
    })
    .filter(({ target }) => target !== undefined)
    .sort((a, b) => a.target!.index - b.target!.index);
  const replacements = placements.filter(
    ({ change }) => change.updated || !existing.has(change.id),
  );
  const restored = await util.enlivenObjects<FabricObject>(
    replacements.map(({ target }) => target!.value),
  );
  replacements.forEach(({ change }, index) =>
    existing.set(change.id, restored[index]),
  );
  const changed = new Set(changes.map(({ id }) => id));
  const renderOnAddRemove = canvas.renderOnAddRemove;
  canvas.renderOnAddRemove = false;
  try {
    canvas.discardActiveObject();
    canvas.remove(
      ...canvas.getObjects().filter((object) => changed.has(object.id!)),
    );
    for (const { target, change } of placements)
      canvas.insertAt(target!.index, existing.get(change.id)!);
  } finally {
    canvas.renderOnAddRemove = renderOnAddRemove;
  }
}
