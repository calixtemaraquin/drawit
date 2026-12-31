import { useRef, type PointerEvent } from "react";
import { ARROWS } from "./commands";
import { moveHandle, WHOLE_PAGE, type CropHandle } from "./cropRegion";
import { boxOf, pointerOf } from "./mobileLayout";
import type { ClipRegion } from "./pdfClip";
import { t } from "./i18n";
import "./crop-frame.css";

// The corners move two edges at once. The keyboard has the edges. The last ones
// lie over the others: on one line of text, the sides are the shortest.
const HANDLES: (CropHandle & { label?: string })[] = [
  { x: 0, y: -1, label: t("Top edge") },
  { x: 0, y: 1, label: t("Bottom edge") },
  { x: -1, y: 0, label: t("Left edge") },
  { x: 1, y: 0, label: t("Right edge") },
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
];

type Props = {
  region: ClipRegion;
  change: (region: ClipRegion) => void;
  disabled?: boolean;
};

// The part of a page that is kept, over the picture of that page.
export function CropFrame({ region, change, disabled }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number }>(undefined);
  const style = {
    left: `${region.x * 100}%`,
    top: `${region.y * 100}%`,
    width: `${region.width * 100}%`,
    height: `${region.height * 100}%`,
  };
  function position(event: PointerEvent) {
    const page = boxOf(frame.current!.parentElement!);
    const { x, y } = pointerOf(event);
    return { x: (x - page.x) / page.width, y: (y - page.y) / page.height };
  }
  return (
    <>
      <span className="crop-shade" aria-hidden="true">
        <span className="clip-region" style={style} />
      </span>
      <div className="crop-frame" ref={frame} style={style}>
        {!disabled &&
          HANDLES.map((handle) => {
            const edge = {
              x: region.x + (handle.x > 0 ? region.width : 0),
              y: region.y + (handle.y > 0 ? region.height : 0),
            };
            return (
              <span
                key={`${handle.x} ${handle.y}`}
                className="crop-handle"
                data-x={handle.x}
                data-y={handle.y}
                {...(handle.label
                  ? {
                      role: "slider",
                      tabIndex: 0,
                      "aria-label": handle.label,
                      "aria-orientation": handle.x ? "horizontal" : "vertical",
                      "aria-valuemin": 0,
                      "aria-valuemax": 100,
                      "aria-valuenow":
                        Math.round((handle.x ? edge.x : edge.y) * 1000) / 10,
                    }
                  : { "aria-hidden": true })}
                onKeyDown={(event) => {
                  const [x, y] = ARROWS[event.key] ?? [0, 0];
                  if (!(handle.x ? x : y)) return;
                  event.preventDefault();
                  const step = event.shiftKey ? 0.05 : 0.005;
                  change(
                    moveHandle(region, handle, {
                      x: edge.x + x * step,
                      y: edge.y + y * step,
                    }),
                  );
                }}
                onPointerDown={(event) => {
                  // Under the frame, a press can start another one.
                  event.stopPropagation();
                  if (drag.current || event.button !== 0) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  const from = position(event);
                  drag.current = {
                    id: event.pointerId,
                    x: edge.x - from.x,
                    y: edge.y - from.y,
                  };
                }}
                onPointerMove={(event) => {
                  const held = drag.current;
                  if (held?.id !== event.pointerId) return;
                  const { x, y } = position(event);
                  change(
                    moveHandle(region, handle, {
                      x: x + held.x,
                      y: y + held.y,
                    }),
                  );
                }}
                onLostPointerCapture={() => (drag.current = undefined)}
              />
            );
          })}
      </div>
    </>
  );
}

const FIELDS = [
  ["x", "Left"],
  ["y", "Top"],
  ["width", "Width"],
  ["height", "Height"],
] as const;

// The same frame in numbers, for whoever cannot drag.
export function CropFields({
  region = WHOLE_PAGE,
  change,
  disabled,
}: Omit<Props, "region"> & { region?: ClipRegion }) {
  function adjust(key: keyof ClipRegion, percent: number) {
    if (!Number.isFinite(percent)) return;
    const next = {
      ...region,
      [key]: Math.max(0, Math.min(1, percent / 100)),
    };
    next.width = Math.min(next.width, 1 - next.x);
    next.height = Math.min(next.height, 1 - next.y);
    change(next);
  }
  return (
    <details className="clip-adjust">
      <summary>{t("Adjust crop")}</summary>
      <div>
        {FIELDS.map(([key, label]) => (
          <label key={key}>
            {t("{label} (%)", { label: t(label) })}
            <input
              type="number"
              min="0"
              max="100"
              step="any"
              value={Math.round(region[key] * 1000) / 10}
              disabled={disabled}
              onChange={(event) =>
                adjust(key, event.currentTarget.valueAsNumber)
              }
            />
          </label>
        ))}
      </div>
    </details>
  );
}
