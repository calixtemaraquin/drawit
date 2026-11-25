import { Icon } from "./icons";
import {
  exportMargin,
  MAX_EXPORT_MARGIN,
  type PngScale,
} from "./exportGeometry";
import { hasVectorAnnotations } from "./pdfMode";
import type { StudioDrawing } from "./studioControls";

export function StudioExportMenu({
  d,
  openReplay,
  shortcut,
  close,
}: {
  d: StudioDrawing;
  openReplay: () => void;
  shortcut: string;
  close: () => void;
}) {
  const { imageOptions, setImageOptions } = d;
  const originals = d.pages.filter((sheet) => sheet.document?.original).length;
  const vector = d.pages.filter(
    (sheet) => !sheet.document?.original && hasVectorAnnotations(sheet),
  ).length;
  const pdfHint =
    !originals && !vector
      ? "Image PDF · All sheets are flattened"
      : originals === d.pages.length
        ? "Vector PDF · Original text and links are preserved"
        : originals + vector === d.pages.length
          ? "Vector PDF · Annotation objects stay vector"
          : originals
            ? "Mixed PDF · Original pages stay vector"
            : "Mixed PDF · Annotated sheets stay vector";
  const onPdf = !!d.pages.find((sheet) => sheet.id === d.activePage)?.document;
  const selected = !!d.selected;
  const supportsTransparency = !onPdf || selected;
  const run = (action: () => unknown) => () => {
    close();
    void action();
  };

  return (
    <section className="popover export-popover" aria-label="Export book">
      <h2>Export</h2>
      <button className="menu-item" onClick={run(d.exportPdf)}>
        <Icon name="page" />
        <span>
          Book as PDF<small>{pdfHint}</small>
        </span>
      </button>
      <button className="menu-item" onClick={run(() => d.exportImage("png"))}>
        <Icon name="image" />
        <span>Current sheet as PNG</span>
      </button>
      <button className="menu-item" onClick={run(() => d.exportImage("svg"))}>
        <Icon name="rectangle" />
        <span>Current sheet as SVG</span>
      </button>
      <div className="menu-separator" />
      <button
        className="menu-item"
        disabled={!selected}
        onClick={run(() => d.exportImage("png", true))}
      >
        <Icon name="image" />
        <span>Selection as PNG</span>
      </button>
      <button
        className="menu-item"
        disabled={!selected}
        onClick={run(() => d.exportImage("svg", true))}
      >
        <Icon name="rectangle" />
        <span>Selection as SVG</span>
      </button>
      <button className="menu-item" onClick={run(openReplay)}>
        <Icon name="layers" />
        <span>Sheet replay and video</span>
      </button>
      <details className="image-export-options">
        <summary>Image options</summary>
        <label>
          PNG resolution
          <select
            value={imageOptions.scale}
            onChange={(event) => {
              const scale = Number(event.target.value) as PngScale;
              setImageOptions((options) => ({ ...options, scale }));
            }}
          >
            <option value="1">1×</option>
            <option value="2">2×</option>
            <option value="3">3×</option>
          </select>
        </label>
        <label className="export-transparency">
          <input
            type="checkbox"
            checked={supportsTransparency && imageOptions.transparent}
            disabled={!supportsTransparency}
            onChange={(event) => {
              const transparent = event.target.checked;
              setImageOptions((options) => ({ ...options, transparent }));
            }}
          />
          Transparent background
        </label>
        {onPdf && <p>Full PDF sheets always include their background.</p>}
        <label>
          Selection margin (px)
          <input
            type="number"
            min={0}
            max={MAX_EXPORT_MARGIN}
            value={imageOptions.margin}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (Number.isFinite(value))
                setImageOptions((options) => ({
                  ...options,
                  margin: exportMargin(value),
                }));
            }}
          />
        </label>
      </details>
      <div className="menu-separator" />
      <button className="menu-item" onClick={run(d.exportProject)}>
        <Icon name="folder" />
        <span>
          Editable Drawit book<small>Reopen in Drawit to keep editing</small>
        </span>
        {shortcut && <kbd>{shortcut}</kbd>}
      </button>
    </section>
  );
}
