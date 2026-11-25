import { Group, Path, util, type FabricObject } from "fabric";
import type { DrawingPage } from "./project";
import { sheetScene } from "./sheetScene";
import {
  scheduleReplay,
  strokeDistances,
  strokePrefix,
} from "./replayTimeline";
import { strokePath } from "./strokes";

function members(objects: FabricObject[]): FabricObject[] {
  return objects
    .filter((object) => object.visible)
    .flatMap((object) =>
      object instanceof Group &&
      object.userGroup &&
      object.getObjects().some((child) => child.timing || child.userGroup)
        ? members(object.getObjects())
        : [object],
    );
}

export async function replayScene(page: DrawingPage, signal: AbortSignal) {
  const scene = await sheetScene(page, signal);
  const { entries, duration } = scheduleReplay(
    members(scene.canvas.getObjects()),
  );
  const tracks = entries.map((entry) => {
    const { object } = entry;
    const ink = object.timing?.ink;
    const path =
      object instanceof Path && Array.isArray(ink?.points) && ink.points.length
        ? object
        : undefined;
    return {
      ...entry,
      path,
      finalPath: path?.path,
      distances: path && ink ? strokeDistances(ink.points) : [],
      previous: -2,
    };
  });
  function draw(time: number) {
    for (const track of tracks) {
      const { object, start, duration, path, finalPath } = track;
      const fraction =
        time < start
          ? -1
          : duration
            ? Math.min(1, (time - start) / duration)
            : 1;
      if (fraction === track.previous) continue;
      track.previous = fraction;
      object.set("visible", fraction >= 0);
      const ink = object.timing?.ink;
      if (path && finalPath && ink && fraction >= 0) {
        path.set(
          "path",
          fraction >= 1
            ? finalPath
            : util.makePathSimpler(
                util.parsePath(
                  strokePath(
                    strokePrefix(ink.points, track.distances, fraction),
                    ink.width,
                    ink.smoothing,
                    ink.pen,
                    true,
                    ink.uniform,
                  ),
                ),
              ),
        );
      }
      object.set("dirty", true);
    }
    scene.canvas.renderAll();
  }
  return { ...scene, duration, draw };
}
export type ReplayScene = Awaited<ReturnType<typeof replayScene>>;
