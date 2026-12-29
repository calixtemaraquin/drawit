import { useCallback, useState } from "react";
import { Point } from "fabric";
import { isMobile } from "./mobileLayout";
import type { DrawingSession } from "./useDrawingSession";

// The dock floats over the bottom of the frame: a whole sheet stops above it.
const DOCK_ROOM = 60;

export type DrawingView = ReturnType<typeof useDrawingView>;

export function useDrawingView({
  canvas,
  pagesRef,
  activeRef,
}: DrawingSession) {
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const syncView = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    setView({
      zoom: c.getZoom(),
      x: c.viewportTransform[4],
      y: c.viewportTransform[5],
    });
  }, [canvas]);
  const fit = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const page = pagesRef.current.find((p) => p.id === activeRef.current);
    if (page && isMobile()) {
      const zoom = Math.max(0.5, Math.min(4, (c.width - 16) / page.width));
      c.setViewportTransform([
        zoom,
        0,
        0,
        zoom,
        // Too wide to fit: start where the lines start.
        Math.max(8, (c.width - page.width * zoom) / 2),
        Math.max(8, (c.height - page.height * zoom) / 2),
      ]);
      syncView();
      return;
    }
    const bounds = c.getObjects().map((o) => o.getBoundingRect());
    const left = Math.min(0, ...bounds.map((b) => b.left));
    const top = Math.min(0, ...bounds.map((b) => b.top));
    const width =
      Math.max(page?.width || c.width, ...bounds.map((b) => b.left + b.width)) -
      left;
    const height =
      Math.max(
        page?.height || c.height,
        ...bounds.map((b) => b.top + b.height),
      ) - top;
    const z = Math.max(
      0.1,
      Math.min((c.width - 64) / width, (c.height - 64 - DOCK_ROOM) / height, 1),
    );
    c.setViewportTransform([
      z,
      0,
      0,
      z,
      -left * z + (c.width - width * z) / 2,
      -top * z + (c.height - DOCK_ROOM - height * z) / 2,
    ]);
    syncView();
  }, [activeRef, canvas, pagesRef, syncView]);
  // A sheet opens close up, at actual size from its top; zooming out or
  // "Reset view" (fit) then shows the whole sheet. Phones keep fitting the width.
  const arrive = useCallback(() => {
    const c = canvas.current;
    const page = pagesRef.current.find((p) => p.id === activeRef.current);
    if (!c || !page || isMobile()) return fit();
    c.setViewportTransform([
      1,
      0,
      0,
      1,
      Math.max(32, (c.width - page.width) / 2),
      32,
    ]);
    syncView();
  }, [activeRef, canvas, fit, pagesRef, syncView]);
  const zoom = useCallback(
    (factor: number) => {
      const c = canvas.current;
      if (!c) return;
      c.zoomToPoint(
        new Point(c.width / 2, c.height / 2),
        Math.max(0.1, Math.min(4, c.getZoom() * factor)),
      );
      syncView();
    },
    [canvas, syncView],
  );
  const centerOn = useCallback(
    (x: number, y: number) => {
      const c = canvas.current;
      if (!c) return;
      const zoom = c.getZoom();
      c.setViewportTransform([
        zoom,
        0,
        0,
        zoom,
        c.width / 2 - x * zoom,
        c.height / 2 - y * zoom,
      ]);
      syncView();
    },
    [canvas, syncView],
  );
  const panBy = useCallback(
    (x: number, y: number) => {
      const c = canvas.current;
      if (!c) return;
      c.relativePan(new Point(-x, -y));
      syncView();
    },
    [canvas, syncView],
  );
  // Brings a line of the sheet to the top of the screen.
  const startAt = useCallback(
    (y: number) => {
      const c = canvas.current;
      if (!c) return;
      const [a, b, skew, d, x] = c.viewportTransform;
      c.setViewportTransform([a, b, skew, d, x, 32 - y * d]);
      syncView();
    },
    [canvas, syncView],
  );
  return { view, syncView, fit, arrive, zoom, centerOn, panBy, startAt };
}
