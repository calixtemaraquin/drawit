import { simpleText, vectorStampText } from "./annotationGeometry";
import { STAMPS } from "./annotations";
import type { StudioDrawing } from "./studioControls";

export function AnnotationSettings({ d }: { d: StudioDrawing }) {
  const a = d.annotations;
  const validStamp = vectorStampText(simpleText(a.stamp));
  const line = d.tool === "line" || d.tool === "arrow" ? d.tool : undefined;
  return (
    <div className="annotation-settings">
      {line && (
        <>
          <label>
            Arrowheads
            <select
              value={a.lineHeads[line]}
              onChange={(event) => {
                const value = event.target
                  .value as (typeof a.lineHeads)[typeof line];
                a.setLineHeads((current) => ({ ...current, [line]: value }));
              }}
            >
              <option value="none">None</option>
              <option value="arrow">Arrow</option>
              <option value="double">Double</option>
            </select>
          </label>
          <label>
            Line style
            <select
              value={a.lineStyle}
              onChange={(event) =>
                a.setLineStyle(event.target.value as typeof a.lineStyle)
              }
            >
              <option value="solid">Solid</option>
              <option value="dotted">Dotted</option>
              <option value="dashed">Dashed</option>
            </select>
          </label>
          <label className="range-label">
            Width<span>{d.strokeWidth} px</span>
            <input
              type="range"
              min="1"
              max="40"
              value={d.strokeWidth}
              onChange={(event) => d.changeWidth(Number(event.target.value))}
              aria-label="Line width"
            />
          </label>
        </>
      )}
      {d.tool === "check" && (
        <label>
          Mark
          <select
            value={a.cross ? "cross" : "check"}
            onChange={(event) => a.setCross(event.target.value === "cross")}
          >
            <option value="check">Check</option>
            <option value="cross">Cross</option>
          </select>
        </label>
      )}
      {d.tool === "stamp" && (
        <>
          <label>
            Stamp preset
            <select
              value={a.stampPreset}
              onChange={(event) =>
                a.setStampPreset(event.target.value as typeof a.stampPreset)
              }
            >
              {STAMPS.map((value) => (
                <option key={value}>{value}</option>
              ))}
              <option value="custom">Custom</option>
            </select>
          </label>
          <label>
            Stamp text
            <input
              value={a.stamp}
              maxLength={60}
              aria-invalid={!validStamp}
              onChange={(event) => a.setStamp(event.target.value)}
            />
          </label>
          {!validStamp && (
            <small role="status">
              Use Latin letters, numbers, or PDF font punctuation.
            </small>
          )}
        </>
      )}
      {d.tool === "signature" && (
        <>
          <button
            type="button"
            className="secondary-button"
            onClick={() => a.setSignatureOpen(true)}
          >
            {a.signature.length ? "Replace signature" : "Create signature"}
          </button>
          {a.signature.length > 0 && (
            <button
              type="button"
              className="primary-button"
              onClick={() => a.insertSignature()}
            >
              Insert saved signature
            </button>
          )}
        </>
      )}
      {d.tool !== "note" && (
        <label className="custom-color">
          <span>Color</span>
          <input
            type="color"
            aria-label="Annotation color"
            value={d.color}
            onChange={(event) => d.changeColor(event.target.value)}
          />
        </label>
      )}
    </div>
  );
}
