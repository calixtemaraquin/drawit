import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { ARROWS } from "./commands";
import { guideLabel, rulerTicks, type Axis, type Guide } from "./alignment";
import type { DrawingAlignment } from "./useDrawingAlignment";
import { t } from "./i18n";

type View = { x: number; y: number; zoom: number };
type Drag = { pointer: number; axis: Axis; offset: number; previous?: Guide };
const rulerSize = 24;

function guidePosition(guide: Guide, view: View) {
  return guide.value * view.zoom + view[guide.axis];
}

export function AlignmentOverlay({
  sheet,
  guides,
  alignment,
  view,
  hidden,
}: {
  sheet: string;
  guides: Guide[];
  alignment: DrawingAlignment;
  view: View;
  hidden: boolean;
}) {
  return (
    <div className="alignment-overlay" hidden={hidden}>
      {guides.map((guide) => (
        <div
          key={`${guide.axis}:${guide.value}`}
          className="sheet-guide"
          aria-hidden="true"
          data-axis={guide.axis}
          data-value={guide.value}
          style={{
            [guide.axis === "x" ? "left" : "top"]: guidePosition(guide, view),
          }}
        />
      ))}
      <div
        className="alignment-live"
        data-axis="x"
        ref={alignment.x}
        aria-hidden="true"
        hidden
      />
      <div
        className="alignment-live"
        data-axis="y"
        ref={alignment.y}
        aria-hidden="true"
        hidden
      />
      {!hidden && alignment.options.rulers && (
        <SheetRulers key={sheet} {...{ sheet, guides, view, alignment }} />
      )}
    </div>
  );
}

function SheetRulers({
  sheet,
  guides,
  view,
  alignment,
}: {
  sheet: string;
  guides: Guide[];
  view: View;
  alignment: DrawingAlignment;
}) {
  const overlay = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  // The guide an arrow key moved: it is a new button, which takes the focus.
  const moved = useRef<string>(undefined);
  const [preview, setPreview] = useState<Guide>();
  const [size, setSize] = useState({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const node = overlay.current!;
    function measure() {
      setSize({ x: node.clientWidth, y: node.clientHeight });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function point(event: PointerEvent) {
    const rect = overlay.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function position(event: PointerEvent, axis: Axis, offset = 0): Guide {
    return {
      axis,
      value: (point(event)[axis] - view[axis]) / view.zoom - offset,
    };
  }

  function start(event: PointerEvent<HTMLDivElement>, axis: Axis) {
    if (drag.current || event.button !== 0) return;
    const handle = (event.target as Element).closest<HTMLButtonElement>(
      "[data-guide-value]",
    );
    const previous = handle
      ? { axis, value: Number(handle.dataset.guideValue) }
      : undefined;
    const movingAxis = previous?.axis ?? (axis === "x" ? "y" : "x");
    handle?.focus();
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const initial = position(event, movingAxis);
    const offset = previous ? initial.value - previous.value : 0;
    drag.current = {
      pointer: event.pointerId,
      axis: movingAxis,
      offset,
      previous,
    };
    setPreview(previous ?? initial);
  }

  function stop(event: PointerEvent, commit: boolean) {
    const active = drag.current;
    if (active?.pointer !== event.pointerId) return;
    drag.current = undefined;
    setPreview(undefined);
    const at = point(event);
    const inside = at.x >= 0 && at.x <= size.x && at.y >= 0 && at.y <= size.y;
    const inSheet = at.x >= rulerSize && at.y >= rulerSize;
    if (
      commit &&
      inside &&
      (inSheet || (active.previous && at[active.axis] >= rulerSize))
    )
      alignment.changeGuide(
        position(event, active.axis, active.offset),
        active.previous,
        sheet,
      );
  }

  return (
    <div
      className="ruler-overlay"
      ref={overlay}
      onPointerMove={(event) => {
        const active = drag.current;
        if (active?.pointer === event.pointerId)
          setPreview(position(event, active.axis, active.offset));
      }}
      onPointerUp={(event) => stop(event, true)}
      onPointerCancel={(event) => stop(event, false)}
      onLostPointerCapture={(event) => stop(event, false)}
    >
      {(["x", "y"] as const).map((axis) => {
        const position = axis === "x" ? "left" : "top";
        const orientation = axis === "x" ? "horizontal" : "vertical";
        return (
          <div
            key={axis}
            className={`ruler ruler-${axis}`}
            role="group"
            aria-label={
              orientation === "horizontal"
                ? t("Horizontal ruler (px)")
                : t("Vertical ruler (px)")
            }
            onPointerDown={(event) => start(event, axis)}
          >
            {rulerTicks(size[axis], view[axis], view.zoom)
              .filter(({ position }) => position >= rulerSize)
              .map((tick) => (
                <span
                  key={tick.value}
                  className={`ruler-tick ${tick.major ? "major" : ""}`}
                  data-value={tick.value}
                  aria-hidden="true"
                  style={{ [position]: tick.position }}
                >
                  {tick.major && <span>{tick.value}</span>}
                </span>
              ))}
            {guides
              .filter((guide) => guide.axis === axis)
              .map((guide) => {
                const pixel = guidePosition(guide, view);
                if (pixel < rulerSize || pixel > size[axis]) return null;
                return (
                  <button
                    key={guide.value}
                    className="ruler-handle"
                    type="button"
                    aria-label={t("Move {guideLabel}", {
                      guideLabel: guideLabel(guide),
                    })}
                    title={t("{guideLabel} · arrow keys, Delete to remove", {
                      guideLabel: guideLabel(guide),
                    })}
                    data-guide-value={guide.value}
                    style={{ [position]: pixel }}
                    ref={(node) => {
                      if (!node || moved.current !== guideLabel(guide)) return;
                      moved.current = undefined;
                      node.focus();
                    }}
                    onKeyDown={(event) => {
                      const step = ARROWS[event.key]?.[axis === "x" ? 0 : 1];
                      if (step && !event.altKey && !event.ctrlKey) {
                        event.preventDefault();
                        const value =
                          Math.round(guide.value) +
                          step * (event.shiftKey ? 10 : 1);
                        moved.current = guideLabel({ axis, value });
                        alignment.changeGuide({ axis, value }, guide, sheet);
                        return;
                      }
                      if (event.key !== "Delete" && event.key !== "Backspace")
                        return;
                      event.preventDefault();
                      alignment.changeGuide(undefined, guide, sheet);
                    }}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      alignment.changeGuide(undefined, guide, sheet);
                    }}
                  />
                );
              })}
          </div>
        );
      })}
      <span className="ruler-units" aria-hidden="true">
        px
      </span>
      {preview && (
        <div
          className="sheet-guide guide-preview"
          data-axis={preview.axis}
          aria-hidden="true"
          style={{
            [preview.axis === "x" ? "left" : "top"]: guidePosition(
              preview,
              view,
            ),
          }}
        />
      )}
    </div>
  );
}
