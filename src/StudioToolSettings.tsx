import { useStudioTools, useStudioSelection } from "./studioContexts";
import { ActiveSelection } from "fabric";
import { RecentColors, ToolPresetSettings } from "./ToolPresetSettings";
import { AnnotationSettings } from "./AnnotationSettings";
import { Icon } from "./icons";
import { DEFAULT_HIGHLIGHTER_COLOR } from "./useDrawing";
import { ANNOTATION_CONTROLS, IconButton, TOOLS } from "./studioControls";
import { t } from "./i18n";

const COLORS = [
  "#26324b",
  "#4264e8",
  "#8b62c2",
  "#d96572",
  "#df9357",
  "#e9bd45",
  "#4f9978",
  "#4b9eb0",
  "#8f9aaf",
  "#ffffff",
];
const HIGHLIGHTER_COLORS = COLORS.map((color) =>
  color === "#e9bd45" ? DEFAULT_HIGHLIGHTER_COLOR : color,
);

export function StudioToolSettings({
  settingsCollapsed,
  openTableEditor,
  shortcut,
}: {
  settingsCollapsed: boolean;
  openTableEditor: () => void;
  shortcut: (id: string) => string;
}) {
  const tools = useStudioTools();
  const selection = useStudioSelection();
  const annotation = ANNOTATION_CONTROLS.find((tool) => tool.id === tools.tool);
  const currentTool =
    annotation || TOOLS.find((tool) => tool.id === tools.tool)!;
  const erasing = tools.tool === "eraser";
  const highlighting = tools.tool === "marker";
  const isShape =
    tools.tool === "rectangle" ||
    tools.tool === "ellipse" ||
    ["rect", "ellipse", "circle"].includes(
      selection.selected?.type.toLowerCase() || "",
    );
  return (
    <section
      id="tool-settings"
      className="tool-settings"
      aria-label={t("Tool settings")}
      hidden={settingsCollapsed}
    >
      <div className="settings-title">
        <h1>{currentTool.label}</h1>
        {shortcut(currentTool.id) && <kbd>{shortcut(currentTool.id)}</kbd>}
      </div>
      {(tools.tool === "pencil" || highlighting) && (
        <ToolPresetSettings shortcut={shortcut} />
      )}
      {tools.tool === "select" && (
        <div
          className="segmented-control"
          role="group"
          aria-label={t("Selection mode")}
        >
          <button
            type="button"
            className={tools.selectionMode === "rectangle" ? "active" : ""}
            aria-pressed={tools.selectionMode === "rectangle"}
            onClick={() => tools.changeSelectionMode("rectangle")}
          >
            {t("Rectangle")}
          </button>
          <button
            type="button"
            className={tools.selectionMode === "lasso" ? "active" : ""}
            aria-pressed={tools.selectionMode === "lasso"}
            onClick={() => tools.changeSelectionMode("lasso")}
          >
            {t("Lasso")}
          </button>
        </div>
      )}
      {tools.tool === "select" && selection.hasClipboard && (
        <button
          type="button"
          className="secondary-button"
          onClick={() => selection.pasteObjects()}
        >
          {t("Paste objects")}
        </button>
      )}
      {selection.selectedTable && (
        <>
          <button
            className="table-edit-button"
            onClick={() => selection.openTableCell()}
          >
            <Icon name="text" size={18} />
            {t("Type in a table cell")}
            {shortcut("table-cell") && <kbd>{shortcut("table-cell")}</kbd>}
          </button>
          <button className="table-edit-button" onClick={openTableEditor}>
            <Icon name="table" size={18} />
            {t("Edit cells")}
          </button>
        </>
      )}
      {tools.tool === "eyedropper" ? (
        <p className="settings-note">
          {t("Click or tap the sheet to pick a color.")}
        </p>
      ) : annotation ? (
        <AnnotationSettings />
      ) : erasing ? (
        <>
          <div className="brush-preview">
            <Icon name="eraser" size={20} />
          </div>
          <label className="range-label">
            {t("Diameter")}
            <span>{tools.eraserSize} px</span>
            <input
              type="range"
              min="4"
              max="120"
              step="1"
              value={tools.eraserSize}
              onChange={(e) => tools.setEraserSize(Number(e.target.value))}
              aria-label={t("Eraser size")}
            />
          </label>
          <div className="size-presets">
            {[12, 28, 60, 100].map((size) => (
              <button
                key={size}
                className={tools.eraserSize === size ? "active" : ""}
                aria-pressed={tools.eraserSize === size}
                onClick={() => tools.setEraserSize(size)}
                aria-label={t("{size} px eraser", { size: size })}
              >
                {size}
              </button>
            ))}
          </div>
          <div
            className="segmented-control"
            role="group"
            aria-label={t("Eraser mode")}
          >
            {(["partial", "whole"] as const).map((mode) => (
              <button
                key={mode}
                className={tools.eraserMode === mode ? "active" : ""}
                aria-pressed={tools.eraserMode === mode}
                onClick={() => tools.setEraserMode(mode)}
              >
                {mode === "partial" ? t("Partial") : t("Whole stroke")}
              </button>
            ))}
          </div>
          <p className="settings-note">
            {t(
              "Release to apply the eraser. It affects annotations only on PDF sheets.",
            )}
          </p>
          <div className="shortcut-tip">
            <kbd>{shortcut("smaller-eraser")}</kbd>
            <kbd>{shortcut("larger-eraser")}</kbd>
            <span>{t("Resize eraser")}</span>
          </div>
        </>
      ) : (
        <>
          <div className="brush-preview">
            <svg
              width="150"
              height="66"
              viewBox="0 0 150 66"
              aria-hidden="true"
            >
              <path
                d="M14 44 C34 50 38 12 60 25 S91 54 103 32 S124 13 137 24"
                fill="none"
                stroke={tools.color}
                strokeWidth={
                  highlighting
                    ? Math.max(12, tools.strokeWidth * 4)
                    : tools.strokeWidth
                }
                strokeLinecap="round"
                opacity={highlighting ? 0.3 : 1}
              />
            </svg>
          </div>
          <label className="range-label">
            {t("Width")}
            <span>{tools.strokeWidth} px</span>
            <input
              type="range"
              min="1"
              max="40"
              value={tools.strokeWidth}
              onChange={(e) => tools.changeWidth(Number(e.target.value))}
              aria-label={t("Stroke width")}
            />
          </label>
          <div className="size-presets">
            {[1, 3, 8, 16].map((size) => (
              <button
                key={size}
                className={tools.strokeWidth === size ? "active" : ""}
                aria-pressed={tools.strokeWidth === size}
                onClick={() => tools.changeWidth(size)}
                aria-label={t("{size} px stroke", { size: size })}
              >
                <span
                  style={{
                    width: Math.min(size, 13),
                    height: Math.min(size, 13),
                  }}
                />
              </button>
            ))}
          </div>
          <div className="settings-heading">
            {t("Color")}
            <span className="color-code">{tools.color.toUpperCase()}</span>
          </div>
          <div className="color-palette">
            {(highlighting ? HIGHLIGHTER_COLORS : COLORS).map((color) => (
              <button
                key={color}
                className={`swatch ${tools.color === color ? "selected" : ""}`}
                style={{ background: color }}
                onClick={() => tools.changeColor(color)}
                aria-label={t("Color {color}", { color: color })}
                aria-pressed={tools.color === color}
              >
                {tools.color === color && (
                  <Icon
                    name="check"
                    size={18}
                    style={{
                      color:
                        color === "#ffffff" ||
                        color === "#e9bd45" ||
                        color === DEFAULT_HIGHLIGHTER_COLOR
                          ? "#26324b"
                          : "#ffffff",
                    }}
                  />
                )}
              </button>
            ))}
          </div>
          <RecentColors />
          <label className="custom-color">
            <Icon name="plus" size={18} />
            <span>{t("Pick a custom color")}</span>
            <input
              type="color"
              value={tools.color}
              onChange={(event) => tools.changeColor(event.target.value)}
              aria-label={t("Custom color")}
            />
          </label>
          {highlighting && (
            <label className="assist-title">
              <span>{t("Snap to text")}</span>
              <span className="switch">
                <input
                  type="checkbox"
                  checked={tools.snapToText}
                  onChange={(e) => tools.setSnapToText(e.target.checked)}
                />
                <span />
              </span>
            </label>
          )}
          {isShape && (
            <div className="segmented-control">
              <button
                className={!tools.filled ? "active" : ""}
                aria-pressed={!tools.filled}
                onClick={() => tools.setFilled(false)}
              >
                {t("Outline")}
              </button>
              <button
                className={tools.filled ? "active" : ""}
                aria-pressed={tools.filled}
                onClick={() => tools.setFilled(true)}
              >
                {t("Fill")}
              </button>
            </div>
          )}
          {(tools.tool === "pencil" || tools.tool === "marker") && (
            <div className="smoothing-settings">
              <label className="range-label">
                {t("Smoothing")}
                <span>{Math.round(tools.smoothing * 100)} %</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={tools.smoothing}
                  onChange={(e) => tools.setSmoothing(Number(e.target.value))}
                  aria-label={t("Stroke smoothing")}
                />
              </label>
              <div className="range-extremes">
                <span>{t("Direct")}</span>
                <span>{t("Smooth")}</span>
              </div>
            </div>
          )}
        </>
      )}
      {selection.selected && (
        <section className="selection-settings">
          <label className="range-label">
            {t("Opacity")}
            <span>{selection.opacity} %</span>
            <input
              type="range"
              min="5"
              max="100"
              step="5"
              value={selection.opacity}
              onChange={(e) => selection.changeOpacity(Number(e.target.value))}
              aria-label={t("Selection opacity")}
            />
          </label>
          {(selection.selected instanceof ActiveSelection ||
            selection.selected.userGroup) && (
            <button
              className="secondary-button"
              onClick={() =>
                selection.changeGroup(!!selection.selected?.userGroup)
              }
            >
              {selection.selected.userGroup
                ? t("Ungroup selection")
                : t("Group selection")}
            </button>
          )}
          <div className="segmented-control">
            <button type="button" onClick={() => selection.copyObjects()}>
              {t("Copy")}
            </button>
            <button type="button" onClick={() => selection.copyObjects(true)}>
              {t("Cut")}
            </button>
          </div>
          <div className="selection-actions">
            <IconButton
              icon="copy"
              label={t("Duplicate selection")}
              onClick={() => void selection.duplicate()}
            />
            <IconButton
              icon="arrowUp"
              label={t("Bring selection forward")}
              onClick={() => selection.reorder(true)}
            />
            <IconButton
              icon="arrowDown"
              label={t("Send selection backward")}
              onClick={() => selection.reorder(false)}
            />
            <IconButton
              icon="trash"
              label={t("Delete selection")}
              onClick={selection.remove}
            />
          </div>
        </section>
      )}
      <section className={`assist-card ${tools.assist ? "enabled" : ""}`}>
        <div className="assist-title">
          <Icon name="spark" size={18} />
          <span>{t("Shape assist")}</span>
          <label className="switch">
            <input
              type="checkbox"
              checked={tools.assist}
              onChange={(e) => tools.setAssist(e.target.checked)}
              aria-label={t("Enable shape assistance")}
            />
            <span />
          </label>
        </div>
        <p>
          {t(
            "Straightens pencil lines and rectangles when you finish a stroke.",
          )}
        </p>
      </section>
    </section>
  );
}
