import type { FigureTarget } from "./useDrawingFigures";
import { InsertMenu, type InsertItem } from "./InsertMenu";
import { PAPERS } from "./paper";
import type { EquationTarget } from "./useDrawingEquations";
import type { OpenedPdf } from "./documents";
import { StudioProvider } from "./studioContexts";
import { useStudioAction } from "./useStudioAction";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import LibraryHome, { type LibraryAction } from "./LibraryHome";
import { useDrawing } from "./useDrawing";

import type { StudioMenu, StudioScreen } from "./studioControls";
import { StudioHeader } from "./StudioHeader";
import { StudioTools } from "./StudioTools";
import { StudioCanvas } from "./StudioCanvas";
import { StudioFooter } from "./StudioFooter";
import { StudioDialogs } from "./StudioDialogs";
import { CommandPalette, ShortcutSettings } from "./CommandDialogs";
import { definitions, shortcutFor, shortcutLabel } from "./commands";
import { studioCommands } from "./studioCommands";
import { useAppearance } from "./useAppearance";
import { useBindings, useCommandKeys } from "./useCommands";
import { usePwa } from "./usePwa";
import { usePdfSearch } from "./usePdfSearch";
import { saveLanguageSetting, t, timeAgo } from "./i18n";
import { onDemand } from "./onDemand";

const AlignmentDialog = onDemand(() =>
  import("./AlignmentDialog").then((file) => file.AlignmentDialog),
);
const EquationDialog = onDemand(() =>
  import("./EquationDialog").then((file) => file.EquationDialog),
);
const FigureDialog = onDemand(() =>
  import("./FigureDialog").then((file) => file.FigureDialog),
);
const PdfClipDialog = onDemand(() =>
  import("./PdfClipDialog").then((file) => file.PdfClipDialog),
);
const PdfImportDialog = onDemand(() =>
  import("./PdfImportDialog").then((file) => file.PdfImportDialog),
);
const Presentation = onDemand(() =>
  import("./Presentation").then((file) => file.Presentation),
);
const ReplayDialog = onDemand(() =>
  import("./ReplayDialog").then((file) => file.ReplayDialog),
);
const SettingsDialog = onDemand(() =>
  import("./SettingsDialog").then((file) => file.SettingsDialog),
);

export default function App() {
  const d = useDrawing();
  const [replay, setReplay] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const exitPresentation = useCallback(() => setPresenting(false), []);
  const startPresentation = useStudioAction(() => {
    if (!d.canReload()) return;
    setMenu(null);
    setPresenting(true);
  });
  const openReplay = useStudioAction(() => {
    if (d.canReload()) setReplay(true);
  });
  const home = useCallback(() => setScreen("home"), []);
  const appearance = useAppearance();
  const update = usePwa({
    canReload: () => !replay && !presenting && d.canReload(),
    flush: d.flushProject,
    lock: d.lockForUpdate,
    notify: d.notify,
  });
  const keys = useBindings();
  const [commandDialog, setCommandDialog] = useState<
    "palette" | "shortcuts" | "alignment" | "settings" | "clip"
  >();
  const [menu, setMenu] = useState<StudioMenu>(null);
  const [grid, setGrid] = useState(false);
  const [help, setHelp] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [settingsCollapsed, setSettingsCollapsed] = useState(true);
  const [screen, setScreen] = useState<StudioScreen>("home");
  const [folderId, setFolderId] = useState<string | null>(null);
  const libraryAction = useRef<((action: LibraryAction) => void) | null>(null);
  const [tableEditorOpen, setTableEditorOpen] = useState(false);
  const [tableDraft, setTableDraft] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [pendingPdf, setPendingPdf] = useState<OpenedPdf | null>(null);
  const [equation, setEquation] = useState<{
    target?: EquationTarget;
    point?: { x: number; y: number };
  } | null>(null);
  const [insertAt, setInsertAt] = useState<{
    x: number;
    y: number;
    typing: boolean;
  } | null>(null);
  const pointer = useRef<{ x: number; y: number }>(undefined);
  useEffect(() => {
    const stage = d.stageEl.current;
    if (!stage) return;
    const track = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY };
    };
    const leave = () => (pointer.current = undefined);
    stage.addEventListener("pointermove", track);
    stage.addEventListener("pointerleave", leave);
    return () => {
      stage.removeEventListener("pointermove", track);
      stage.removeEventListener("pointerleave", leave);
    };
  }, [d.stageEl]);
  const sheetPoint = (client: { x: number; y: number }) => {
    const stage = d.stageEl.current;
    if (!stage) return undefined;
    const rect = stage.getBoundingClientRect();
    return {
      x: (client.x - rect.left - stage.clientLeft - d.view.x) / d.view.zoom,
      y: (client.y - rect.top - stage.clientTop - d.view.y) / d.view.zoom,
    };
  };
  const [figure, setFigure] = useState<{
    target?: FigureTarget;
    curve?: boolean;
    point?: { x: number; y: number };
  } | null>(null);
  const { watchEquationEdits, watchFigureEdits, watchTableEdits } = d;
  useEffect(watchTableEdits, [watchTableEdits]);
  useEffect(
    () =>
      watchFigureEdits((target) => {
        setMenu(null);
        setFigure({ target });
      }),
    [watchFigureEdits],
  );
  useEffect(
    () =>
      watchEquationEdits((target) => {
        setMenu(null);
        setEquation({ target });
      }),
    [watchEquationEdits],
  );
  const [rows, setRows] = useState(3);
  const [columns, setColumns] = useState(3);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const tableDialog = useRef<HTMLDialogElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const currentIndex = d.pages.findIndex((page) => page.id === d.activePage);
  const currentPage = d.pages[currentIndex];
  const returnSheet =
    d.toast?.returnSheetId && d.toast.returnSheetId !== d.activePage
      ? d.pages.find((page) => page.id === d.toast?.returnSheetId)
      : undefined;
  const clip = d.selected?.pdfClip;
  const clipSource =
    clip && d.pages.find((page) => page.id === clip.sheetId && page.document);
  const openClipSource = useStudioAction(async () => {
    if (
      !clipSource ||
      !clip ||
      !d.canReload() ||
      !(await d.switchPage(clipSource.id))
    )
      return;
    const { x, y, width, height } = clip.region ?? {};
    if (
      [x, y, width, height].every(
        (value) => Number.isFinite(value) && value >= 0 && value <= 1,
      )
    ) {
      d.centerOn(
        (x + width / 2) * clipSource.width,
        (y + height / 2) * clipSource.height,
      );
    }
  });
  const search = usePdfSearch(d, screen === "book");
  const shortcut = useCallback(
    (id: string) => shortcutLabel(shortcutFor(keys.bindings, id)),
    [keys.bindings],
  );
  const withShortcut = (label: string, id: string) =>
    shortcut(id) ? `${label} (${shortcut(id)})` : label;
  const toggleMenu = useCallback(
    (next: Exclude<StudioMenu, null>) =>
      setMenu((current) => (current === next ? null : next)),
    [],
  );

  useEffect(() => {
    if (help) helpDialog.current?.showModal();
  }, [help]);
  useEffect(() => {
    if (tableEditorOpen && !tableDialog.current?.open)
      tableDialog.current?.showModal();
  }, [tableEditorOpen]);
  const showPalette = useStudioAction(() => {
    setMenu(null);
    setCommandDialog("palette");
  });

  const openSettings = useStudioAction(() => {
    setMenu(null);
    setCommandDialog("settings");
  });

  const openAlignment = useStudioAction(() => {
    setMenu(null);
    setCommandDialog("alignment");
  });

  function showHelp() {
    setMenu(null);
    setHelp(true);
  }

  const showLibrary = useStudioAction((showProject = false) => {
    void d.flushProject().then((saved) => {
      if (!saved) return;
      setMenu(null);
      if (showProject)
        setFolderId(
          d.library.find((book) => book.id === d.projectId)?.folderId || null,
        );
      setScreen(showProject && d.folders.length > 1 ? "project" : "home");
    });
  });

  const openImport = useStudioAction(() => {
    if (!d.loading) importInput.current?.click();
  });
  const importing = useRef(false);
  const pdfChoice = useRef<(added: boolean) => void>(undefined);
  // Resolves once the page picker, when there is one, has been answered.
  async function importPdf(file: File) {
    const pdf = await d.openPdfFile(file);
    if (!pdf) return false;
    if (pdf.pageCount === 1 && !pdf.exercises?.length)
      return d.importPdfPages(pdf, [1]);
    setPendingPdf(pdf);
    return new Promise<boolean>((resolve) => (pdfChoice.current = resolve));
  }
  async function importFiles(files: File[]) {
    if (importing.current || !files.length) return;
    const isPdf = (file: File) =>
      /\.pdf$/i.test(file.name) || file.type === "application/pdf";
    const isBook = (file: File) => /\.json$/i.test(file.name);
    const isImage = (file: File) =>
      !isPdf(file) && !isBook(file) && file.type.startsWith("image/");
    const folderId = d.library.find(
      (book) => book.id === d.projectId,
    )?.folderId;
    // PDFs and books change the open sheet, so images go first, books last.
    const queue = [
      // Images dropped together are shifted so that none hides another.
      ...files
        .filter(isImage)
        .map(
          (file, index) =>
            [
              file,
              () => d.importImage(file, undefined, undefined, index * 24),
            ] as const,
        ),
      ...files.filter(isPdf).map((file) => [file, importPdf] as const),
      ...files
        .filter((file) => isBook(file) && !isPdf(file))
        .map((file) => [file, () => d.importProject(file, folderId)] as const),
    ];
    const failed = files
      .filter((file) => !queue.some(([known]) => known === file))
      .map((file) => file.name);
    if (!queue.length) {
      d.notify(t("Choose a PDF, an image, or a .drawit.json file."));
      return;
    }
    importing.current = true;
    if (screen !== "book") setScreen("book");
    try {
      for (const [file, read] of queue)
        if (!(await read(file))) failed.push(file.name);
    } finally {
      importing.current = false;
    }
    if (files.length > 1)
      d.notify(
        failed.length
          ? t("Added {added} of {total} files. Not added: {names}", {
              added: files.length - failed.length,
              total: files.length,
              names: failed.join(", "),
            })
          : t("Added {total} files.", { total: files.length }),
      );
  }
  const toggleFullscreen = useStudioAction(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      d.notify(t("Full screen is unavailable. Try F11."));
    }
  });
  const openTableEditor = useStudioAction(() => {
    if (!d.selectedTable) return;
    setTableDraft([...d.selectedTable.cells]);
    setMenu(null);
    setTableEditorOpen(true);
  });
  const openTableMenu = useStudioAction(() => {
    setUiHidden(false);
    setMenu("table");
    requestAnimationFrame(() => {
      const rows = document.querySelector<HTMLInputElement>(
        ".table-inputs input",
      );
      rows?.focus();
      rows?.select();
    });
  });
  function typeInTableCell(at = pointer.current) {
    if (!d.canReload()) return;
    setMenu(null);
    if (!d.openTableCell(at && sheetPoint(at)))
      d.notify(t("Point to a table cell or select a table first."));
  }
  const manageProject = useStudioAction((id: string) => {
    setFolderId(id);
    setScreen("project");
  });
  const enterProject = useStudioAction((id: string) => {
    const books = d.library.filter((book) => book.folderId === id);
    if (books.length === 1) openBook(books[0].id);
    else manageProject(id);
  });
  const homeSheet = useStudioAction(() => {
    if (d.loading) return;
    setScreen("book");
    d.addPage();
  });
  const openBook = useStudioAction((id: string) => {
    void d.openProject(id).then((opened) => {
      if (opened) {
        setFolderId(d.library.find((book) => book.id === id)?.folderId || null);
        setScreen("book");
      }
    });
  });
  const createBook = useStudioAction(
    async (name: string, projectId: string) => {
      const created = await d.createProject(name, projectId);
      if (created) {
        setFolderId(projectId);
        setScreen("book");
      }
      return created;
    },
  );

  const openInsert = useStudioAction((typing: boolean) => {
    if (!d.canReload()) return;
    const rect = d.stageEl.current?.getBoundingClientRect();
    if (!rect) return;
    setMenu(null);
    setInsertAt({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 3,
      ...pointer.current,
      typing,
    });
  });

  const commands = studioCommands(
    d,
    currentPage,
    screen === "book",
    commandDialog === "palette",
    {
      palette: showPalette,
      shortcuts: () => setCommandDialog("shortcuts"),
      settings: openSettings,
      help: showHelp,
      light: () => appearance.setTheme("light"),
      dark: () => appearance.setTheme("dark"),
      system: () => appearance.setTheme("system"),
      library: screen !== "home" && (() => showLibrary()),
      resume: screen !== "book" && !d.loading && (() => openBook(d.projectId)),
      import: !d.loading && openImport,
      "new-project":
        !d.loading &&
        screen === "home" &&
        (() => libraryAction.current?.("project")),
      "new-book":
        !d.loading &&
        (screen === "project" ||
          (screen === "home" && d.folders.length === 1)) &&
        (() => libraryAction.current?.("book")),
      "rename-project":
        !d.loading &&
        screen === "project" &&
        !!folderId &&
        (() => libraryAction.current?.("rename")),
    },
    {
      presentation: startPresentation,
      replay: openReplay,
      project: d.folders.length > 1 && (() => showLibrary(true)),
      clip: () => {
        if (!d.canReload()) return;
        setMenu(null);
        setCommandDialog("clip");
      },
      "open-clip-source": !!clipSource && openClipSource,
      find: (!!currentPage?.document || search.open) && search.show,
      sheets: () => setMenu("sheets"),
      "rename-sheet": () => {
        setMenu("sheets");
        requestAnimationFrame(() => {
          const field = document.querySelector<HTMLInputElement>(
            ".sheet-rename input",
          );
          field?.focus();
          field?.select();
        });
      },
      grid: () => setGrid((value) => !value),
      alignment: openAlignment,
      "snap-grid": () =>
        d.alignment.setOptions((options) => ({
          ...options,
          snap: !options.snap,
        })),
      "show-rulers": () =>
        d.alignment.setOptions((options) => ({
          ...options,
          rulers: !options.rulers,
        })),
      fullscreen: toggleFullscreen,
      controls: () => {
        setMenu(null);
        setUiHidden((hidden) => !hidden);
      },
      "tool-settings": () => setSettingsCollapsed((collapsed) => !collapsed),
      presets: () => {
        d.setTool("pencil");
        setSettingsCollapsed(false);
      },
      table: openTableMenu,
      ...Object.fromEntries(
        PAPERS.map((paper) => [
          `paper-${paper}`,
          !!currentPage && !currentPage.document && (() => d.setPaper(paper)),
        ]),
      ),
      "insert-menu": () => openInsert(true),
      equation: () => {
        if (!d.canReload()) return;
        setMenu(null);
        setEquation({});
      },
      figure: () => {
        if (!d.canReload()) return;
        setMenu(null);
        setFigure({});
      },
      curve: () => {
        if (!d.canReload()) return;
        setMenu(null);
        setFigure({ curve: true });
      },
      "edit-figure":
        !!d.selectedFigure() &&
        (() => {
          const target = d.selectedFigure();
          if (target && d.canReload()) setFigure({ target });
        }),
      "edit-equation":
        !!d.selectedEquation() &&
        (() => {
          const target = d.selectedEquation();
          if (target && d.canReload()) setEquation({ target });
        }),
      "table-cells": !!d.selectedTable && openTableEditor,
      "table-cell": () => typeInTableCell(),
      signature: () => {
        d.setTool("signature");
        setSettingsCollapsed(false);
        if (!d.annotations.signature.length)
          d.annotations.setSignatureOpen(true);
      },
    },
  );
  if (!d.loading && commandDialog === "palette") {
    const inBook = screen === "book";
    commands.push(
      ...(inBook || d.folders.length < 2 ? [] : d.folders).map((folder) => ({
        id: `project:${folder.id}`,
        label: t("Open project: {name}", { name: folder.name }),
        run: () => enterProject(folder.id),
      })),
      // Every other book is one search away, latest first, from anywhere.
      ...d.library
        .filter((book) => !inBook || book.id !== d.projectId)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((book) => ({
          id: `book:${book.id}`,
          label: t("Open book: {name}", { name: book.name }),
          hint: timeAgo(book.updatedAt),
          run: () => openBook(book.id),
        })),
    );
  }
  useCommandKeys(d, commands, keys, screen === "book", uiHidden, () => {
    if (!menu) return false;
    setMenu(null);
    return true;
  });
  const closeCommandDialog = () => setCommandDialog(undefined);
  const insertItems = (at: { x: number; y: number }): InsertItem[] => [
    {
      id: "equation",
      label: t("Equation"),
      icon: "equation",
      hint: shortcut("equation"),
      keywords: "latex math maths formule formula équation",
      run: () => setEquation({ point: sheetPoint(at) }),
    },
    {
      id: "figure",
      label: t("Solid or surface"),
      icon: "solid",
      keywords:
        "3d solide volume cube pavé pyramide prisme tétraèdre cylindre cône sphère surface cavalière box cylinder cone sphere",
      run: () => setFigure({ point: sheetPoint(at) }),
    },
    {
      id: "curve",
      label: t("Function curve"),
      icon: "curve",
      keywords:
        "courbe fonction graphe graphique tracer repère axes graph plot y = f(x)",
      run: () => setFigure({ curve: true, point: sheetPoint(at) }),
    },
    {
      id: "text",
      label: t("Text"),
      icon: "text",
      hint: shortcut("text"),
      keywords: "texte",
      run: () => d.setTool("text"),
    },
    {
      id: "table",
      label: t("Table"),
      icon: "table",
      hint: shortcut("table"),
      keywords: "tableau grille grid",
      run: openTableMenu,
    },
    ...(d.selectedTable
      ? [
          {
            id: "table-cell",
            label: t("Type in a table cell"),
            icon: "text" as const,
            hint: shortcut("table-cell"),
            keywords: "tableau cellule case table cell",
            run: () => typeInTableCell(at),
          },
        ]
      : []),
    {
      id: "exercise",
      label: t("Exercise from a PDF"),
      icon: "exercise",
      keywords: "exercice cours sujet td pdf import",
      run: openImport,
    },
    {
      id: "clip",
      label: t("Clip from PDF"),
      icon: "clip",
      keywords: "extrait clip pdf",
      run: () => setCommandDialog("clip"),
    },
    {
      id: "image",
      label: t("Image"),
      icon: "image",
      keywords: "photo png jpeg capture",
      run: openImport,
    },
    {
      id: "note",
      label: t("Note"),
      icon: "note",
      keywords: "commentaire comment",
      run: () => d.setTool("note"),
    },
    {
      id: "check",
      label: t("Checkbox"),
      icon: "checkbox",
      keywords: "case coche check",
      run: () => d.setTool("check"),
    },
    ...(currentPage && !currentPage.document
      ? PAPERS.map((paper): InsertItem => ({
          id: `paper-${paper}`,
          label:
            definitions.find((item) => item.id === `paper-${paper}`)?.label ??
            paper,
          icon: "paper",
          keywords: "papier paper fond background",
          run: () => d.setPaper(paper),
        }))
      : []),
    {
      id: "sheet",
      label: t("New sheet"),
      icon: "plus",
      hint: shortcut("new-sheet"),
      keywords: "feuille page",
      run: d.addPage,
    },
  ];

  return (
    <StudioProvider model={d}>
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
          if (!replay && !presenting && commandDialog !== "clip")
            void importFiles([...event.dataTransfer.files]);
        }}
      >
        <input
          ref={importInput}
          data-testid="import-file"
          type="file"
          multiple
          accept="application/pdf,image/png,image/jpeg,image/webp,image/svg+xml,.json"
          hidden
          onChange={(event) => {
            void importFiles([...(event.currentTarget.files ?? [])]);
            event.currentTarget.value = "";
          }}
        />

        {!uiHidden && (
          <>
            <StudioHeader
              {...{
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
              }}
            />
            <StudioTools
              {...{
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
                shortcut,
              }}
            />
          </>
        )}

        <StudioCanvas
          {...{
            screen,
            currentPage,
            grid,
            uiHidden,
            openImport,
            openClipSource: clipSource ? openClipSource : undefined,
            search,
            shortcut,
          }}
          findLabel={withShortcut(t("Find in PDF book"), "find")}
        />
        {!uiHidden && (
          <StudioFooter
            {...{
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
              bindings: keys.bindings,
              openAlignment,
              openInsert,
            }}
          />
        )}
        {uiHidden && (
          <button
            className="reveal-tools"
            onClick={() => setUiHidden(false)}
            aria-label={withShortcut(t("Show tools"), "controls")}
          >
            <Icon name="more" size={20} />
          </button>
        )}
        {menu && (
          <button
            className="menu-backdrop"
            aria-label={t("Close menu")}
            onClick={() => setMenu(null)}
          />
        )}
        {d.toast && (
          <div role="status" className="toast">
            <Icon name="check" size={18} />
            <span>{d.toast.message}</span>
            {d.toast.deletedSheetId &&
              d.toast.deletedSheetId === d.deletedPages.at(-1)?.page.id && (
                <button
                  onClick={() => void d.restoreDeletedPage()}
                  disabled={d.loading}
                >
                  {t("Restore")}
                </button>
              )}
            {returnSheet && (
              <button
                onClick={() => void d.switchPage(returnSheet.id)}
                disabled={d.loading}
                aria-label={t("Back to {name}", { name: returnSheet.name })}
              >
                {t("Back to {name}", {
                  name:
                    returnSheet.name.length > 24
                      ? `${returnSheet.name.slice(0, 23)}…`
                      : returnSheet.name,
                })}
              </button>
            )}
          </div>
        )}
        {dragging && (
          <div className="drop-overlay">
            <Icon name="import" size={20} />
            <h2>{t("Drop your files here")}</h2>
            <p>{t("Images and PDFs go into “{name}”.", { name: d.name })}</p>
          </div>
        )}
        <StudioDialogs
          {...{
            tableEditorOpen,
            setTableEditorOpen,
            tableDraft,
            setTableDraft,
            tableDialog,
            help,
            setHelp,
            helpDialog,
            shortcut,
          }}
        />
        {screen !== "book" && (
          <LibraryHome
            view={screen}
            folderId={folderId}
            onHome={home}
            onCommands={showPalette}
            onSettings={openSettings}
            actionRef={libraryAction}
            shortcut={shortcut}
            newSheet={homeSheet}
            onImport={openImport}
            manageProject={manageProject}
            onProject={enterProject}
            onOpenBook={openBook}
            onCreateBook={createBook}
          />
        )}
        {commandDialog === "palette" && (
          <CommandPalette
            commands={commands}
            keys={keys}
            close={closeCommandDialog}
          />
        )}
        {d.libraryReadFailed && (
          <aside className="update-banner" role="alert">
            <span>{t("Could not read the library on this device.")}</span>
            <button
              className="primary-button"
              onClick={() => location.reload()}
            >
              {t("Retry")}
            </button>
          </aside>
        )}
        {update.available && (
          <aside className="update-banner" aria-label={t("Drawit update")}>
            <span role="status">{t("Update available")}</span>
            <button
              type="button"
              className="primary-button"
              disabled={d.loading || update.applying}
              onClick={() => void update.reload()}
            >
              {update.applying ? t("Reloading…") : t("Reload")}
            </button>
          </aside>
        )}
        <Suspense fallback={null}>
          {pendingPdf && (
            <PdfImportDialog
              pdf={pendingPdf}
              importPages={(pageNumbers) => {
                setPendingPdf(null);
                void d
                  .importPdfPages(pendingPdf, pageNumbers)
                  .then(pdfChoice.current);
              }}
              importExercises={(exercises, layout) => {
                setPendingPdf(null);
                void d
                  .importPdfExercises(pendingPdf, exercises, layout)
                  .then(pdfChoice.current);
              }}
              close={() => {
                setPendingPdf(null);
                void pendingPdf.destroy();
                pdfChoice.current?.(false);
              }}
            />
          )}
          {insertAt && (
            <InsertMenu
              at={insertAt}
              typing={insertAt.typing}
              close={() => setInsertAt(null)}
              items={insertItems(insertAt)}
            />
          )}
          {figure && (
            <FigureDialog
              initial={figure.target?.settings}
              curve={figure.curve}
              submit={(settings) =>
                d.placeFigure(settings, figure.point, figure.target?.object)
              }
              close={() => setFigure(null)}
            />
          )}
          {equation && (
            <EquationDialog
              initial={equation.target}
              submit={(tex, size) =>
                d.placeEquation(
                  tex,
                  size,
                  equation.point,
                  equation.target?.object,
                )
              }
              close={() => setEquation(null)}
            />
          )}
          {commandDialog === "clip" && (
            <PdfClipDialog
              pages={d.pages}
              activePage={d.activePage}
              insert={d.importImage}
              openImport={openImport}
              close={closeCommandDialog}
            />
          )}
          {commandDialog === "alignment" && (
            <AlignmentDialog
              alignment={d.alignment}
              guides={currentPage?.guides ?? []}
              close={closeCommandDialog}
            />
          )}
          {presenting && currentPage && (
            <Presentation
              pages={d.pages}
              initial={currentIndex}
              bindings={keys.bindings}
              close={exitPresentation}
            />
          )}
          {replay && currentPage && (
            <ReplayDialog page={currentPage} close={() => setReplay(false)} />
          )}
          {commandDialog === "settings" && (
            <SettingsDialog
              timing={d.timing}
              appearance={appearance}
              changeLanguage={(setting) => {
                void d.flushProject().then((saved) => {
                  if (!saved) return;
                  saveLanguageSetting(setting);
                  location.reload();
                });
              }}
              close={closeCommandDialog}
              shortcuts={() => setCommandDialog("shortcuts")}
            />
          )}
        </Suspense>
        {commandDialog === "shortcuts" && (
          <ShortcutSettings keys={keys} close={closeCommandDialog} />
        )}
      </div>
    </StudioProvider>
  );
}
