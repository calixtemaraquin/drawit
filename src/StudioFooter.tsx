import {
  useStudioBooks,
  useStudioHistory,
  useStudioSheets,
  useStudioView,
} from "./studioContexts";
import { memo, useEffect, useState } from "react";
import { SheetPanel } from "./SheetPanel";
import { SheetThumbnails } from "./sheetThumbnails";
import type { Bindings } from "./commands";
import { Icon } from "./icons";
import type { DrawingPage } from "./project";
import {
  IconButton,
  type Setter,
  type StudioMenu,
  type StudioScreen,
  type ToggleMenu,
} from "./studioControls";
import { t } from "./i18n";

export const StudioFooter = memo(function StudioFooter({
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
  openInsert,
}: {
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
  openInsert: (typing: boolean) => void;
}) {
  const bookState = useStudioBooks();
  const history = useStudioHistory();
  const sheets = useStudioSheets();
  const viewport = useStudioView();
  const [thumbnails] = useState(() => new SheetThumbnails());
  useEffect(() => () => thumbnails.clear(), [thumbnails, bookState.projectId]);
  return (
    <footer className="statusbar" inert={screen !== "book"}>
      <div className="history-controls">
        <IconButton
          icon="undo"
          label={t("Undo (Ctrl+Z)")}
          onClick={history.undo}
          disabled={!history.historyState.undo || bookState.loading}
        />
        <IconButton
          icon="redo"
          label={t("Redo (Ctrl+Shift+Z)")}
          onClick={history.redo}
          disabled={!history.historyState.redo || bookState.loading}
        />
        <IconButton
          icon="insert"
          label={
            shortcut("insert-menu")
              ? t("Insert menu ({shortcut})", {
                  shortcut: shortcut("insert-menu"),
                })
              : t("Insert menu")
          }
          // The on-screen keyboard would cover the choices.
          onClick={() => openInsert(!matchMedia("(pointer: coarse)").matches)}
          disabled={bookState.loading}
        />
        <span className="status-divider" />
        <IconButton
          icon="help"
          label={t("Help and shortcuts")}
          onClick={() => setHelp(true)}
        />
      </div>
      <div className="sheet-controls">
        <IconButton
          icon="left"
          label={t("Previous sheet")}
          onClick={() => sheets.adjacentPage(-1)}
          disabled={currentIndex === 0 || bookState.loading}
        />
        <button
          className="sheet-picker"
          onClick={() => toggleMenu("sheets")}
          aria-expanded={menu === "sheets"}
          aria-label={t("Sheets {value} / {length}", {
            value: currentIndex + 1,
            length: sheets.pages.length,
          })}
        >
          <Icon name="layers" size={18} />
          <span>{t("Sheets")}</span>{" "}
          <span className="sheet-count">
            {currentIndex + 1} / {sheets.pages.length}
          </span>
          <Icon name="chevron" size={18} />
        </button>
        <IconButton
          icon="right"
          label={t("Next sheet")}
          onClick={() => sheets.adjacentPage(1)}
          disabled={
            currentIndex === sheets.pages.length - 1 || bookState.loading
          }
        />
        <IconButton
          icon="plus"
          label={
            shortcut("new-sheet")
              ? t("New sheet ({shortcut})", { shortcut: shortcut("new-sheet") })
              : t("New sheet")
          }
          onClick={sheets.addPage}
          disabled={bookState.loading}
        />
        {menu === "sheets" && (
          <SheetPanel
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
            <kbd>{shortcut("pan")}</kbd> {t("to pan")}{" "}
            <span aria-hidden="true">·</span>{" "}
          </>
        )}
        {t("Scroll to zoom")}
      </span>
      <div className="view-controls">
        <IconButton
          icon="grid"
          label={t("Toggle grid")}
          onClick={() => setGrid((value) => !value)}
          active={grid}
        />
        <span className="status-divider" />
        <IconButton
          icon="minus"
          label={t("Zoom out")}
          onClick={() => viewport.zoom(1 / 1.2)}
        />
        <button
          className="zoom-value"
          onClick={viewport.fit}
          title={
            shortcut("fit")
              ? t("Reset view ({shortcut})", { shortcut: shortcut("fit") })
              : t("Reset view")
          }
        >
          {Math.round(viewport.view.zoom * 100)} %
        </button>
        <IconButton
          icon="plus"
          label={t("Zoom in")}
          onClick={() => viewport.zoom(1.2)}
        />
        <IconButton
          icon="ruler"
          label={t("Alignment settings")}
          onClick={openAlignment}
        />
        <IconButton
          icon="presentation"
          label={
            shortcut("presentation")
              ? t("Start presentation ({shortcut})", {
                  shortcut: shortcut("presentation"),
                })
              : t("Start presentation")
          }
          onClick={startPresentation}
          disabled={bookState.loading}
        />
        <IconButton
          icon="expand"
          label={t("Full screen")}
          onClick={() => void toggleFullscreen()}
        />
      </div>
    </footer>
  );
});
