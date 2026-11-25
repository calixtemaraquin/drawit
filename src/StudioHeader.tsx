import { StudioExportMenu } from "./StudioExportMenu";
import { Icon } from "./icons";
import type {
  Setter,
  StudioDrawing,
  StudioMenu,
  StudioScreen,
  ToggleMenu,
} from "./studioControls";

export function StudioHeader({
  d,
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
  d: StudioDrawing;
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
  return (
    <header className="app-header" inert={screen !== "book"}>
      <button
        className="brand"
        onClick={() => showLibrary()}
        aria-label="drawit. Library"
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
          onClick={() => showLibrary(true)}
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
          <Icon name="search" size={17} />
        </button>
        <button
          type="button"
          className="secondary-button command-launch"
          onClick={openSettings}
          aria-label="Settings"
          title="Settings"
        >
          <Icon name="settings" size={17} />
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
            <StudioExportMenu
              openReplay={openReplay}
              d={d}
              shortcut={shortcut("book")}
              close={() => setMenu(null)}
            />
          )}
        </div>
      </div>
    </header>
  );
}
