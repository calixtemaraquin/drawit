import type { Group, IText } from "fabric";
import { InsertMenu, type InsertItem } from "./InsertMenu";
import { PAPERS } from "./paper";
import type { EquationTarget } from "./useDrawingEquations";
import type { OpenedPdf } from "./documents";
import { StudioProvider } from "./studioContexts";
import { searchBooks } from "./bookSearch";
import type { ContentHit } from "./contentSearch";
import type { GeometryTool } from "./geometry";
import { useStudioAction } from "./useStudioAction";
import {
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { Icon } from "./icons";
import LibraryHome, { type LibraryAction } from "./LibraryHome";
import { TrashPage } from "./TrashPage";
import { useDrawing, type Tool } from "./useDrawing";

import {
  IconButton,
  type StudioMenu,
  type StudioScreen,
} from "./studioControls";
import { StudioHeader } from "./StudioHeader";
import { StudioTools } from "./StudioTools";
import { StudioCanvas } from "./StudioCanvas";
import { Sidebar } from "./Sidebar";
import { StudioDialogs } from "./StudioDialogs";
import { CommandPalette, ShortcutSettings } from "./CommandDialogs";
import {
  definitions,
  shortcutFor,
  shortcutLabel,
  TEMPLATES,
  toolCommands,
} from "./commands";
import { studioCommands } from "./studioCommands";
import { useAppearance } from "./useAppearance";
import { backupProblem, useBackup } from "./useBackup";
import type { LinkTarget } from "./textLinks";
import { useBindings, useCommandKeys } from "./useCommands";
import { useNews } from "./useNews";
import { usePwa } from "./usePwa";
import { useSidebar } from "./useSidebar";
import { canSpeak, useSpeech } from "./useSpeech";
import { usePdfSearch } from "./usePdfSearch";
import { boxOf } from "./mobileLayout";
import { saveLanguageSetting, t, timeAgo } from "./i18n";
import { OCR_AVAILABLE } from "./ocrSupport";
import { onDemand } from "./onDemand";

const AlignmentDialog = onDemand(() =>
  import("./AlignmentDialog").then((file) => file.AlignmentDialog),
);
const CodeDialog = onDemand(() =>
  import("./CodeDialog").then((file) => file.CodeDialog),
);
const EquationDialog = onDemand(() =>
  import("./EquationDialog").then((file) => file.EquationDialog),
);
const FigureDialog = onDemand(() =>
  import("./FigureDialog").then((file) => file.FigureDialog),
);
const NewsDialog = onDemand(() =>
  import("./NewsDialog").then((file) => file.NewsDialog),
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

// The presentation page opens its example books with "?example=maths-fr".
const example = new URLSearchParams(location.search).get("example");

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
  const appearance = useAppearance();
  const update = usePwa({
    canReload: () => !replay && !presenting && d.canReload(),
    flush: d.flushProject,
    lock: () => d.lock(t("Updating Drawit…")),
    notify: d.notify,
  });
  const backup = useBackup(d.library, d.notify);
  const [ignored, setIgnored] = useState<string>();
  const problem = backup.status?.problem;
  const news = useNews(d.library);
  const speech = useSpeech(d);
  const keys = useBindings();
  const [commandDialog, setCommandDialog] = useState<
    | "palette"
    | "shortcuts"
    | "alignment"
    | "settings"
    | "clip"
    | "select-exercise"
    | "news"
  >();
  const [menu, setMenu] = useState<StudioMenu>(null);
  // One at a time, and never over an open menu.
  const banner = menu
    ? undefined
    : update.available
      ? "update"
      : problem && problem !== ignored
        ? "backup"
        : news.unread
          ? "news"
          : undefined;
  const [grid, setGrid] = useState(false);
  const [help, setHelp] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [settingsCollapsed, setSettingsCollapsed] = useState(true);
  const sidebar = useSidebar();
  const { open: sidebarOpen, show: showSidebar, picked: closeDrawer } = sidebar;
  const [screen, setScreen] = useState<StudioScreen>(example ? "book" : "home");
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
    above?: { x: number; y: number };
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
    target?: Group;
    // What to draw first when it is not a solid.
    start?: "curve" | "code";
    point?: { x: number; y: number };
  } | null>(null);
  const [geometry, setGeometry] = useState<{
    tool: GeometryTool;
    at: { x: number; y: number };
  } | null>(null);
  const closeGeometry = useCallback(() => setGeometry(null), []);
  const openGeometry = (tool: GeometryTool) => () => {
    const stage = d.stageEl.current?.getBoundingClientRect();
    if (!stage || !d.canReload()) return;
    setMenu(null);
    if (d.tool !== "marker") d.setTool("pencil");
    const at = sheetPoint({
      x: stage.left + stage.width / 2,
      y: stage.top + stage.height / 2,
    })!;
    setGeometry({ tool, at });
  };
  const [linking, setLinking] = useState<{
    x: number;
    y: number;
    // The text an "@" was typed in.
    text?: IText;
  } | null>(null);
  const { watchEquationEdits, watchFigureEdits, watchLinks, watchTableEdits } =
    d;
  const linkable =
    d.pages.length > 1 || d.library.some(({ id }) => id !== d.projectId);
  const startLink = useStudioAction(
    (text: IText, at: { x: number; y: number }) => {
      if (linkable) setLinking({ ...at, text });
    },
  );
  useEffect(() => watchLinks(startLink), [watchLinks, startLink]);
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
    closeDrawer();
    setCommandDialog("palette");
  });

  const openSettings = useStudioAction(() => {
    setMenu(null);
    closeDrawer();
    setCommandDialog("settings");
  });

  const openNews = () => {
    news.read();
    setCommandDialog("news");
  };

  const openAlignment = useStudioAction(() => {
    setMenu(null);
    setCommandDialog("alignment");
  });

  const showHelp = useStudioAction(() => {
    setMenu(null);
    setHelp(true);
  });
  // Puts the keyboard on the open sheet in the sidebar, opening it if needed.
  const showSheets = useStudioAction(() => {
    setMenu(null);
    setUiHidden(false);
    showSidebar();
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLButtonElement>(
          '.sheet-list-item[aria-pressed="true"]',
        )
        ?.focus(),
    );
  });

  const showObjects = useStudioAction(() => {
    setMenu(null);
    setUiHidden(false);
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLButtonElement>('.sheet-objects [tabindex="0"]')
        ?.focus(),
    );
  });

  // Saving the open book first can take a moment. The page about to go waits:
  // a form opened on it would vanish with it.
  const [leaving, setLeaving] = useState(false);
  const leave = useStudioAction((show: () => void) => {
    setLeaving(true);
    void d
      .flushProject()
      .finally(() => setLeaving(false))
      .then((saved) => {
        if (!saved) return;
        setMenu(null);
        closeDrawer();
        show();
      });
  });
  const showLibrary = useStudioAction((showProject = false) =>
    leave(() => {
      if (showProject)
        setFolderId(
          d.library.find((book) => book.id === d.projectId)?.folderId || null,
        );
      setScreen(showProject && d.folders.length > 1 ? "project" : "home");
    }),
  );

  const goHome = useStudioAction(() => showLibrary());
  const showTrash = useStudioAction(() => leave(() => setScreen("trash")));

  const openImport = useStudioAction(() => {
    if (!d.loading) importInput.current?.click();
  });
  const importing = useRef(false);
  const pdfChoice = useRef<(added: boolean) => void>(undefined);
  // Resolves once the page picker, when there is one, has been answered.
  async function importPdf(file: File) {
    const pdf = await d.openPdfFile(file);
    if (!pdf) return false;
    // A scan opens the picker, which offers to read it.
    if (
      pdf.pageCount === 1 &&
      !pdf.exercises?.length &&
      !(pdf.scanned && OCR_AVAILABLE)
    )
      return d.importPdfPages(pdf, [1], true);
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
  const openReady = useStudioAction(async (load: () => Promise<File>) => {
    try {
      if (!(await d.importProject(await load()))) return false;
      setScreen("book");
      return true;
    } catch {
      d.notify(
        t("Part of Drawit did not load. Reload the page, then try again."),
      );
      return false;
    }
  });
  const openSample = useStudioAction(async () => {
    const opened = await openReady(async () =>
      (await import("./sampleBook")).sampleBook(),
    );
    if (opened) d.fit();
  });
  const openExample = useEffectEvent(async (name: string) => {
    const unlock = d.lock(t("Opening book…"));
    const opened = await openReady(async () => {
      try {
        const file = `${encodeURIComponent(name)}.drawit.json`;
        const response = await fetch(`examples/${file}`);
        if (!response.ok) throw new Error(response.statusText);
        return new File([await response.blob()], file);
      } finally {
        unlock();
      }
    });
    // Reloading the page tries again after a failure, and only then: each time
    // adds a book.
    if (opened) history.replaceState(null, "", location.pathname);
    else setScreen("home");
  });
  const exampleAsked = useRef(false);
  const ready = !d.loading && d.library.length > 0;
  useEffect(() => {
    if (!example || !ready || exampleAsked.current) return;
    exampleAsked.current = true;
    void openExample(example);
  }, [ready]);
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
  const manageProject = useStudioAction((id: string) =>
    leave(() => {
      setFolderId(id);
      setScreen("project");
    }),
  );
  const enterProject = useStudioAction((id: string) => {
    const books = d.library.filter((book) => book.folderId === id);
    if (books.length === 1) openBook(books[0].id);
    else manageProject(id);
  });
  const openBook = useStudioAction((id: string) => {
    void d.openProject(id).then((opened) => {
      if (opened) {
        setFolderId(d.library.find((book) => book.id === id)?.folderId || null);
        closeDrawer();
        setScreen("book");
      }
    });
  });
  const openLink = useStudioAction((link: LinkTarget) => {
    const [kind, id] = link.split(":");
    const targets = kind === "sheet" ? d.pages : d.library;
    if (!targets.some((target) => target.id === id))
      d.notify(t("This sheet or book is not there anymore."));
    else if (kind === "sheet") void d.switchPage(id);
    else openBook(id);
  });
  const openHit = useStudioAction(async (hit: ContentHit) => {
    if (!(await d.openProject(hit.book))) return;
    setFolderId(d.library.find(({ id }) => id === hit.book)?.folderId || null);
    setScreen("book");
    if (!(await d.switchPage(hit.sheet))) return;
    if (hit.object) d.showObjects([hit.object]);
    else search.find(hit.book, hit.found);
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

  const openInsert = useStudioAction((typing: boolean, from?: HTMLElement) => {
    if (!d.canReload()) return;
    const button = from && boxOf(from);
    const rect = d.stageEl.current?.getBoundingClientRect();
    if (!rect) return;
    setMenu(null);
    setInsertAt({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 3,
      ...pointer.current,
      typing,
      above: button && { x: button.right - 300, y: button.top - 12 },
    });
  });

  const editFigure = () => {
    const target = d.selectedFigure();
    if (target && d.canReload()) setFigure({ target });
  };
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
      sample: !d.loading && openSample,
      "new-project":
        !d.loading &&
        screen === "home" &&
        (() => libraryAction.current?.("project")),
      "new-book":
        !d.loading &&
        (screen === "home" || screen === "project") &&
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
      sheets: showSheets,
      objects: !!d.objects.length && showObjects,
      "rename-sheet": () => {
        setUiHidden(false);
        requestAnimationFrame(() =>
          document
            .querySelector<HTMLButtonElement>("button.sheet-title")
            ?.click(),
        );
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
        setFigure({ start: "curve" });
      },
      code: () => {
        if (!d.canReload()) return;
        setMenu(null);
        setFigure({ start: "code" });
      },
      "edit-figure": !!d.selectedFigure()?.solid && editFigure,
      "edit-code": !!d.selectedFigure()?.code && editFigure,
      "edit-equation":
        !!d.selectedEquation() &&
        (() => {
          const target = d.selectedEquation();
          if (target && d.canReload()) setEquation({ target });
        }),
      "table-cells": !!d.selectedTable && openTableEditor,
      "table-cell": () => typeInTableCell(),
      ruler: openGeometry("ruler"),
      "set-square": openGeometry("square"),
      compass: openGeometry("compass"),
      "read-aloud": canSpeak() && speech.toggle,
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
    const favorite = d.library.find(({ id }) => id === d.projectId)?.favorite;
    commands.push(
      ...(inBook
        ? [
            {
              id: "favorite",
              label: favorite
                ? t("Remove this book from favorites")
                : t("Add this book to favorites"),
              run: () => void d.markFavorite(d.projectId, !favorite),
            },
          ]
        : []),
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
    if (!menu) return closeDrawer();
    setMenu(null);
    return true;
  });
  const closeCommandDialog = () => setCommandDialog(undefined);
  const placeFigure = (build: (color: string) => Group) =>
    d.placeFigure(build, figure?.point, figure?.target);
  const linkItems = (at: NonNullable<typeof linking>): InsertItem[] => {
    const item =
      (group: string, kind: "sheet" | "book") =>
      ({ id, name }: { id: string; name: string }): InsertItem => ({
        id,
        group,
        label: name,
        icon: kind === "sheet" ? "page" : "books",
        run: () =>
          d.insertLink(`${kind}:${id}`, name, at.text ?? sheetPoint(at)),
      });
    return [
      ...d.pages
        .filter(({ id }) => id !== d.activePage)
        .map(item(t("Sheets"), "sheet")),
      ...d.library
        .filter(({ id }) => id !== d.projectId)
        .map(item(t("Books"), "book")),
    ];
  };
  const insertItems = (at: { x: number; y: number }): InsertItem[] => {
    const insert = (item: Omit<InsertItem, "group">) => ({
      ...item,
      group: t("Insert"),
    });
    // Tools that are not worth a place in the dock; some need their settings.
    const tool = (id: Tool, keywords: string, settings = false) => {
      const { icon, label } = toolCommands.find((item) => item.id === id)!;
      const run = () => {
        d.setTool(id);
        if (settings) setSettingsCollapsed(false);
        if (id === "signature" && !d.annotations.signature.length)
          d.annotations.setSignatureOpen(true);
      };
      return { id, icon, label, keywords, hint: shortcut(id), run };
    };
    return [
      insert({
        id: "import",
        label: t("PDF, exercise or image"),
        icon: "import",
        keywords:
          "importer fichier file exercice cours sujet td photo png jpeg capture carnet book",
        run: openImport,
      }),
      insert({
        id: "table",
        label: t("Table"),
        icon: "table",
        hint: shortcut("table"),
        keywords: "tableau grille grid",
        run: openTableMenu,
      }),
      ...(d.selectedTable
        ? [
            insert({
              id: "table-cell",
              label: t("Type in a table cell"),
              icon: "text",
              hint: shortcut("table-cell"),
              keywords: "tableau cellule case table cell",
              run: () => typeInTableCell(at),
            }),
          ]
        : []),
      insert({
        id: "equation",
        label: t("Equation"),
        icon: "equation",
        hint: shortcut("equation"),
        keywords: "latex math maths formule formula équation",
        run: () => setEquation({ point: sheetPoint(at) }),
      }),
      insert({
        id: "curve",
        label: t("Function curve"),
        icon: "curve",
        keywords:
          "courbe fonction graphe graphique tracer repère axes graph plot y = f(x)",
        run: () => setFigure({ start: "curve", point: sheetPoint(at) }),
      }),
      insert({
        id: "figure",
        label: t("Solid or surface"),
        icon: "solid",
        hint: shortcut("figure"),
        keywords:
          "3d solide volume cube pavé pyramide prisme tétraèdre cylindre cône sphère surface cavalière box cylinder cone sphere",
        run: () => setFigure({ point: sheetPoint(at) }),
      }),
      insert({
        id: "code",
        label: t("Code"),
        icon: "code",
        hint: shortcut("code"),
        keywords:
          "programme algorithme listing snippet python java c sql html ocaml informatique",
        run: () => setFigure({ start: "code", point: sheetPoint(at) }),
      }),
      insert({
        id: "clip",
        label: t("Clip from PDF"),
        icon: "clip",
        keywords: "extrait clip pdf",
        run: () => setCommandDialog("clip"),
      }),
      ...(linkable
        ? [
            insert({
              id: "link",
              label: t("Link to a sheet or a book"),
              icon: "link",
              hint: "@",
              keywords: "lien vers feuille carnet link",
              run: () => setLinking(at),
            }),
          ]
        : []),
      insert(tool("note", "commentaire comment")),
      insert(tool("check", "case coche check", true)),
      insert(tool("mask", "cacher masquer réponse réviser cover revise")),
      ...commands
        .filter(({ id }) => id === "hide-answers" || id === "show-answers")
        .map(({ id, label, run }) =>
          insert({
            id,
            label,
            icon: id === "hide-answers" ? "eyeOff" : "eye",
            keywords: "cacher montrer réponses réviser answers",
            run,
          }),
        ),
      insert(tool("stamp", "tampon", true)),
      insert(tool("signature", "signer sign", true)),
      ...[
        tool("hand", "déplacer main move"),
        tool("text-select", "copier lire read copy pdf"),
        tool("eyedropper", "pipette couleur color"),
        ...(
          [
            ["ruler", "ruler", "ruler", "règle géométrie mesurer geometry"],
            [
              "square",
              "set-square",
              "setSquare",
              "équerre géométrie angle droit",
            ],
            [
              "compass",
              "compass",
              "compass",
              "compas géométrie cercle arc circle",
            ],
          ] as const
        ).map(([tool, id, icon, keywords]) => ({
          id,
          icon,
          label: definitions.find((item) => item.id === id)!.label,
          hint: shortcut(id),
          keywords,
          run: openGeometry(tool),
        })),
        ...(canSpeak()
          ? [
              {
                id: "read-aloud",
                icon: "speak" as const,
                label: speech.reading ? t("Stop reading") : t("Read aloud"),
                hint: shortcut("read-aloud"),
                keywords:
                  "lire énoncé voix haute écouter vocal speech voice listen",
                run: speech.toggle,
              },
            ]
          : []),
      ].map((item) => ({ ...item, group: t("Tools") })),
      ...TEMPLATES.map(({ id, label, keywords }) => ({
        id: `template-${id}`,
        group: t("New sheet"),
        label,
        icon: "page" as const,
        keywords,
        run: () => void d.addTemplate(id, label),
      })),
      ...(currentPage && !currentPage.document
        ? PAPERS.map((paper): InsertItem => ({
            id: `paper-${paper}`,
            group: t("Paper"),
            label:
              definitions.find((item) => item.id === `paper-${paper}`)?.label ??
              paper,
            icon: (currentPage.paper ?? "plain") === paper ? "check" : "paper",
            keywords: "papier paper fond background",
            run: () => d.setPaper(paper),
          }))
        : []),
    ];
  };

  return (
    <StudioProvider model={d}>
      <div
        className={`app ${uiHidden ? "hide-controls" : ""} ${settingsCollapsed ? "settings-collapsed" : ""}`}
        // A menu the keyboard has left would hide what comes next.
        onFocus={({ target }) => {
          if (menu && !target.closest(".popover, .menu-anchor, .menu-backdrop"))
            setMenu(null);
        }}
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

        {!uiHidden && sidebarOpen && (
          <Sidebar
            screen={screen}
            projectId={folderId}
            hide={sidebar.hide}
            onHome={goHome}
            onSearch={showPalette}
            onSettings={openSettings}
            onTrash={showTrash}
            onProject={manageProject}
            onBook={openBook}
            onSheet={closeDrawer}
            shortcut={shortcut}
            bindings={keys.bindings}
          />
        )}
        {!uiHidden && sidebar.drawer && (
          <button
            className="drawer-backdrop"
            tabIndex={-1}
            aria-label={t("Hide sidebar")}
            onClick={sidebar.hide}
          />
        )}
        <div className="app-main" inert={sidebar.drawer}>
          {!uiHidden && (
            <StudioHeader
              {...{
                screen,
                sidebarOpen,
                showSidebar,
                showSheets,
                menu,
                toggleMenu,
                setMenu,
                currentPage,
                search,
                grid,
                setGrid,
                openReplay,
                openAlignment,
                startPresentation,
                toggleFullscreen,
                showHelp,
                shortcut,
              }}
              openClipSource={clipSource ? openClipSource : undefined}
              findLabel={withShortcut(t("Find in PDF book"), "find")}
            />
          )}
          <StudioCanvas
            {...{
              screen,
              currentPage,
              grid,
              uiHidden,
              search,
              shortcut,
              openLink,
              geometry,
              closeGeometry,
            }}
          />
          {!uiHidden && (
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
                openInsert,
                shortcut,
              }}
            />
          )}
          {screen === "trash" && (
            <TrashPage {...{ sidebarOpen, showSidebar }} />
          )}
          {(screen === "home" || screen === "project") && (
            <LibraryHome
              view={screen}
              folderId={folderId}
              leaving={leaving}
              sidebarOpen={sidebarOpen}
              showSidebar={showSidebar}
              onHome={goHome}
              actionRef={libraryAction}
              onImport={openImport}
              onSample={openSample}
              manageProject={manageProject}
              onProject={enterProject}
              onOpenBook={openBook}
              onCreateBook={createBook}
            />
          )}
        </div>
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
            {d.toast.deletedBookId && (
              <button
                onClick={() => void d.restoreBook(d.toast!.deletedBookId!)}
                disabled={d.loading}
              >
                {t("Restore")}
              </button>
            )}
            {d.toast.share && (
              <button onClick={d.toast.share}>{t("Share")}</button>
            )}
            {d.toast.selectExercise && (
              <button
                onClick={() => {
                  if (d.canReload()) setCommandDialog("select-exercise");
                }}
                disabled={d.loading}
              >
                {t("Select an area")}
              </button>
            )}
            {returnSheet && (
              <button
                onClick={() => void d.switchPage(returnSheet.id)}
                disabled={d.loading}
              >
                {t("Back to {name}", { name: returnSheet.name })}
              </button>
            )}
          </div>
        )}
        {speech.reading && !d.toast && (
          // Not a status: a screen reader would talk over the voice.
          <div role="group" aria-label={t("Reading aloud")} className="toast">
            <Icon name="speak" size={18} />
            <span>{t("Reading aloud…")}</span>
            <button onClick={speech.stop}>{t("Stop")}</button>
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
        {commandDialog === "palette" && (
          <CommandPalette
            commands={commands}
            search={(words, signal, report) =>
              searchBooks(d.library, words, signal, (hits, reading) =>
                report(
                  hits.map((hit) => ({
                    id: `found:${hit.book}:${hit.sheet}`,
                    label: hit.excerpt,
                    found: hit.found,
                    hint: `${d.library.find(({ id }) => id === hit.book)?.name} · ${hit.name}`,
                    run: () => void openHit(hit),
                  })),
                  reading,
                ),
              )
            }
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
        {banner === "update" && (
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
        {banner === "backup" && (
          <aside className="update-banner" aria-label={t("Backup folder")}>
            <span role="status">{backupProblem(backup.status!)}</span>
            {problem === "paused" ? (
              <button
                type="button"
                className="primary-button"
                disabled={backup.copying}
                onClick={() => void backup.resume()}
              >
                {t("Resume")}
              </button>
            ) : (
              <button
                type="button"
                className="secondary-button"
                onClick={openSettings}
              >
                {t("Settings")}
              </button>
            )}
            <IconButton
              icon="close"
              label={t("Ignore")}
              onClick={() => setIgnored(problem)}
            />
          </aside>
        )}
        {banner === "news" && (
          <aside className="update-banner" aria-label={t("What’s new")}>
            <span role="status">{t("Drawit was updated.")}</span>
            <button type="button" className="primary-button" onClick={openNews}>
              {t("What’s new")}
            </button>
            <IconButton icon="close" label={t("Ignore")} onClick={news.read} />
          </aside>
        )}
        <Suspense fallback={null}>
          {pendingPdf && (
            <PdfImportDialog
              pdf={pendingPdf}
              importPages={(pageNumbers, noExercise) => {
                setPendingPdf(null);
                void d
                  .importPdfPages(pendingPdf, pageNumbers, noExercise)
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
              above={insertAt.above}
              typing={insertAt.typing}
              close={() => setInsertAt(null)}
              items={insertItems(insertAt)}
            />
          )}
          {linking && (
            <InsertMenu
              at={linking}
              typing
              title={t("Link to a sheet or a book")}
              search={t("Search a sheet or a book")}
              close={(typed) => {
                setLinking(null);
                if (linking.text && typed !== undefined)
                  d.typeText(linking.text, typed);
              }}
              items={linkItems(linking)}
            />
          )}
          {figure &&
            (figure.start === "code" || figure.target?.code ? (
              <CodeDialog
                initial={figure.target?.code}
                submit={placeFigure}
                close={() => setFigure(null)}
              />
            ) : (
              <FigureDialog
                initial={figure.target?.solid}
                curve={figure.start === "curve"}
                submit={placeFigure}
                close={() => setFigure(null)}
              />
            ))}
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
          {(commandDialog === "clip" ||
            commandDialog === "select-exercise") && (
            <PdfClipDialog
              pages={d.pages}
              activePage={d.activePage}
              insert={
                commandDialog === "clip"
                  ? d.importImage
                  : (_file, { sheetId, region }) =>
                      d.importPdfArea(sheetId, region)
              }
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
              backup={backup}
              changeLanguage={(setting) => {
                void d.flushProject().then((saved) => {
                  if (!saved) return;
                  saveLanguageSetting(setting);
                  location.reload();
                });
              }}
              close={closeCommandDialog}
              shortcuts={() => setCommandDialog("shortcuts")}
              news={openNews}
            />
          )}
          {commandDialog === "news" && (
            <NewsDialog close={closeCommandDialog} />
          )}
        </Suspense>
        {commandDialog === "shortcuts" && (
          <ShortcutSettings keys={keys} close={closeCommandDialog} />
        )}
      </div>
    </StudioProvider>
  );
}
