import { useCallback, useRef, useState } from "react";
import { Group, type FabricObject } from "fabric";
import { localRead, localWrite } from "./useAppearance";
import type { DrawingTiming, ReplayInk } from "./replayTimeline";
import type { DrawingPage } from "./project";

declare module "fabric" {
  interface FabricObject {
    timing?: DrawingTiming;
  }
  interface SerializedObjectProps {
    timing?: DrawingTiming;
  }
}

const strokes = new WeakMap<
  FabricObject,
  { start: number; duration: number; ink?: ReplayInk }
>();
export function finishStroke(
  object: FabricObject,
  start: number,
  ink?: ReplayInk,
) {
  strokes.set(object, {
    start,
    duration: Math.max(1, Math.round(performance.now() - start)),
    ink,
  });
}

type Node = { id?: string; timing?: DrawingTiming; objects?: Node[] };
function walk(nodes: Node[], visit: (node: Node) => void) {
  for (const node of nodes) {
    visit(node);
    if (node.objects) walk(node.objects, visit);
  }
}

export function useDrawingTiming() {
  const [enabled, setEnabled] = useState(
    () => localRead("drawit.recordTiming") !== "false",
  );
  const recording = useRef(enabled);
  const clock = useRef({ sheet: "", start: 0 });
  const record = useCallback(
    (
      book: string,
      page: DrawingPage,
      objects: FabricObject[],
      adding: boolean,
    ) => {
      const sheet = book + ":" + page.id;
      const previous: Node[] = page.json?.objects ?? [];
      if (clock.current.sheet !== sheet) {
        let elapsed = 0;
        walk(previous, ({ timing }) => {
          if (timing && Number.isFinite(timing.at))
            elapsed = Math.max(elapsed, timing.at + (timing.duration || 0));
        });
        clock.current = { sheet, start: performance.now() - elapsed };
      }
      if (!adding) return;
      const known = new Set<string>();
      walk(previous, (o) => {
        if (o.id) known.add(o.id);
      });
      function clearCopiedTiming(child: FabricObject) {
        if (child.id && known.has(child.id)) return;
        delete child.timing;
        if (child instanceof Group)
          child.getObjects().forEach(clearCopiedTiming);
      }
      for (const object of objects) {
        if (object.id && known.has(object.id)) continue;
        clearCopiedTiming(object);
        const stroke = strokes.get(object);
        strokes.delete(object);
        if (recording.current) {
          const at = Math.max(
            0,
            Math.round(
              (stroke?.start ?? performance.now()) - clock.current.start,
            ),
          );
          object.timing = stroke
            ? {
                at,
                duration: stroke.duration,
                ...(stroke.ink && { ink: stroke.ink }),
              }
            : { at };
        }
      }
    },
    [],
  );
  return {
    enabled,
    record,
    change(value: boolean) {
      recording.current = value;
      setEnabled(value);
      localWrite("drawit.recordTiming", String(value));
    },
  };
}
