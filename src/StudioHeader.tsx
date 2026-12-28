import { memo, useRef, useState } from "react";
import { EmojiPicker } from "./EmojiPicker";
import { Icon } from "./icons";
import { t } from "./i18n";
import { UNTITLED_BOOK, type DrawingPage } from "./project";
import { SheetNotes } from "./SheetNotes";
import { StudioExportMenu } from "./StudioExportMenu";
import { StudioMoreMenu } from "./StudioMoreMenu";
import {
  useStudioBooks,
  useStudioExports,
  useStudioHistory,
  useStudioSheets,
  useStudioView,
} from "./studioContexts";
import {
  IconButton,
  type Setter,
  type StudioMenu,
  type StudioScreen,
  type ToggleMenu,
} from "./studioControls";
import type { usePdfSearch } from "./usePdfSearch";

// A name that turns into a field when pressed. Leaving the field keeps what
// was typed, Escape does not.
function Title({
  className,
  name,
  label,
  hint,
  disabled,
  emoji = false,
  rename,
}: {
  className: string;
  name: string;
  label: string;
  hint: string;
  disabled: boolean;
  emoji?: boolean;
  rename: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string>();
  const button = useRef<HTMLButtonElement>(null);
  const done = useRef(false);
  function finish(keep: boolean) {
    if (done.current) return;
    done.current = true;
    if (keep && draft?.trim() && !disabled) rename(draft);
    setDraft(undefined);
  }
  return draft === undefined ? (
    <button
      ref={button}
      type="button"
      className={className}
      title={hint}
      disabled={disabled}
      onClick={() => {
        done.current = false;
        setDraft(name);
      }}
    >
      {name}
    </button>
  ) : (
    <span
      className="title-field"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) finish(true);
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        const typed =
          event.key === "Enter" && event.target instanceof HTMLInputElement;
        if (event.key !== "Escape" && !typed) return;
        event.preventDefault();
        finish(typed);
        requestAnimationFrame(() => button.current?.focus());
      }}
    >
      <input
        className={className}
        value={draft}
        maxLength={60}
        aria-label={label}
        autoFocus
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraft(event.target.value)}
      />
      {emoji && <EmojiPicker name={draft} change={setDraft} />}
    </span>
  );
}

export const StudioHeader = memo(function StudioHeader({
  screen,
  sidebarOpen,
  showSidebar,
  showSheets,
  menu,
  toggleMenu,
  setMenu,
  currentPage,
  openClipSource,
  search,
  findLabel,
  grid,
  setGrid,
  openReplay,
  openAlignment,
  startPresentation,
  toggleFullscreen,
  showHelp,
  shortcut,
}: {
  screen: StudioScreen;
  sidebarOpen: boolean;
  showSidebar: () => void;
  showSheets: () => void;
  menu: StudioMenu;
  toggleMenu: ToggleMenu;
  setMenu: Setter<StudioMenu>;
  currentPage?: DrawingPage;
  openClipSource?: () => void;
  search: ReturnType<typeof usePdfSearch>;
  findLabel: string;
  grid: boolean;
  setGrid: Setter<boolean>;
  openReplay: () => void;
  openAlignment: () => void;
  startPresentation: () => void;
  toggleFullscreen: () => void;
  showHelp: () => void;
  shortcut: (id: string) => string;
}) {
  const books = useStudioBooks();
  const sheets = useStudioSheets();
  const history = useStudioHistory();
  const viewport = useStudioView();
  const { exportProject } = useStudioExports();
  const { loading, saveState } = books;
  const index = sheets.pages.findIndex(({ id }) => id === sheets.activePage);
  const count = sheets.pages.length;
  return (
    <header className="app-header" inert={screen !== "book"}>
      {!sidebarOpen && (
        <IconButton
          icon="panelOpen"
          label={t("Show sidebar")}
          onClick={showSidebar}
        />
      )}
      <div className="crumbs">
        <Title
          key={"book" + screen + books.projectId}
          className="book-title"
          name={books.name || UNTITLED_BOOK}
          label={t("Book name")}
          hint={t("Rename book")}
          disabled={loading}
          emoji
          rename={(value) => void books.renameBook(books.projectId, value)}
        />
        <span className="crumb-divider" aria-hidden="true">
          /
        </span>
        {currentPage && (
          <Title
            key={"sheet" + screen + currentPage.id}
            className="sheet-title"
            name={currentPage.name}
            label={t("Sheet name")}
            hint={t("Rename sheet")}
            disabled={loading}
            rename={(value) => {
              sheets.renamePage(currentPage.id, value.trim());
              void books.flushProject();
            }}
          />
        )}
        {saveState === t("Storage unavailable. Download a copy.") && (
          <button className="secondary-button" onClick={() => exportProject()}>
            {t("Download a copy")}
          </button>
        )}
        <span
          className={`save-status ${saveState === t("Saved on this device") ? "saved" : ""}`}
          title={saveState}
        >
          <span aria-hidden="true" />
          <span>{saveState}</span>
        </span>
      </div>
      <div className="sheet-view">
        <SheetNotes />
        {openClipSource && (
          <IconButton
            icon="page"
            label={t("Open clip source")}
            onClick={openClipSource}
            disabled={loading}
          />
        )}
        {currentPage?.document && (
          <IconButton
            icon="search"
            label={findLabel}
            onClick={search.show}
            active={search.open}
          />
        )}
        {count > 1 && (
          <>
            <IconButton
              icon="left"
              label={t("Previous sheet")}
              onClick={() => sheets.adjacentPage(-1)}
              disabled={index === 0 || loading}
            />
            <button
              className="sheet-count"
              onClick={showSheets}
              disabled={loading}
              aria-label={t("Sheets {value} / {length}", {
                value: index + 1,
                length: count,
              })}
            >
              {index + 1} / {count}
            </button>
            <IconButton
              icon="right"
              label={t("Next sheet")}
              onClick={() => sheets.adjacentPage(1)}
              disabled={index === count - 1 || loading}
            />
          </>
        )}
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
      </div>
      <div className="header-actions">
        <IconButton
          icon="undo"
          label={t("Undo (Ctrl+Z)")}
          onClick={history.undo}
          disabled={!history.historyState.undo || loading}
        />
        <IconButton
          icon="redo"
          label={t("Redo (Ctrl+Shift+Z)")}
          onClick={history.redo}
          disabled={!history.historyState.redo || loading}
        />
        <div className="menu-anchor">
          <button
            className="secondary-button export-button"
            onClick={() => toggleMenu("export")}
            aria-expanded={menu === "export"}
            aria-label={t("Export")}
            disabled={loading}
          >
            <Icon name="download" size={18} />
            <span>{t("Export")}</span>
          </button>
          {menu === "export" && (
            <StudioExportMenu
              openReplay={openReplay}
              shortcut={shortcut("book")}
              close={() => setMenu(null)}
            />
          )}
        </div>
        <div className="menu-anchor">
          <button
            type="button"
            className="icon-button"
            title={t("More options")}
            aria-label={t("More options")}
            aria-expanded={menu === "more"}
            onClick={() => toggleMenu("more")}
          >
            <Icon name="more" size={18} />
          </button>
          {menu === "more" && (
            <StudioMoreMenu
              {...{
                grid,
                setGrid,
                openAlignment,
                startPresentation,
                toggleFullscreen,
                showHelp,
                shortcut,
              }}
              close={() => setMenu(null)}
            />
          )}
        </div>
      </div>
    </header>
  );
});
