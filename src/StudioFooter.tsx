import { Icon } from "./icons";
import type { DrawingPage } from "./project";
import {
  IconButton,
  type Setter,
  type StudioDrawing,
  type StudioMenu,
  type StudioScreen,
  type ToggleMenu,
} from "./studioControls";

export function StudioFooter({
  d,
  screen,
  currentIndex,
  currentPage,
  menu,
  toggleMenu,
  setMenu,
  setHelp,
  grid,
  setGrid,
  toggleFullscreen,
}: {
  d: StudioDrawing;
  screen: StudioScreen;
  menu: StudioMenu;
  toggleMenu: ToggleMenu;
  setMenu: Setter<StudioMenu>;
  currentIndex: number;
  currentPage?: DrawingPage;
  setHelp: Setter<boolean>;
  grid: boolean;
  setGrid: Setter<boolean>;
  toggleFullscreen: () => Promise<void>;
}) {
  return (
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
                  <Icon name={page.document ? "page" : "pencil"} size={16} />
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
        <button className="zoom-value" onClick={d.fit} title="Reset view (0)">
          {Math.round(d.view.zoom * 100)} %
        </button>
        <IconButton icon="plus" label="Zoom in" onClick={() => d.zoom(1.2)} />
        <IconButton
          icon="expand"
          label="Full screen"
          onClick={() => void toggleFullscreen()}
        />
      </div>
    </footer>
  );
}
