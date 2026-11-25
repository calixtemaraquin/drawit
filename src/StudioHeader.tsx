import { hasVectorAnnotations } from "./pdfMode";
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
  shortcut: (id: string) => string;
}) {
  const originalPages =
    menu === "export"
      ? d.pages.filter((sheet) => sheet.document?.original).length
      : 0;
  const markedPages =
    menu === "export"
      ? d.pages.filter(
          (sheet) => !sheet.document?.original && hasVectorAnnotations(sheet),
        ).length
      : 0;
  const pdfHint =
    !originalPages && !markedPages
      ? "Image PDF · All sheets are flattened"
      : originalPages === d.pages.length
        ? "Vector PDF · Original text and links are preserved"
        : originalPages + markedPages === d.pages.length
          ? "Vector PDF · Annotation objects stay vector"
          : originalPages
            ? "Mixed PDF · Original pages stay vector"
            : "Mixed PDF · Annotated sheets stay vector";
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
                  <small>{pdfHint}</small>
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
                {shortcut("book") && <kbd>{shortcut("book")}</kbd>}
              </button>
            </section>
          )}
        </div>
      </div>
    </header>
  );
}
