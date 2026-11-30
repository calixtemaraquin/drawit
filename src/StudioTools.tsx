import {
  useStudioAnnotations,
  useStudioTools,
  useStudioBooks,
  useStudioSelection,
} from "./studioContexts";
import { memo } from "react";
import { useMobileLayout } from "./mobileLayout";
import { Icon, type IconName } from "./icons";
import {
  ANNOTATION_CONTROLS,
  TOOLS,
  type Setter,
  type StudioMenu,
  type StudioScreen,
  type ToggleMenu,
} from "./studioControls";
import { StudioToolSettings } from "./StudioToolSettings";
import { t } from "./i18n";

const drawingTools = TOOLS.slice(0, 5);
const shapeTools = TOOLS.slice(5, 8);
const readingTools = TOOLS.slice(8);
type ToolItem = (typeof TOOLS | typeof ANNOTATION_CONTROLS)[number];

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
  shortcut: (id: string) => string;
}) {
  const annotations = useStudioAnnotations();
  const tools = useStudioTools();
  const bookState = useStudioBooks();
  const selection = useStudioSelection();
  const mobile = useMobileLayout();
  const title = (label: string, id: string) =>
    shortcut(id) ? `${label} (${shortcut(id)})` : label;
  function choose(item: ToolItem) {
    tools.setTool(item.id);
    setMenu(null);
    if (
      ANNOTATION_CONTROLS.some((tool) => tool.id === item.id) &&
      item.id !== "note"
    )
      setSettingsCollapsed(false);
    if (item.id === "signature" && !annotations.signature.length)
      annotations.setSignatureOpen(true);
  }
  function direct(item: ToolItem) {
    const label = title(item.label, item.id);
    return (
      <button
        key={item.id}
        className={`tool-button ${tools.tool === item.id ? "selected" : ""}`}
        aria-label={label}
        title={label}
        aria-pressed={tools.tool === item.id}
        disabled={bookState.loading}
        onClick={() => choose(item)}
      >
        <Icon name={item.icon} />
        <span className="tool-tooltip">
          {item.label} {shortcut(item.id) && <kbd>{shortcut(item.id)}</kbd>}
        </span>
      </button>
    );
  }
  function toolMenu(
    id: "annotations" | "shapes" | "reading",
    label: string,
    icon: IconName,
    items: readonly ToolItem[],
  ) {
    const active = items.find((item) => item.id === tools.tool);
    const hint = active ? title(active.label, active.id) : label;
    return (
      <div className="table-anchor">
        <button
          className={`tool-button ${active ? "selected" : ""}`}
          aria-label={label}
          title={hint}
          aria-expanded={menu === id}
          onClick={() => toggleMenu(id)}
          disabled={bookState.loading}
        >
          <Icon name={active?.icon ?? icon} />
          <span className="tool-tooltip">{hint}</span>
        </button>
        {menu === id && (
          <section
            className="popover table-popover annotation-popover"
            aria-label={label}
          >
            {items.map((item) => (
              <button
                key={item.id}
                title={title(item.label, item.id)}
                aria-pressed={tools.tool === item.id}
                onClick={() => choose(item)}
              >
                <Icon name={item.icon} size={18} />
                {item.label}
                {shortcut(item.id) && <kbd>{shortcut(item.id)}</kbd>}
              </button>
            ))}
            {id === "reading" && (
              <button
                title={title("Insert table", "table")}
                onClick={() => setMenu("table")}
              >
                <Icon name="table" size={18} />
                {t("Insert table")}{" "}
                {shortcut("table") && <kbd>{shortcut("table")}</kbd>}
              </button>
            )}
          </section>
        )}
      </div>
    );
  }
  return (
    <aside
      className="studio-sidebar"
      aria-label={t("Tools and settings")}
      inert={screen !== "book"}
    >
      <div
        className="tool-rail"
        role="toolbar"
        aria-label={t("Drawing tools")}
        aria-orientation={mobile ? "horizontal" : "vertical"}
      >
        <div className="tool-block" role="group" aria-label={t("Drawing")}>
          {drawingTools.map(direct)}
        </div>
        <div
          className="tool-block"
          role="group"
          aria-label={t("Shapes and text")}
        >
          {mobile
            ? toolMenu("shapes", t("Shapes and text"), "shapes", shapeTools)
            : shapeTools.map(direct)}
        </div>
        <div
          className="tool-block"
          role="group"
          aria-label={t("Annotations and reading")}
        >
          {toolMenu(
            "annotations",
            t("Annotation tools"),
            "annotations",
            ANNOTATION_CONTROLS,
          )}
          {mobile
            ? toolMenu(
                "reading",
                t("Reading and tables"),
                "books",
                readingTools,
              )
            : readingTools.map(direct)}
          <div className={mobile ? "mobile-table-anchor" : "table-anchor"}>
            {!mobile && (
              <button
                type="button"
                className={`tool-button ${menu === "table" ? "selected" : ""}`}
                aria-label={t("Insert table")}
                title={title("Insert table", "table")}
                aria-expanded={menu === "table"}
                onClick={() => toggleMenu("table")}
                disabled={bookState.loading}
              >
                <Icon name="table" size={20} />
                <span className="tool-tooltip">
                  {title("Insert table", "table")}
                </span>
              </button>
            )}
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
                          Math.max(
                            1,
                            Math.min(12, Number(e.target.value) || 1),
                          ),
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
          </div>
        </div>
        <button
          type="button"
          className="tool-button settings-toggle"
          onClick={() => {
            setSettingsCollapsed((collapsed) => !collapsed);
            setMenu(null);
          }}
          aria-label={
            settingsCollapsed
              ? t("Show tool settings")
              : t("Hide tool settings")
          }
          aria-expanded={!settingsCollapsed}
          aria-controls="tool-settings"
          title={title(
            settingsCollapsed
              ? t("Show tool settings")
              : t("Hide tool settings"),
            "tool-settings",
          )}
        >
          <Icon
            name={settingsCollapsed ? "panelOpen" : "panelClose"}
            size={20}
          />
          <span className="tool-tooltip">
            {title(
              settingsCollapsed
                ? t("Show tool settings")
                : t("Hide tool settings"),
              "tool-settings",
            )}
          </span>
        </button>
      </div>
      <StudioToolSettings
        settingsCollapsed={settingsCollapsed}
        shortcut={shortcut}
        openTableEditor={openTableEditor}
      />
    </aside>
  );
});
