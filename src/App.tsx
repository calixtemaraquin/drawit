import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";
import LibraryHome from "./LibraryHome";
import { DEFAULT_HIGHLIGHTER_COLOR, useDrawing, type Tool } from "./useDrawing";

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
const TOOLS: { id: Tool; icon: IconName; label: string; key: string }[] = [
  { id: "select", icon: "cursor", label: "Select", key: "V" },
  { id: "hand", icon: "hand", label: "Pan", key: "H" },
  { id: "pencil", icon: "pencil", label: "Pencil", key: "B" },
  { id: "marker", icon: "marker", label: "Highlighter", key: "M" },
  { id: "eraser", icon: "eraser", label: "Eraser", key: "E" },
  { id: "rectangle", icon: "rectangle", label: "Rectangle", key: "R" },
  { id: "ellipse", icon: "circle", label: "Ellipse", key: "O" },
  { id: "text", icon: "text", label: "Text", key: "T" },
];
type Menu = "export" | "sheets" | "table" | null;

function IconButton({
  icon,
  label,
  onClick,
  disabled,
  active,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={`icon-button ${active ? "active" : ""}`}
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

export default function App() {
  const d = useDrawing();
  const [menu, setMenu] = useState<Menu>(null);
  const [grid, setGrid] = useState(false);
  const [help, setHelp] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [settingsCollapsed, setSettingsCollapsed] = useState(true);
  const [screen, setScreen] = useState<"home" | "project" | "book">("home");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [tableEditorOpen, setTableEditorOpen] = useState(false);
  const [tableDraft, setTableDraft] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [rows, setRows] = useState(3);
  const [columns, setColumns] = useState(3);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const tableDialog = useRef<HTMLDialogElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const currentIndex = d.pages.findIndex((page) => page.id === d.activePage);
  const currentPage = d.pages[currentIndex];
  const currentTool = TOOLS.find((tool) => tool.id === d.tool)!;
  const erasing = d.tool === "eraser";
  const highlighting = d.tool === "marker";
  const isShape =
    d.tool === "rectangle" ||
    d.tool === "ellipse" ||
    ["rect", "ellipse", "circle"].includes(
      d.selected?.type.toLowerCase() || "",
    );
  const empty = !d.objects.length && !currentPage?.document && !d.loading;
  const toggleMenu = (next: Exclude<Menu, null>) =>
    setMenu((current) => (current === next ? null : next));

  useEffect(() => {
    if (help) helpDialog.current?.showModal();
  }, [help]);
  useEffect(() => {
    document.body.dataset.drawitScreen = screen;
    return () => {
      delete document.body.dataset.drawitScreen;
    };
  }, [screen]);
  useEffect(() => {
    if (tableEditorOpen && !tableDialog.current?.open)
      tableDialog.current?.showModal();
  }, [tableEditorOpen]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        target.closest(
          'input, textarea, select, dialog, [contenteditable="true"]',
        )
      )
        return;
      if (event.key === "?") {
        event.preventDefault();
        setMenu(null);
        setHelp(true);
      }
      if (event.key === "Escape") setMenu(null);
      if (
        event.key === "Tab" &&
        !event.shiftKey &&
        (uiHidden || target === document.body || target.tagName === "CANVAS")
      ) {
        event.preventDefault();
        setMenu(null);
        setUiHidden((hidden) => !hidden);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [uiHidden]);

  function openImport() {
    if (!d.loading) importInput.current?.click();
  }
  async function importFile(file: File) {
    if (/\.pdf$/i.test(file.name) || file.type === "application/pdf")
      await d.importPdf(file);
    else if (/\.json$/i.test(file.name)) await d.importProject(file);
    else if (file.type.startsWith("image/")) await d.importImage(file);
    else d.notify("Choose a PDF, an image, or a .drawit.json file.");
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      d.notify("Full screen is unavailable. Try F11.");
    }
  }
  function openTableEditor() {
    if (!d.selectedTable) return;
    setTableDraft([...d.selectedTable.cells]);
    setMenu(null);
    setTableEditorOpen(true);
  }
  function openBook(id: string) {
    void d.openProject(id).then((opened) => {
      if (opened) {
        setFolderId(d.library.find((book) => book.id === id)?.folderId || null);
        setScreen("book");
      }
    });
  }
  async function createBook(name: string, projectId: string) {
    const created = await d.createProject(name, projectId);
    if (created) {
      setFolderId(projectId);
      setScreen("book");
    }
    return created;
  }

  return (
    <div
      className={`app ${uiHidden ? "hide-controls" : ""} ${settingsCollapsed ? "settings-collapsed" : ""}`}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node))
          setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) void importFile(file);
      }}
    >
      <input
        ref={importInput}
        data-testid="import-file"
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp,image/svg+xml,.json"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) void importFile(file);
          event.currentTarget.value = "";
        }}
      />

      {!uiHidden && (
        <>
          <header className="app-header" inert={screen !== "book"}>
            <button
              className="brand"
              onClick={() => {
                void d.flushProject().then((saved) => {
                  if (saved) setScreen("home");
                });
              }}
              aria-label="Library"
            >
              <span className="brand-mark">
                <Icon name="pencil" size={22} />
              </span>
              <span>
                drawit<span className="brand-dot">.</span>
              </span>
            </button>
            <div className="project-info">
              <input
                value={d.name}
                maxLength={60}
                onChange={(event) => d.rename(event.target.value)}
                onBlur={() => void d.flushProject()}
                aria-label="Book name"
                disabled={d.loading}
              />
              <span
                className={`save-status ${d.saveState === "Saved on this device" ? "saved" : ""}`}
                title={d.saveState}
              >
                <span aria-hidden="true" />
                <span>{d.saveState}</span>
              </span>
            </div>
            <div className="header-actions">
              <button
                className="secondary-button library-button"
                onClick={() => {
                  void d.flushProject().then((saved) => {
                    if (!saved) return;
                    setMenu(null);
                    setFolderId(
                      d.library.find((book) => book.id === d.projectId)
                        ?.folderId || null,
                    );
                    setScreen("project");
                  });
                }}
                aria-label="Project books"
                title="Project books"
                disabled={d.loading}
              >
                <Icon name="folder" size={18} />
                <span>Project books</span>
              </button>
              <button
                className="secondary-button import-button"
                onClick={openImport}
                disabled={d.loading}
                aria-label="Import a file"
                title="Import a file"
              >
                <Icon name="import" size={17} />
                <span>Import</span>
              </button>
              <div className="export-anchor">
                <button
                  className="primary-button"
                  onClick={() => toggleMenu("export")}
                  aria-expanded={menu === "export"}
                  aria-label="Export"
                  disabled={d.loading}
                >
                  <Icon name="download" size={17} />
                  <span>Export</span>
                  <Icon name="chevron" size={14} />
                </button>
                {menu === "export" && (
                  <section
                    className="popover export-popover"
                    aria-label="Export book"
                  >
                    <h2>Export</h2>
                    <button
                      className="menu-item"
                      onClick={() => {
                        void d.exportPdf();
                        setMenu(null);
                      }}
                    >
                      <Icon name="page" />
                      <span>
                        Book as PDF
                        <small>Includes all sheets and annotations</small>
                      </span>
                    </button>
                    <button
                      className="menu-item"
                      onClick={() => {
                        void d.exportPng();
                        setMenu(null);
                      }}
                    >
                      <Icon name="image" />
                      <span>Current sheet as PNG</span>
                    </button>
                    <div className="menu-separator" />
                    <button
                      className="menu-item"
                      onClick={() => {
                        d.exportProject();
                        setMenu(null);
                      }}
                    >
                      <Icon name="folder" />
                      <span>
                        Editable Drawit book
                        <small>Reopen in Drawit to keep editing</small>
                      </span>
                      <kbd>⌃ S</kbd>
                    </button>
                  </section>
                )}
              </div>
            </div>
          </header>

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
                  aria-label={`${tool.label} (${tool.key})`}
                  aria-pressed={d.tool === tool.id}
                  disabled={d.loading}
                  title={`${tool.label} (${tool.key})`}
                >
                  <Icon name={tool.icon} size={21} />
                  <span className="tool-tooltip">
                    {tool.label}
                    <kbd>{tool.key}</kbd>
                  </span>
                </button>
              ))}
              <div className="table-anchor">
                <button
                  type="button"
                  className={`tool-button ${menu === "table" ? "selected" : ""}`}
                  aria-label="Insert table"
                  aria-expanded={menu === "table"}
                  onClick={() => toggleMenu("table")}
                  disabled={d.loading}
                >
                  <Icon name="table" size={21} />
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
                              Math.max(
                                1,
                                Math.min(12, Number(e.target.value) || 1),
                              ),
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
                              Math.max(
                                1,
                                Math.min(8, Number(e.target.value) || 1),
                              ),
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
                  settingsCollapsed
                    ? "Show tool settings"
                    : "Hide tool settings"
                }
                aria-expanded={!settingsCollapsed}
                aria-controls="tool-settings"
                title={
                  settingsCollapsed
                    ? "Show tool settings"
                    : "Hide tool settings"
                }
              >
                <Icon
                  name={settingsCollapsed ? "panelOpen" : "panelClose"}
                  size={19}
                />
                <span className="tool-tooltip">
                  {settingsCollapsed
                    ? "Show tool settings"
                    : "Hide tool settings"}
                </span>
              </button>
            </div>
            <section
              id="tool-settings"
              className="tool-settings"
              aria-label="Tool settings"
              hidden={settingsCollapsed}
            >
              <div className="settings-title">
                <h1>{currentTool.label}</h1>
                <kbd>{currentTool.key}</kbd>
              </div>
              {d.selectedTable && (
                <button className="table-edit-button" onClick={openTableEditor}>
                  <Icon name="table" size={17} />
                  Edit cells
                </button>
              )}
              {erasing ? (
                <>
                  <div className="brush-preview eraser-preview">
                    <Icon name="eraser" size={56} />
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
                  <p className="settings-note">
                    Release to apply the eraser. It affects annotations only on
                    PDF sheets.
                  </p>
                  <div className="shortcut-tip">
                    <kbd>[</kbd>
                    <kbd>]</kbd>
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
                          highlighting
                            ? Math.max(12, d.strokeWidth * 4)
                            : d.strokeWidth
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
                    {(highlighting ? HIGHLIGHTER_COLORS : COLORS).map(
                      (color) => (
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
                              size={13}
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
                      ),
                    )}
                  </div>
                  <label className="custom-color">
                    <Icon name="plus" size={14} />
                    <span>Pick a custom color</span>
                    <input
                      type="color"
                      value={d.color}
                      onChange={(event) => d.changeColor(event.target.value)}
                      aria-label="Custom color"
                    />
                  </label>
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
                          onChange={(e) =>
                            d.setSmoothing(Number(e.target.value))
                          }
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
                  <Icon name="spark" size={17} />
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
                <p>
                  Straightens pencil lines and rectangles when you finish a
                  stroke.
                </p>
              </section>
            </section>
          </aside>
        </>
      )}

      <main
        className="workspace"
        aria-label="Drawing sheet"
        aria-busy={d.loading}
        inert={screen !== "book"}
      >
        <div className="workspace-caption">
          <span>
            <Icon name={currentPage?.document ? "page" : "pencil"} size={13} />
            {currentPage?.name}
          </span>
          {currentPage?.document && <span>PDF background is locked</span>}
        </div>
        <div
          className={`sheet-surface ${grid ? "paper-grid" : ""} ${d.pageMotion ? `motion-${d.pageMotion}` : ""} ${d.loading ? "sheet-busy" : ""}`}
          ref={d.stageEl}
          style={
            grid
              ? {
                  backgroundSize: `${24 * d.view.zoom}px ${24 * d.view.zoom}px`,
                  backgroundPosition: `${d.view.x}px ${d.view.y}px`,
                }
              : undefined
          }
        >
          <canvas ref={d.canvasEl} aria-label="Drawing canvas" />
          {currentPage?.document && (
            <div
              className="document-boundary"
              style={{
                left: d.view.x,
                top: d.view.y,
                width: currentPage.width * d.view.zoom,
                height: currentPage.height * d.view.zoom,
              }}
            />
          )}
          <div ref={d.cursorEl} className="eraser-cursor" />
          {empty && !uiHidden && (
            <div className="empty-canvas">
              <div className="empty-doodle">
                <svg
                  width="96"
                  height="64"
                  viewBox="0 0 96 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M8 48C24 52 20 9 41 17S39 56 60 43 69 12 87 20"
                    stroke="#a7b6e7"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <path
                    d="m77 9 10 11-14 2"
                    stroke="#a7b6e7"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <h2>Start drawing</h2>
              <div className="empty-actions">
                <button onClick={openImport}>
                  <Icon name="import" size={15} />
                  Annotate a file
                </button>
                <button onClick={() => void d.createExample()}>
                  Open sample sheet
                  <Icon name="right" size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
        {d.loading && (
          <div className="operation-overlay" role="status">
            <span className="spinner" />
            <span>{d.operation || "Loading sheet…"}</span>
          </div>
        )}
      </main>

      {!uiHidden && (
        <footer className="statusbar" inert={screen !== "book"}>
          <div className="history-controls">
            <IconButton
              icon="undo"
              label="Undo (Ctrl+Z)"
              onClick={d.undo}
              disabled={!d.historyState.undo || d.loading}
            />
            <IconButton
              icon="redo"
              label="Redo (Ctrl+Shift+Z)"
              onClick={d.redo}
              disabled={!d.historyState.redo || d.loading}
            />
            <span className="status-divider" />
            <IconButton
              icon="help"
              label="Help and shortcuts"
              onClick={() => setHelp(true)}
            />
          </div>
          <div className="sheet-controls">
            <IconButton
              icon="left"
              label="Previous sheet"
              onClick={() => d.adjacentPage(-1)}
              disabled={currentIndex === 0 || d.loading}
            />
            <button
              className="sheet-picker"
              onClick={() => toggleMenu("sheets")}
              aria-expanded={menu === "sheets"}
              aria-label={`Sheets ${currentIndex + 1} / ${d.pages.length}`}
            >
              <Icon name="layers" size={16} />
              <span>Sheets</span>
              <span className="sheet-count">
                {currentIndex + 1} / {d.pages.length}
              </span>
              <Icon name="chevron" size={12} />
            </button>
            <IconButton
              icon="right"
              label="Next sheet"
              onClick={() => d.adjacentPage(1)}
              disabled={currentIndex === d.pages.length - 1 || d.loading}
            />
            <IconButton
              icon="plus"
              label="New sheet (Ctrl+Enter)"
              onClick={d.addPage}
              disabled={d.loading}
            />
            {menu === "sheets" && (
              <section
                className="popover sheets-popover"
                aria-label="Choose a sheet"
              >
                <h2>
                  Sheets
                  <span>
                    {d.pages.length} {d.pages.length === 1 ? "sheet" : "sheets"}
                  </span>
                </h2>
                <label className="sheet-rename">
                  Sheet name
                  <input
                    value={currentPage?.name || ""}
                    maxLength={60}
                    onChange={(event) =>
                      d.renamePage(d.activePage, event.target.value)
                    }
                    onBlur={() => void d.flushProject()}
                    aria-label="Sheet name"
                    disabled={d.loading}
                  />
                </label>
                <label className="sheet-rename">
                  New sheet size
                  <select
                    value={d.sheetSize}
                    onChange={(event) =>
                      d.setSheetSize(
                        event.target.value === "a4" ? "a4" : "landscape",
                      )
                    }
                    disabled={d.loading}
                  >
                    <option value="landscape">Landscape (1600 × 1000)</option>
                    <option value="a4">A4 portrait (595 × 842)</option>
                  </select>
                </label>
                <div className="sheet-list">
                  {d.pages.map((page, index) => (
                    <button
                      className={`sheet-list-item ${page.id === d.activePage ? "selected" : ""}`}
                      key={page.id}
                      disabled={d.loading}
                      onClick={() => {
                        void d.switchPage(page.id);
                        setMenu(null);
                      }}
                      aria-pressed={page.id === d.activePage}
                    >
                      <Icon
                        name={page.document ? "page" : "pencil"}
                        size={16}
                      />
                      <span>{page.name}</span>
                      <small>{index + 1}</small>
                    </button>
                  ))}
                </div>
                <div className="menu-separator" />
                <button
                  className="menu-item"
                  onClick={() => {
                    void d.deletePage();
                    setMenu(null);
                  }}
                  disabled={d.loading}
                >
                  <Icon name="trash" size={16} />
                  Delete this sheet
                </button>
                {d.deletedPages.length > 0 && (
                  <button
                    className="menu-item"
                    onClick={() => {
                      void d.restoreDeletedPage();
                      setMenu(null);
                    }}
                    disabled={d.loading}
                  >
                    <Icon name="undo" size={16} />
                    Restore last deleted sheet
                  </button>
                )}
              </section>
            )}
          </div>
          <span className="canvas-hint">
            Space to pan <span>·</span> Scroll to zoom
          </span>
          <div className="view-controls">
            <IconButton
              icon="grid"
              label="Toggle grid"
              onClick={() => setGrid((value) => !value)}
              active={grid}
            />
            <span className="status-divider" />
            <IconButton
              icon="minus"
              label="Zoom out"
              onClick={() => d.zoom(1 / 1.2)}
            />
            <button
              className="zoom-value"
              onClick={d.fit}
              title="Reset view (0)"
            >
              {Math.round(d.view.zoom * 100)} %
            </button>
            <IconButton
              icon="plus"
              label="Zoom in"
              onClick={() => d.zoom(1.2)}
            />
            <IconButton
              icon="expand"
              label="Full screen"
              onClick={() => void toggleFullscreen()}
            />
          </div>
        </footer>
      )}
      {uiHidden && (
        <button
          className="reveal-tools"
          onClick={() => setUiHidden(false)}
          aria-label="Show tools (Tab)"
        >
          <Icon name="more" size={20} />
        </button>
      )}
      {menu && (
        <button
          className="menu-backdrop"
          aria-label="Close menu"
          onClick={() => setMenu(null)}
        />
      )}
      {d.toast && (
        <div role="status" className="toast">
          <Icon name="check" size={16} />
          <span>{d.toast.message}</span>
          {d.toast.deletedSheetId &&
            d.toast.deletedSheetId === d.deletedPages.at(-1)?.page.id && (
              <button
                onClick={() => void d.restoreDeletedPage()}
                disabled={d.loading}
              >
                Restore
              </button>
            )}
        </div>
      )}
      {dragging && (
        <div className="drop-overlay">
          <Icon name="import" size={40} />
          <h2>Drop a file here</h2>
          <p>PDF, image, or Drawit file</p>
        </div>
      )}
      {tableEditorOpen && d.selectedTable && (
        <dialog
          ref={tableDialog}
          className="table-dialog"
          aria-labelledby="table-editor-title"
          onCancel={() => setTableEditorOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) setTableEditorOpen(false);
          }}
        >
          <div className="dialog-heading">
            <div>
              <span className="dialog-eyebrow">Selected table</span>
              <h2 id="table-editor-title">Edit cells</h2>
            </div>
            <IconButton
              icon="close"
              label="Close table editor"
              onClick={() => setTableEditorOpen(false)}
            />
          </div>
          <p className="dialog-intro">Text moves with the table.</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              d.updateTableCells(tableDraft);
              setTableEditorOpen(false);
            }}
          >
            <div className="cell-editor-scroll">
              <div
                className="cell-editor-grid"
                style={{
                  gridTemplateColumns: `repeat(${d.selectedTable.columns}, minmax(120px, 1fr))`,
                }}
              >
                {tableDraft.map((value, index) => {
                  const row = Math.floor(index / d.selectedTable!.columns) + 1;
                  const column = (index % d.selectedTable!.columns) + 1;
                  return (
                    <label key={index}>
                      <span>
                        Row {row} · Column {column}
                      </span>
                      <input
                        value={value}
                        maxLength={80}
                        onChange={(event) =>
                          setTableDraft((current) =>
                            current.map((cell, i) =>
                              i === index ? event.target.value : cell,
                            ),
                          )
                        }
                        aria-label={`Row ${row}, column ${column}`}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="dialog-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setTableEditorOpen(false)}
              >
                Cancel
              </button>
              <button className="primary-button">Apply</button>
            </div>
          </form>
        </dialog>
      )}
      {help && (
        <dialog
          ref={helpDialog}
          className="help-dialog"
          aria-labelledby="help-title"
          onCancel={() => setHelp(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelp(false);
          }}
        >
          <div className="help-heading">
            <h2 id="help-title">Keyboard shortcuts</h2>
            <IconButton
              icon="close"
              label="Close help"
              onClick={() => setHelp(false)}
            />
          </div>
          <div className="shortcut-list">
            {[
              ["Pencil / Eraser / Highlighter", "B / E / M"],
              ["Select / Pan", "V / H"],
              ["Rectangle / Ellipse / Text", "R / O / T"],
              ["Undo / redo", "Ctrl Z / Ctrl Shift Z"],
              ["Eraser size", "[ / ]"],
              ["New sheet", "Ctrl Enter"],
              ["Previous / next sheet", "Alt ↑ / Alt ↓"],
              ["Delete sheet", "Ctrl Shift Backspace"],
              ["Pan / reset view", "Space / 0"],
              ["Toggle tools from the canvas", "Tab"],
              ["Duplicate / download book file", "Ctrl D / Ctrl S"],
            ].map(([label, key]) => (
              <div key={label}>
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
          <p className="help-note">
            On Mac, use ⌘ in place of Ctrl. PDF export flattens the document and
            its annotations. Export a Drawit file to keep the annotations
            editable.
          </p>
          <button
            className="primary-button full-width"
            onClick={() => setHelp(false)}
          >
            Done
          </button>
        </dialog>
      )}
      {screen !== "book" && (
        <LibraryHome
          drawing={d}
          view={screen}
          folderId={folderId}
          onHome={() => setScreen("home")}
          onProject={(id) => {
            setFolderId(id);
            setScreen("project");
          }}
          onOpenBook={openBook}
          onCreateBook={createBook}
        />
      )}
    </div>
  );
}
