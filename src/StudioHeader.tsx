import { useStudioBooks } from "./studioContexts";
import { memo } from "react";
import { StudioExportMenu } from "./StudioExportMenu";
import { Brand } from "./Brand";
import { Icon } from "./icons";
import type {
  Setter,
  StudioMenu,
  StudioScreen,
  ToggleMenu,
} from "./studioControls";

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
  return (
    <header className="app-header" inert={screen !== "book"}>
      <button
        className="brand"
        onClick={() => showLibrary()}
        aria-label="Drawit library"
      >
        <Brand />
      </button>
      <div className="project-info">
        <input
          value={bookState.name}
          maxLength={60}
          onChange={(event) => bookState.rename(event.target.value)}
          onBlur={() => void bookState.flushProject()}
          aria-label="Book name"
          disabled={bookState.loading}
        />
        <span
          className={`save-status ${bookState.saveState === "Saved on this device" ? "saved" : ""}`}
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
          aria-label="Books"
          title="Books"
          disabled={bookState.loading}
        >
          <Icon name="folder" size={18} />
          <span>Books</span>
        </button>
        <button
          className="secondary-button import-button"
          onClick={openImport}
          disabled={bookState.loading}
          aria-label="Import a file"
          title="Import a file"
        >
          <Icon name="import" size={18} />
          <span>Import</span>
        </button>
        <button
          className="secondary-button command-launch"
          onClick={showPalette}
          aria-label="Command palette"
          title={
            shortcut("palette")
              ? `Command palette (${shortcut("palette")})`
              : "Command palette"
          }
        >
          <Icon name="search" size={18} />
        </button>
        <button
          type="button"
          className="secondary-button command-launch"
          onClick={openSettings}
          aria-label="Settings"
          title="Settings"
        >
          <Icon name="settings" size={18} />
        </button>
        <div className="export-anchor">
          <button
            className="primary-button"
            onClick={() => toggleMenu("export")}
            aria-expanded={menu === "export"}
            aria-label="Export"
            disabled={bookState.loading}
          >
            <Icon name="download" size={18} />
            <span>Export</span>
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
