import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import LibraryHome from "./LibraryHome";
import { useDrawing } from "./useDrawing";

import type { StudioMenu, StudioScreen } from "./studioControls";
import { StudioHeader } from "./StudioHeader";
import { StudioTools } from "./StudioTools";
import { StudioCanvas } from "./StudioCanvas";
import { StudioFooter } from "./StudioFooter";
import { StudioDialogs } from "./StudioDialogs";

export default function App() {
  const d = useDrawing();
  const [menu, setMenu] = useState<StudioMenu>(null);
  const [grid, setGrid] = useState(false);
  const [help, setHelp] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [settingsCollapsed, setSettingsCollapsed] = useState(true);
  const [screen, setScreen] = useState<StudioScreen>("home");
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
  const toggleMenu = (next: Exclude<StudioMenu, null>) =>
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
          <StudioHeader
            {...{
              d,
              screen,
              setScreen,
              setFolderId,
              menu,
              toggleMenu,
              setMenu,
              openImport,
            }}
          />
          <StudioTools
            {...{
              d,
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
            }}
          />
        </>
      )}

      <StudioCanvas
        {...{ d, screen, currentPage, grid, uiHidden, openImport }}
      />
      {!uiHidden && (
        <StudioFooter
          {...{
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
          }}
        />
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
      <StudioDialogs
        {...{
          d,
          tableEditorOpen,
          setTableEditorOpen,
          tableDraft,
          setTableDraft,
          tableDialog,
          help,
          setHelp,
          helpDialog,
        }}
      />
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
