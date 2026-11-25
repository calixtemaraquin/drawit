import { Icon } from "./icons";
import {
  ANNOTATION_CONTROLS,
  TOOLS,
  type Setter,
  type StudioDrawing,
  type StudioMenu,
  type StudioScreen,
  type ToggleMenu,
} from "./studioControls";
import { StudioToolSettings } from "./StudioToolSettings";

export function StudioTools({
  d,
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
  shortcut,
}: {
  d: StudioDrawing;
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
  shortcut: (id: string) => string;
}) {
  const annotation = ANNOTATION_CONTROLS.find((tool) => tool.id === d.tool);
  return (
    <aside
      className="studio-sidebar"
      aria-label="Tools and settings"
      inert={screen !== "book"}
    >
      <div
        className="tool-rail"
        role="toolbar"
        aria-label="Drawing tools"
        aria-orientation="vertical"
      >
        {TOOLS.map((tool, index) => (
          <button
            type="button"
            key={tool.id}
            className={`tool-button ${d.tool === tool.id ? "selected" : ""} ${index === 2 || index === 5 ? "tool-section-start" : ""}`}
            onClick={() => {
              d.setTool(tool.id);
              setMenu(null);
            }}
            aria-label={
              shortcut(tool.id)
                ? `${tool.label} (${shortcut(tool.id)})`
                : tool.label
            }
            aria-pressed={d.tool === tool.id}
            disabled={d.loading}
            title={
              shortcut(tool.id)
                ? `${tool.label} (${shortcut(tool.id)})`
                : tool.label
            }
          >
            <Icon name={tool.icon} size={20} />
            <span className="tool-tooltip">
              {tool.label}
              {shortcut(tool.id) && <kbd>{shortcut(tool.id)}</kbd>}
            </span>
          </button>
        ))}
        <div className="table-anchor">
          <button
            type="button"
            className={`tool-button ${annotation ? "selected" : ""}`}
            aria-label="Annotation tools"
            aria-expanded={menu === "annotations"}
            onClick={() => toggleMenu("annotations")}
            disabled={d.loading}
          >
            <Icon name={annotation?.icon || "annotations"} size={20} />
            <span className="tool-tooltip">Annotation tools</span>
          </button>
          {menu === "annotations" && (
            <section
              className="popover table-popover annotation-popover"
              aria-label="Annotation tools"
            >
              {ANNOTATION_CONTROLS.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  aria-pressed={d.tool === tool.id}
                  onClick={() => {
                    d.setTool(tool.id);
                    setMenu(null);
                    if (tool.id !== "note") setSettingsCollapsed(false);
                    if (
                      tool.id === "signature" &&
                      !d.annotations.signature.length
                    )
                      d.annotations.setSignatureOpen(true);
                  }}
                >
                  <Icon name={tool.icon} size={18} /> {tool.label}
                  {shortcut(tool.id) && <kbd>{shortcut(tool.id)}</kbd>}
                </button>
              ))}
            </section>
          )}
        </div>
        <div className="table-anchor">
          <button
            type="button"
            className={`tool-button ${menu === "table" ? "selected" : ""}`}
            aria-label="Insert table"
            aria-expanded={menu === "table"}
            onClick={() => toggleMenu("table")}
            disabled={d.loading}
          >
            <Icon name="table" size={20} />
            <span className="tool-tooltip">Table</span>
          </button>
          {menu === "table" && (
            <section
              className="popover table-popover"
              aria-label="Insert table"
            >
              <h2>Insert table</h2>
              <div className="table-inputs">
                <label>
                  Rows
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
                  Columns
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
              <button
                className="primary-button full-width"
                onClick={() => {
                  d.addTable(rows, columns);
                  setMenu(null);
                }}
              >
                Insert table
              </button>
            </section>
          )}
        </div>
        <button
          type="button"
          className="tool-button settings-toggle tool-section-start"
          onClick={() => {
            setSettingsCollapsed((collapsed) => !collapsed);
            setMenu(null);
          }}
          aria-label={
            settingsCollapsed ? "Show tool settings" : "Hide tool settings"
          }
          aria-expanded={!settingsCollapsed}
          aria-controls="tool-settings"
          title={
            settingsCollapsed ? "Show tool settings" : "Hide tool settings"
          }
        >
          <Icon
            name={settingsCollapsed ? "panelOpen" : "panelClose"}
            size={20}
          />
          <span className="tool-tooltip">
            {settingsCollapsed ? "Show tool settings" : "Hide tool settings"}
          </span>
        </button>
      </div>
      <StudioToolSettings
        d={d}
        settingsCollapsed={settingsCollapsed}
        shortcut={shortcut}
        openTableEditor={openTableEditor}
      />
    </aside>
  );
}
