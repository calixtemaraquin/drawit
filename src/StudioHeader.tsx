import { useStudioBooks, useStudioExports } from "./studioContexts";
import { memo, useRef, useState } from "react";
import { StudioExportMenu } from "./StudioExportMenu";
import { Brand } from "./Brand";
import { UNTITLED_BOOK } from "./project";
import { Icon } from "./icons";
import type {
  Setter,
  StudioMenu,
  StudioScreen,
  ToggleMenu,
} from "./studioControls";
import { t } from "./i18n";

function BookTitle({
  name,
  disabled,
  rename,
}: {
  name: string;
  disabled: boolean;
  rename: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string>();
  const button = useRef<HTMLButtonElement>(null);
  function finish() {
    setDraft(undefined);
    requestAnimationFrame(() => button.current?.focus());
  }
  return draft === undefined ? (
    <button
      ref={button}
      type="button"
      className="book-title"
      title={t("Rename book")}
      disabled={disabled}
      onClick={() => setDraft(name)}
    >
      {name || UNTITLED_BOOK}
    </button>
  ) : (
    <input
      className="book-title"
      value={draft}
      maxLength={60}
      aria-label={t("Book name")}
      autoFocus
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => setDraft(undefined)}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key !== "Escape" && event.key !== "Enter") return;
        event.preventDefault();
        if (event.key === "Enter" && draft.trim() && !disabled) rename(draft);
        finish();
      }}
    />
  );
}

export const StudioHeader = memo(function StudioHeader({
  screen,
  showLibrary,
  menu,
  toggleMenu,
  setMenu,
  openImport,
  showPalette,
  openSettings,
  openReplay,
  shortcut,
}: {
  screen: StudioScreen;
  menu: StudioMenu;
  toggleMenu: ToggleMenu;
  setMenu: Setter<StudioMenu>;
  showLibrary: (showProject?: boolean) => void;
  openImport: () => void;
  showPalette: () => void;
  openSettings: () => void;
  openReplay: () => void;
  shortcut: (id: string) => string;
}) {
  const bookState = useStudioBooks();
  const { exportProject } = useStudioExports();
  const folderId = bookState.library.find(
    (book) => book.id === bookState.projectId,
  )?.folderId;
  const project =
    bookState.folders.length > 1
      ? bookState.folders.find((folder) => folder.id === folderId)
      : undefined;
  return (
    <header className="app-header" inert={screen !== "book"}>
      <button
        className="brand"
        onClick={() => showLibrary()}
        aria-label={t("Drawit library")}
      >
        <Brand />
      </button>
      <span className="book-path-divider" aria-hidden="true">
        <Icon name="right" size={18} />
      </span>
      {project && (
        <>
          <button
            type="button"
            className="project-crumb"
            title={t("Open project {name}", { name: project.name })}
            disabled={bookState.loading}
            onClick={() => showLibrary(true)}
          >
            {project.name}
          </button>
          <span
            className="book-path-divider project-crumb-divider"
            aria-hidden="true"
          >
            <Icon name="right" size={18} />
          </span>
        </>
      )}
      <div className="project-info">
        <BookTitle
          key={screen + bookState.projectId}
          name={bookState.name}
          disabled={bookState.loading}
          rename={(value) =>
            void bookState.renameBook(bookState.projectId, value)
          }
        />
        {bookState.saveState === t("Storage unavailable. Download a copy.") && (
          <button className="secondary-button" onClick={exportProject}>
            {t("Download a copy")}
          </button>
        )}
        <span
          className={`save-status ${bookState.saveState === t("Saved on this device") ? "saved" : ""}`}
          title={bookState.saveState}
        >
          <span aria-hidden="true" />
          <span>{bookState.saveState}</span>
        </span>
      </div>
      <div className="header-actions">
        <button
          className="secondary-button library-button"
          onClick={() => showLibrary(true)}
          aria-label={t("Books")}
          title={t("Books")}
          disabled={bookState.loading}
        >
          <Icon name="folder" size={18} />
          <span>{t("Books")}</span>
        </button>
        <button
          className="secondary-button import-button"
          onClick={openImport}
          disabled={bookState.loading}
          aria-label={t("Import a file")}
          title={t("Import a file")}
        >
          <Icon name="import" size={18} />
          <span>{t("Import")}</span>
        </button>
        <button
          className="secondary-button command-launch"
          onClick={showPalette}
          aria-label={t("Command palette")}
          title={
            shortcut("palette")
              ? t("Command palette ({shortcut})", {
                  shortcut: shortcut("palette"),
                })
              : t("Command palette")
          }
        >
          <Icon name="search" size={18} />
          <span>{t("Command palette")}</span>
        </button>
        <button
          type="button"
          className="secondary-button command-launch"
          onClick={openSettings}
          aria-label={t("Settings")}
          title={t("Settings")}
        >
          <Icon name="settings" size={18} />
        </button>
        <div className="export-anchor">
          <button
            className="primary-button"
            onClick={() => toggleMenu("export")}
            aria-expanded={menu === "export"}
            aria-label={t("Export")}
            disabled={bookState.loading}
          >
            <Icon name="download" size={18} />
            <span>{t("Export")}</span>
            <Icon name="chevron" size={18} />
          </button>
          {menu === "export" && (
            <StudioExportMenu
              openReplay={openReplay}
              shortcut={shortcut("book")}
              close={() => setMenu(null)}
            />
          )}
        </div>
      </div>
    </header>
  );
});
