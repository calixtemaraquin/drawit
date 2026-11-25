import { useEffect, useMemo } from "react";
import { SheetPanel } from "./SheetPanel";
import { SheetThumbnails } from "./sheetThumbnails";
import type { Bindings } from "./commands";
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
  startPresentation,
  shortcut,
  bindings,
  openAlignment,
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
  startPresentation: () => void;
  toggleFullscreen: () => Promise<void>;
  shortcut: (id: string) => string;
  bindings: Bindings;
  openAlignment: () => void;
}) {
  const thumbnails = useMemo(() => new SheetThumbnails(), [d.projectId]);
  useEffect(() => () => thumbnails.clear(), [thumbnails]);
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
          <span>Sheets</span>{" "}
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
          label={
            shortcut("new-sheet")
              ? `New sheet (${shortcut("new-sheet")})`
              : "New sheet"
          }
          onClick={d.addPage}
          disabled={d.loading}
        />
        {menu === "sheets" && (
          <SheetPanel
            d={d}
            currentPage={currentPage}
            cache={thumbnails}
            bindings={bindings}
            close={() => setMenu(null)}
          />
        )}
      </div>
      <span className="canvas-hint">
        {shortcut("pan") && (
          <>
            {shortcut("pan")} to pan <span>·</span>{" "}
          </>
        )}
        Scroll to zoom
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
          title={
            shortcut("fit") ? `Reset view (${shortcut("fit")})` : "Reset view"
          }
        >
          {Math.round(d.view.zoom * 100)} %
        </button>
        <IconButton icon="plus" label="Zoom in" onClick={() => d.zoom(1.2)} />
        <IconButton
          icon="ruler"
          label="Alignment settings"
          onClick={openAlignment}
        />
        <IconButton
          icon="presentation"
          label={
            shortcut("presentation")
              ? `Start presentation (${shortcut("presentation")})`
              : "Start presentation"
          }
          onClick={startPresentation}
          disabled={d.loading}
        />
        <IconButton
          icon="expand"
          label="Full screen"
          onClick={() => void toggleFullscreen()}
        />
      </div>
    </footer>
  );
}
