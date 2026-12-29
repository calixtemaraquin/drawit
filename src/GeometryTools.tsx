import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Ellipse, Line, Path, Point } from "fabric";
import {
  corners,
  follow,
  grip,
  onSheet,
  place,
  type GeometryTool,
  type Instrument,
} from "./geometry";
import { ARROWS } from "./commands";
import { Icon } from "./icons";
import { IconButton } from "./studioControls";
import { useStudioTools, useStudioView } from "./studioContexts";
import { t } from "./i18n";
import "./geometry.css";

const NAMES: Record<GeometryTool, string> = {
  ruler: t("Ruler"),
  square: t("Set square"),
  compass: t("Compass"),
};
// How far from an edge a stroke may start, on the screen.
const REACH = 12;
// Where its handles are, in centimetres from its zero.
const HANDLES = {
  ruler: { move: [7.5, 1.75], turn: [13, 1.75] },
  square: { move: [2.4, -2.4], turn: [7.3, -1.5] },
};
const MAX_SIZE = { ruler: 15, square: 15, compass: 30 };

// Where an instrument was taken, from its zero, and the angle it had there.
type Hold = { turning: boolean; x: number; y: number; angle: number };

const degrees = (angle: number) => ((Math.round(angle) % 360) + 360) % 360;
const outline = (points: { x: number; y: number }[]) =>
  points.map(({ x, y }) => `${x},${y}`).join(" ");

function graduations(length: number, inward: 1 | -1, fine: boolean) {
  const marks: string[] = [];
  for (let mm = 0; mm <= length * 10; mm += fine ? 1 : 5) {
    const height = mm % 10 === 0 ? 0.5 : mm % 5 === 0 ? 0.36 : 0.22;
    marks.push(`M${mm / 10} 0v${inward * height}`);
  }
  return marks.join("");
}

function NumberField({
  label,
  value,
  max,
  step,
  change,
}: {
  label: string;
  value: number;
  max: number;
  step: number;
  change: (value: number) => void;
}) {
  // What is being typed, which may not be a number yet.
  const [draft, setDraft] = useState<string>();
  return (
    <label>
      {label}
      <input
        type="number"
        step={step}
        max={max}
        value={draft ?? value}
        onChange={({ target }) => {
          setDraft(target.value);
          const typed = target.valueAsNumber;
          if (Number.isFinite(typed) && typed <= max) change(typed);
        }}
        onBlur={() => setDraft(undefined)}
      />
    </label>
  );
}

// A ruler, a set square or a compass lying on the sheet. A stroke that starts
// by its edge follows it; the instrument itself is never part of the drawing.
export function GeometryTools({
  tool,
  at,
  cm,
  close,
}: {
  tool: GeometryTool;
  // Where to put it, in sheet units.
  at: { x: number; y: number };
  // A centimetre in sheet units.
  cm: number;
  close: () => void;
}) {
  const { view, stageEl } = useStudioView();
  const { guideStrokes, addShape, color, strokeWidth } = useStudioTools();
  const [instrument, setInstrument] = useState(() => place(tool, at, cm));
  const change = (part: Partial<Instrument>) =>
    setInstrument((current) => ({ ...current, ...part }));
  const drag = useRef<Hold & { pointer: number }>(undefined);
  const dragged = useRef(false);
  // Taken with a click, until the next one says where it goes.
  const [held, setHeld] = useState<Hold>();
  const layer = useRef<HTMLDivElement>(null);
  const scale = cm * view.zoom;
  const reach = Math.min(REACH / view.zoom, cm * 0.6);
  const compass = tool === "compass";

  useLayoutEffect(() => {
    guideStrokes((start) => follow(instrument, cm, start, reach));
    return () => guideStrokes();
  }, [guideStrokes, instrument, cm, reach]);
  // The wheel goes on zooming the sheet that lies below.
  useEffect(() => {
    const node = layer.current!;
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      stageEl.current
        ?.querySelector(".upper-canvas")
        ?.dispatchEvent(new WheelEvent(event.type, event));
    };
    node.addEventListener("wheel", zoom, { passive: false });
    return () => node.removeEventListener("wheel", zoom);
  }, [stageEl]);

  // From the zero of the instrument to the pointer, in sheet units.
  function fromZero(event: { clientX: number; clientY: number }) {
    const frame = layer.current!.getBoundingClientRect();
    return {
      x: (event.clientX - frame.left - view.x) / view.zoom - instrument.x,
      y: (event.clientY - frame.top - view.y) / view.zoom - instrument.y,
    };
  }
  const angleOf = ({ x, y }: { x: number; y: number }) =>
    (Math.atan2(-y, x) * 180) / Math.PI;
  const hold = (turning: boolean, at: { x: number; y: number }): Hold => ({
    turning,
    ...at,
    angle: angleOf(at) - instrument.angle,
  });
  function carry(from: Hold, to: { x: number; y: number }) {
    if (!from.turning)
      return change({
        x: instrument.x + to.x - from.x,
        y: instrument.y + to.y - from.y,
      });
    change({ angle: degrees(angleOf(to) - from.angle) });
    if (compass) resize(Math.hypot(to.x, to.y) / cm);
  }
  const dragging = (turning: boolean) => ({
    onPointerDown(event: PointerEvent) {
      if (event.button || drag.current) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = {
        pointer: event.pointerId,
        ...hold(turning, fromZero(event)),
      };
      dragged.current = false;
    },
    onPointerMove(event: PointerEvent) {
      const from = drag.current;
      if (from?.pointer !== event.pointerId) return;
      const to = fromZero(event);
      // A click that trembles is still a click.
      if (Math.hypot(to.x - from.x, to.y - from.y) * view.zoom > 3)
        dragged.current = true;
      if (dragged.current) carry(from, to);
    },
    onLostPointerCapture: () => (drag.current = undefined),
  });
  const resize = (size: number) =>
    change({
      size: Math.max(0.1, Math.min(MAX_SIZE[tool], Math.round(size * 10) / 10)),
    });

  function leave(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (held) setHeld(undefined);
    else close();
  }
  const steering = (turning: boolean) => (event: KeyboardEvent) => {
    leave(event);
    const arrow = ARROWS[event.key];
    if (!arrow || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const [x, y] = arrow;
    const more = event.shiftKey ? 10 : 1;
    if (!turning)
      change({
        x: instrument.x + (x * more * cm) / 10,
        y: instrument.y + (y * more * cm) / 10,
      });
    else if (compass) resize(instrument.size + ((x - y) * more) / 10);
    else
      change({
        angle: degrees(instrument.angle + (x - y) * (event.shiftKey ? 15 : 1)),
      });
  };

  function draw() {
    const style = {
      stroke: color,
      strokeWidth,
      fill: "transparent",
      strokeLineCap: "round" as const,
      strokeLineJoin: "round" as const,
    };
    const { x, y, size } = instrument;
    if (compass) {
      const circle = new Ellipse({ ...style, rx: size * cm, ry: size * cm });
      circle.setPositionByOrigin(new Point(x, y), "center", "center");
      return addShape(circle);
    }
    const [zero, end, side] = corners(tool).map((corner) =>
      onSheet(instrument, cm, corner),
    );
    if (tool === "square")
      return addShape(
        new Path(
          `M ${end.x} ${end.y} L ${zero.x} ${zero.y} L ${side.x} ${side.y}`,
          style,
        ),
      );
    const stop = onSheet(instrument, cm, { x: size, y: 0 });
    addShape(new Line([x, y, stop.x, stop.y], style));
  }

  const handle = (turning: boolean, [x, y]: number[]) => {
    const label = turning ? (compass ? t("Open") : t("Turn")) : t("Move");
    return (
      <button
        type="button"
        className="geometry-handle"
        aria-label={label}
        aria-pressed={held?.turning === turning}
        title={t(
          "{label} · drag, or click then click its new place · arrow keys, faster with Shift",
          { label },
        )}
        style={{ left: x * scale, top: y * scale }}
        {...dragging(turning)}
        onClick={(event) => {
          // The keyboard has its arrow keys.
          if (!event.detail || dragged.current) return;
          const at = onSheet(instrument, cm, { x, y });
          setHeld(
            held?.turning === turning
              ? undefined
              : hold(turning, {
                  x: at.x - instrument.x,
                  y: at.y - instrument.y,
                }),
          );
        }}
        onKeyDown={steering(turning)}
      >
        <Icon name={turning ? (compass ? "open" : "turn") : "move"} size={18} />
      </button>
    );
  };
  const handles = compass
    ? { move: [0, 0], turn: [instrument.size, 0] }
    : HANDLES[tool];
  // The square stops where its point gets too thin for the marks.
  const length = tool === "ruler" ? 15 : 10;
  const inward = tool === "ruler" ? 1 : -1;
  return (
    <>
      <div className="geometry" ref={layer}>
        {held && (
          <div
            className="geometry-target"
            onClick={(event) => {
              carry(held, fromZero(event));
              setHeld(undefined);
            }}
          />
        )}
        <div
          className="geometry-body"
          style={{
            transform: `translate(${instrument.x * view.zoom + view.x}px, ${instrument.y * view.zoom + view.y}px) rotate(${-instrument.angle}deg)`,
          }}
        >
          <svg className="geometry-drawing" aria-hidden="true">
            <g transform={`scale(${scale})`}>
              {compass ? (
                <>
                  <circle r={instrument.size} className="geometry-circle" />
                  <path d={`M0 0H${instrument.size}`} />
                </>
              ) : (
                <>
                  <polygon points={outline(corners(tool))} />
                  <path d={graduations(length, inward, scale >= 30)} />
                  {Array.from({ length: 15 }, (_, mark) =>
                    mark <= length && (scale >= 22 || mark % 5 === 0) ? (
                      <text key={mark} x={mark || 0.18} y={inward * 0.75}>
                        {mark}
                      </text>
                    ) : null,
                  )}
                  <polygon
                    className="geometry-grip"
                    points={outline(grip(tool, reach / cm))}
                    {...dragging(false)}
                  />
                </>
              )}
            </g>
          </svg>
          {handle(false, handles.move)}
          {handle(true, handles.turn)}
          <span className="geometry-zero" />
        </div>
      </div>
      <div
        className="geometry-bar"
        role="toolbar"
        aria-label={NAMES[tool]}
        onKeyDown={leave}
      >
        {!compass && (
          <NumberField
            label={t("Angle (°)")}
            value={instrument.angle}
            max={360}
            step={1}
            change={(angle) => change({ angle: degrees(angle) })}
          />
        )}
        {tool !== "square" && (
          <NumberField
            label={compass ? t("Radius (cm)") : t("Length (cm)")}
            value={instrument.size}
            max={MAX_SIZE[tool]}
            step={0.1}
            change={resize}
          />
        )}
        <button type="button" className="primary-button" onClick={draw}>
          {t("Draw")}
        </button>
        <IconButton icon="close" label={t("Close")} onClick={close} />
      </div>
    </>
  );
}
