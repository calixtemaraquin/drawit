import { ActiveSelection } from "fabric";
import { RecentColors, ToolPresetSettings } from "./ToolPresetSettings";
import { AnnotationSettings } from "./AnnotationSettings";
import { Icon } from "./icons";
import { DEFAULT_HIGHLIGHTER_COLOR } from "./useDrawing";
import {
  ANNOTATION_CONTROLS,
  IconButton,
  TOOLS,
  type StudioDrawing,
} from "./studioControls";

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
  d,
  settingsCollapsed,
  openTableEditor,
  shortcut,
}: {
  d: StudioDrawing;
  settingsCollapsed: boolean;
  openTableEditor: () => void;
  shortcut: (id: string) => string;
}) {
  const annotation = ANNOTATION_CONTROLS.find((tool) => tool.id === d.tool);
  const currentTool = annotation || TOOLS.find((tool) => tool.id === d.tool)!;
  const erasing = d.tool === "eraser";
  const highlighting = d.tool === "marker";
  const isShape =
    d.tool === "rectangle" ||
    d.tool === "ellipse" ||
    ["rect", "ellipse", "circle"].includes(
      d.selected?.type.toLowerCase() || "",
    );
  return (
    <section
      id="tool-settings"
      className="tool-settings"
      aria-label="Tool settings"
      hidden={settingsCollapsed}
    >
      <div className="settings-title">
        <h1>{currentTool.label}</h1>
        {shortcut(currentTool.id) && <kbd>{shortcut(currentTool.id)}</kbd>}
      </div>
      {(d.tool === "pencil" || highlighting) && (
        <ToolPresetSettings d={d} shortcut={shortcut} />
      )}
      {d.tool === "select" && (
        <div
          className="segmented-control"
          role="group"
          aria-label="Selection mode"
        >
          <button
            type="button"
            className={d.selectionMode === "rectangle" ? "active" : ""}
            aria-pressed={d.selectionMode === "rectangle"}
            onClick={() => d.changeSelectionMode("rectangle")}
          >
            Rectangle
          </button>
          <button
            type="button"
            className={d.selectionMode === "lasso" ? "active" : ""}
            aria-pressed={d.selectionMode === "lasso"}
            onClick={() => d.changeSelectionMode("lasso")}
          >
            Lasso
          </button>
        </div>
      )}
      {d.tool === "select" && d.hasClipboard && (
        <button
          type="button"
          className="secondary-button"
          onClick={() => d.pasteObjects()}
        >
          Paste objects
        </button>
      )}
      {d.selectedTable && (
        <button className="table-edit-button" onClick={openTableEditor}>
          <Icon name="table" size={18} />
          Edit cells
        </button>
      )}
      {d.tool === "eyedropper" ? (
        <p className="settings-note">Click or tap the sheet to pick a color.</p>
      ) : annotation ? (
        <AnnotationSettings d={d} />
      ) : erasing ? (
        <>
          <div className="brush-preview eraser-preview">
            <Icon name="eraser" size={20} />
          </div>
          <label className="range-label">
            Diameter<span>{d.eraserSize} px</span>
            <input
              type="range"
              min="4"
              max="120"
              step="1"
              value={d.eraserSize}
              onChange={(e) => d.setEraserSize(Number(e.target.value))}
              aria-label="Eraser size"
            />
          </label>
          <div className="size-presets">
            {[12, 28, 60, 100].map((size) => (
              <button
                key={size}
                className={d.eraserSize === size ? "active" : ""}
                onClick={() => d.setEraserSize(size)}
                aria-label={`${size} px eraser`}
              >
                {size}
              </button>
            ))}
          </div>
          <div
            className="segmented-control"
            role="group"
            aria-label="Eraser mode"
          >
            {(["partial", "whole"] as const).map((mode) => (
              <button
                key={mode}
                className={d.eraserMode === mode ? "active" : ""}
                aria-pressed={d.eraserMode === mode}
                onClick={() => d.setEraserMode(mode)}
              >
                {mode === "partial" ? "Partial" : "Whole stroke"}
              </button>
            ))}
          </div>
          <p className="settings-note">
            Release to apply the eraser. It affects annotations only on PDF
            sheets.
          </p>
          <div className="shortcut-tip">
            <kbd>{shortcut("smaller-eraser")}</kbd>
            <kbd>{shortcut("larger-eraser")}</kbd>
            <span>Resize eraser</span>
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
                stroke={d.color}
                strokeWidth={
                  highlighting ? Math.max(12, d.strokeWidth * 4) : d.strokeWidth
                }
                strokeLinecap="round"
                opacity={highlighting ? 0.3 : 1}
              />
            </svg>
          </div>
          <label className="range-label">
            Width<span>{d.strokeWidth} px</span>
            <input
              type="range"
              min="1"
              max="40"
              value={d.strokeWidth}
              onChange={(e) => d.changeWidth(Number(e.target.value))}
              aria-label="Stroke width"
            />
          </label>
          <div className="size-presets">
            {[1, 3, 8, 16].map((size) => (
              <button
                key={size}
                className={d.strokeWidth === size ? "active" : ""}
                onClick={() => d.changeWidth(size)}
                aria-label={`${size} px stroke`}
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
            Color
            <span className="color-code">{d.color.toUpperCase()}</span>
          </div>
          <div className="color-palette">
            {(highlighting ? HIGHLIGHTER_COLORS : COLORS).map((color) => (
              <button
                key={color}
                className={`swatch ${d.color === color ? "selected" : ""}`}
                style={{ background: color }}
                onClick={() => d.changeColor(color)}
                aria-label={`Color ${color}`}
                aria-pressed={d.color === color}
              >
                {d.color === color && (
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
          <RecentColors d={d} />
          <label className="custom-color">
            <Icon name="plus" size={18} />
            <span>Pick a custom color</span>
            <input
              type="color"
              value={d.color}
              onChange={(event) => d.changeColor(event.target.value)}
              aria-label="Custom color"
            />
          </label>
          {highlighting && (
            <label className="assist-title">
              <span>Snap to text</span>
              <span className="switch">
                <input
                  type="checkbox"
                  checked={d.snapToText}
                  onChange={(e) => d.setSnapToText(e.target.checked)}
                />
                <span />
              </span>
            </label>
          )}
          {isShape && (
            <div className="segmented-control">
              <button
                className={!d.filled ? "active" : ""}
                aria-pressed={!d.filled}
                onClick={() => d.setFilled(false)}
              >
                Outline
              </button>
              <button
                className={d.filled ? "active" : ""}
                aria-pressed={d.filled}
                onClick={() => d.setFilled(true)}
              >
                Fill
              </button>
            </div>
          )}
          {(d.tool === "pencil" || d.tool === "marker") && (
            <div className="smoothing-settings">
              <label className="range-label">
                Smoothing<span>{Math.round(d.smoothing * 100)} %</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={d.smoothing}
                  onChange={(e) => d.setSmoothing(Number(e.target.value))}
                  aria-label="Stroke smoothing"
                />
              </label>
              <div className="range-extremes">
                <span>Direct</span>
                <span>Smooth</span>
              </div>
            </div>
          )}
        </>
      )}
      {d.selected && (
        <section className="selection-settings">
          <label className="range-label">
            Opacity<span>{d.opacity} %</span>
            <input
              type="range"
              min="5"
              max="100"
              step="5"
              value={d.opacity}
              onChange={(e) => d.changeOpacity(Number(e.target.value))}
              aria-label="Selection opacity"
            />
          </label>
          {(d.selected instanceof ActiveSelection || d.selected.userGroup) && (
            <button
              className="secondary-button"
              onClick={() => d.changeGroup(!!d.selected?.userGroup)}
            >
              {d.selected.userGroup ? "Ungroup selection" : "Group selection"}
            </button>
          )}
          <div className="segmented-control">
            <button type="button" onClick={() => d.copyObjects()}>
              Copy
            </button>
            <button type="button" onClick={() => d.copyObjects(true)}>
              Cut
            </button>
          </div>
          <div className="selection-actions">
            <IconButton
              icon="copy"
              label="Duplicate selection"
              onClick={() => void d.duplicate()}
            />
            <IconButton
              icon="arrowUp"
              label="Bring selection forward"
              onClick={() => d.reorder(true)}
            />
            <IconButton
              icon="arrowDown"
              label="Send selection backward"
              onClick={() => d.reorder(false)}
            />
            <IconButton
              icon="trash"
              label="Delete selection"
              onClick={d.remove}
            />
          </div>
        </section>
      )}
      <section className={`assist-card ${d.assist ? "enabled" : ""}`}>
        <div className="assist-title">
          <Icon name="spark" size={18} />
          <span>Shape assist</span>
          <label className="switch">
            <input
              type="checkbox"
              checked={d.assist}
              onChange={(e) => d.setAssist(e.target.checked)}
              aria-label="Enable shape assistance"
            />
            <span />
          </label>
        </div>
        <p>Straightens pencil lines and rectangles when you finish a stroke.</p>
      </section>
    </section>
  );
}
