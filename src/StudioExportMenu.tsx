import { useState } from "react";
import { canShareFiles } from "./useDrawingFiles";
import { localRead, localWrite } from "./useAppearance";
import {
  useStudioExports,
  useStudioSheets,
  useStudioSelection,
} from "./studioContexts";
import { Icon } from "./icons";
import {
  exportMargin,
  MAX_EXPORT_MARGIN,
  type PngScale,
} from "./exportGeometry";
import { hasVectorAnnotations } from "./pdfMode";
import { t } from "./i18n";

const shareKey = "drawit.share";

export function StudioExportMenu({
  openReplay,
  shortcut,
  close,
}: {
  openReplay: () => void;
  shortcut: string;
  close: () => void;
}) {
  const exports = useStudioExports();
  const [canShare] = useState(canShareFiles);
  const [sharing, setSharing] = useState(() => localRead(shareKey) === "1");
  const share = canShare && sharing;
  const sheets = useStudioSheets();
  const selection = useStudioSelection();
  const imageOptions = exports.imageOptions;
  const setImageOptions = exports.setImageOptions;
  const originals = sheets.pages.filter(
    (sheet) => sheet.document?.original,
  ).length;
  const vector = sheets.pages.filter(
    (sheet) => !sheet.document?.original && hasVectorAnnotations(sheet),
  ).length;
  const pdfHint =
    !originals && !vector
      ? t("Image PDF · All sheets are flattened")
      : originals === sheets.pages.length
        ? t("Vector PDF · Original text and links are preserved")
        : originals + vector === sheets.pages.length
          ? t("Vector PDF · Annotation objects stay vector")
          : originals
            ? t("Mixed PDF · Original pages stay vector")
            : t("Mixed PDF · Annotated sheets stay vector");
  const onPdf = !!sheets.pages.find((sheet) => sheet.id === sheets.activePage)
    ?.document;
  const selected = !!selection.selected;
  const supportsTransparency = !onPdf || selected;
  const run = (action: () => unknown) => () => {
    close();
    void action();
  };

  return (
    <section className="popover export-popover" aria-label={t("Export book")}>
      <h2>{t("Export")}</h2>
      {canShare && (
        <div
          className="segmented-control"
          role="group"
          aria-label={t("Destination")}
        >
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              className={share === value ? "active" : ""}
              aria-pressed={share === value}
              onClick={() => {
                setSharing(value);
                localWrite(shareKey, value ? "1" : "");
              }}
            >
              {value ? t("Share") : t("Download")}
            </button>
          ))}
        </div>
      )}
      <button
        className="menu-item"
        onClick={run(() => exports.exportPdf(share))}
      >
        <Icon name="page" />
        <span>
          {t("Book as PDF")}
          <small>{pdfHint}</small>
        </span>
      </button>
      <button
        className="menu-item"
        onClick={run(() => exports.exportImage("png", false, share))}
      >
        <Icon name="image" />
        <span>{t("Current sheet as PNG")}</span>
      </button>
      <button
        className="menu-item"
        onClick={run(() => exports.exportImage("svg", false, share))}
      >
        <Icon name="rectangle" />
        <span>{t("Current sheet as SVG")}</span>
      </button>
      <div className="menu-separator" />
      <button
        className="menu-item"
        disabled={!selected}
        onClick={run(() => exports.exportImage("png", true, share))}
      >
        <Icon name="image" />
        <span>{t("Selection as PNG")}</span>
      </button>
      <button
        className="menu-item"
        disabled={!selected}
        onClick={run(() => exports.exportImage("svg", true, share))}
      >
        <Icon name="rectangle" />
        <span>{t("Selection as SVG")}</span>
      </button>
      <button className="menu-item" onClick={run(openReplay)}>
        <Icon name="layers" />
        <span>{t("Sheet replay and video")}</span>
      </button>
      <details className="image-export-options">
        <summary>{t("Image options")}</summary>
        <label>
          {t("PNG resolution")}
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
          {t("Transparent background")}
        </label>
        {onPdf && (
          <p>{t("Full PDF sheets always include their background.")}</p>
        )}
        <label>
          {t("Selection margin (px)")}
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
      <button
        className="menu-item"
        onClick={run(() => exports.exportProject(share))}
      >
        <Icon name="folder" />
        <span>
          {t("Editable Drawit book")}
          <small>{t("Reopen in Drawit to keep editing")}</small>
        </span>
        {shortcut && <kbd>{shortcut}</kbd>}
      </button>
    </section>
  );
}
