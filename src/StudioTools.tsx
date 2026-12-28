import { memo, type CSSProperties } from "react";
import { Icon } from "./icons";
import {
  ANNOTATION_CONTROLS,
  TOOLS,
  type Setter,
  type StudioMenu,
  type StudioScreen,
  type ToggleMenu,
} from "./studioControls";
import {
  useStudioBooks,
  useStudioSelection,
  useStudioTools,
} from "./studioContexts";
import { StudioToolSettings } from "./StudioToolSettings";
import type { Tool } from "./useDrawing";
import { t } from "./i18n";

type ToolItem = (typeof TOOLS | typeof ANNOTATION_CONTROLS)[number];
const all: ToolItem[] = [...TOOLS, ...ANNOTATION_CONTROLS];
const pick = (...ids: Tool[]) =>
  ids.map((id) => all.find((item) => item.id === id)!);
const drawing = pick("select", "pencil", "marker", "eraser");
const shapes = pick("rectangle", "ellipse", "line", "arrow");
const [text] = pick("text");
const docked = [...drawing, ...shapes, text];
const coloured: Tool[] = ["pencil", "marker", ...shapes.map(({ id }) => id)];

export const StudioTools = memo(function StudioTools({
  screen,
  menu,
  toggleMenu,
  setMenu,
  rows,
  setRows,
  columns,
  setColumns,
  settingsCollapsed,
  setSettingsCollapsed,
  openTableEditor,
  openInsert,
  shortcut,
}: {
  screen: StudioScreen;
  menu: StudioMenu;
  toggleMenu: ToggleMenu;
  setMenu: Setter<StudioMenu>;
  rows: number;
  setRows: Setter<number>;
  columns: number;
  setColumns: Setter<number>;
  settingsCollapsed: boolean;
  setSettingsCollapsed: Setter<boolean>;
  openTableEditor: () => void;
  openInsert: (typing: boolean, button?: HTMLElement) => void;
  shortcut: (id: string) => string;
}) {
  const tools = useStudioTools();
  const { loading } = useStudioBooks();
  const selection = useStudioSelection();
  const title = (label: string, id: string) =>
    shortcut(id) ? `${label} (${shortcut(id)})` : label;
  const current = all.find((item) => item.id === tools.tool);
  const shape = shapes.find((item) => item === current);
  function choose(item: ToolItem) {
    tools.setTool(item.id);
    setMenu(null);
  }
  const direct = (item: ToolItem) => (
    <button
      key={item.id}
      className={`tool-button ${item === current ? "selected" : ""}`}
      aria-label={title(item.label, item.id)}
      aria-pressed={item === current}
      disabled={loading}
      onClick={() => choose(item)}
    >
      <Icon name={item.icon} />
      <span className="tool-tooltip">
        {item.label} {shortcut(item.id) && <kbd>{shortcut(item.id)}</kbd>}
      </span>
    </button>
  );
  const settingsLabel = settingsCollapsed
    ? t("Show tool settings")
    : t("Hide tool settings");
  return (
    <div className="dock-area" inert={screen !== "book"}>
      <StudioToolSettings
        settingsCollapsed={settingsCollapsed}
        shortcut={shortcut}
        openTableEditor={openTableEditor}
      />
      {menu === "table" && (
        <form
          className="popover table-popover"
          role="region"
          aria-label={t("Insert table")}
          onSubmit={(event) => {
            event.preventDefault();
            selection.addTable(rows, columns);
            setMenu(null);
          }}
        >
          <h2>{t("Insert table")}</h2>
          <div className="table-inputs">
            <label>
              {t("Rows")}
              <input
                type="number"
                min="1"
                max="12"
                value={rows}
                onChange={(e) =>
                  setRows(
                    Math.max(1, Math.min(12, Number(e.target.value) || 1)),
                  )
                }
              />
            </label>
            <label>
              {t("Columns")}
              <input
                type="number"
                min="1"
                max="8"
                value={columns}
                onChange={(e) =>
                  setColumns(
                    Math.max(1, Math.min(8, Number(e.target.value) || 1)),
                  )
                }
              />
            </label>
          </div>
          <div
            className="table-preview"
            style={{ gridTemplateColumns: `repeat(${columns},1fr)` }}
          >
            {Array.from({ length: rows * columns }, (_, i) => (
              <span key={i} />
            ))}
          </div>
          <button className="primary-button full-width" type="submit">
            {t("Insert table")}
          </button>
        </form>
      )}
      <div className="dock" role="toolbar" aria-label={t("Drawing tools")}>
        {drawing.map(direct)}
        <div className="menu-anchor">
          <button
            className={`tool-button ${shape ? "selected" : ""}`}
            aria-label={t("Shapes")}
            aria-describedby="shapes-hint"
            aria-expanded={menu === "shapes"}
            onClick={() => toggleMenu("shapes")}
            disabled={loading}
          >
            <Icon name={shape?.icon ?? "shapes"} />
            <span className="tool-tooltip" id="shapes-hint">
              {shape ? title(shape.label, shape.id) : t("Shapes")}
            </span>
          </button>
          {menu === "shapes" && (
            <section
              className="popover shapes-popover"
              aria-label={t("Shapes")}
            >
              {shapes.map((item) => (
                <button
                  key={item.id}
                  className="menu-item"
                  aria-label={title(item.label, item.id)}
                  aria-pressed={item === current}
                  onClick={() => choose(item)}
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                  {shortcut(item.id) && <kbd>{shortcut(item.id)}</kbd>}
                </button>
              ))}
            </section>
          )}
        </div>
        {direct(text)}
        <span className="dock-divider" />
        <button
          type="button"
          className="tool-button settings-toggle"
          onClick={() => {
            setSettingsCollapsed((collapsed) => !collapsed);
            setMenu(null);
          }}
          aria-label={settingsLabel}
          aria-expanded={!settingsCollapsed}
          aria-controls="tool-settings"
        >
          {coloured.includes(tools.tool) ? (
            <span
              className="ink-dot"
              style={
                {
                  "--ink-colour": tools.color,
                  "--ink-size": `${Math.min(20, 6 + tools.strokeWidth)}px`,
                } as CSSProperties
              }
            />
          ) : (
            <Icon name="settings" />
          )}
          <span className="tool-tooltip">
            {title(settingsLabel, "tool-settings")}
          </span>
        </button>
        {/* A tool taken from the + menu stays in the dock while it is in use. */}
        {current && !docked.includes(current) && direct(current)}
        <button
          type="button"
          className="tool-button dock-add"
          aria-label={
            shortcut("insert-menu")
              ? t("Insert menu ({shortcut})", {
                  shortcut: shortcut("insert-menu"),
                })
              : t("Insert menu")
          }
          // The on-screen keyboard would cover the choices.
          onClick={(event) =>
            openInsert(
              !matchMedia("(pointer: coarse)").matches,
              event.currentTarget,
            )
          }
          disabled={loading}
        >
          <Icon name="plus" />
          <span className="tool-tooltip">
            {t("Insert")}{" "}
            {shortcut("insert-menu") && <kbd>{shortcut("insert-menu")}</kbd>}
          </span>
        </button>
      </div>
    </div>
  );
});
