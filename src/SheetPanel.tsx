import { type SheetSize } from "./project";
import { useStudioSheets, useStudioBooks } from "./studioContexts";
import { memo, useEffect, useLayoutEffect, useState } from "react";
import { eventShortcut, shortcutFor, type Bindings } from "./commands";
import { CommandDialog } from "./CommandDialogs";
import { Icon } from "./icons";
import { SHEET_ROW_HEIGHT, sheetWindow } from "./sheetOrder";
import { useSheetDrag } from "./useSheetDrag";
import type { SheetThumbnails } from "./sheetThumbnails";
import type { DrawingPage } from "./project";
import type { Paper } from "./paper";
import { plural, t } from "./i18n";

export const PAPER_OPTIONS: [Paper, string][] = [
  ["plain", t("Plain")],
  ["lines", t("Lined")],
  ["squares", t("Squared (5 mm)")],
  ["seyes", t("Seyès")],
  ["graph", t("Graph paper (mm)")],
  ["dots", t("Dot grid")],
];

const SheetPreview = memo(function SheetPreview({
  cache,
  page,
}: {
  cache: SheetThumbnails;
  page: DrawingPage;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => cache.watch(page, setUrl), [cache, page]);
  return (
    <span className="sheet-thumbnail">
      {url ? (
        <img src={url} alt="" draggable={false} />
      ) : (
        <Icon name="page" size={18} />
      )}
    </span>
  );
});

export function SheetPanel({
  currentPage,
  cache,
  close,
  bindings,
}: {
  currentPage?: DrawingPage;
  cache: SheetThumbnails;
  close: () => void;
  bindings: Bindings;
}) {
  const sheets = useStudioSheets();
  const bookState = useStudioBooks();
  const pages = sheets.pages;
  const activePage = sheets.activePage;
  const current = pages.find((page) => page.id === activePage);
  const reorderPage = sheets.reorderPage;
  const loading = bookState.loading;
  const drag = useSheetDrag(pages, reorderPage);
  const [metrics, setMetrics] = useState({
    top: 0,
    height: SHEET_ROW_HEIGHT * 5,
  });
  const [actions, setActions] = useState<string>();
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [rename, setRename] = useState<string>();

  function updateRange(node: HTMLDivElement) {
    setMetrics({ top: node.scrollTop, height: node.clientHeight });
  }

  const [openingIndex] = useState(() =>
    pages.findIndex((page) => page.id === activePage),
  );
  useLayoutEffect(() => {
    const node = drag.list.current;
    if (!node) return;
    node.scrollTop = Math.max(
      0,
      openingIndex * SHEET_ROW_HEIGHT -
        (node.clientHeight - SHEET_ROW_HEIGHT) / 2,
    );
    updateRange(node);
    const observer = new ResizeObserver(() => updateRange(node));
    observer.observe(node);
    return () => observer.disconnect();
  }, [drag.list, openingIndex]);

  const { start, end } = sheetWindow(pages.length, metrics.top, metrics.height);
  const menuPage = pages.find((page) => page.id === actions);

  return (
    <section
      className="popover sheets-popover"
      aria-label={t("Choose a sheet")}
    >
      <h2>
        {t("Sheets")}{" "}
        <span>{plural(pages.length, "{count} sheet", "{count} sheets")}</span>
      </h2>
      <label className="sheet-rename">
        {t("Sheet name")}
        <input
          value={currentPage?.name || ""}
          maxLength={60}
          disabled={loading}
          onChange={(event) =>
            sheets.renamePage(activePage, event.target.value)
          }
          onBlur={() => void bookState.flushProject()}
          aria-label={t("Sheet name")}
        />
      </label>
      <label className="sheet-rename">
        {t("Paper")}
        <select
          value={current?.paper ?? "plain"}
          onChange={(event) => sheets.setPaper(event.target.value as Paper)}
          disabled={loading || !current || !!current.document}
          title={
            current?.document
              ? t("PDF sheets keep their own background.")
              : undefined
          }
        >
          {PAPER_OPTIONS.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="sheet-rename">
        {t("New sheet size")}
        <select
          value={sheets.sheetSize}
          onChange={(event) =>
            sheets.setSheetSize(event.target.value as SheetSize)
          }
          disabled={loading}
        >
          <option value="landscape">{t("Landscape (1600 × 1000)")}</option>
          <option value="portrait">{t("Portrait (1000 × 1600)")}</option>
          <option value="a4">{t("A4 portrait (595 × 842)")}</option>
        </select>
      </label>
      <div
        className="sheet-list"
        ref={drag.list}
        onScroll={(event) => updateRange(event.currentTarget)}
        onPointerMove={drag.update}
        onPointerUp={(event) => drag.finish(event, true)}
        onPointerCancel={drag.finish}
        onLostPointerCapture={drag.finish}
        onKeyDown={(event) => {
          const key = eventShortcut(event.nativeEvent);
          const direction =
            key === shortcutFor(bindings, "move-up")
              ? -1
              : key === shortcutFor(bindings, "move-down")
                ? 1
                : 0;
          if (!key || !direction) return;
          const id = (event.target as HTMLElement).closest<HTMLElement>(
            "[data-sheet-id]",
          )?.dataset.sheetId;
          if (!id) return;
          event.preventDefault();
          if (event.repeat) return;
          const index = pages.findIndex((page) => page.id === id);
          const to = index + direction;
          if (to < 0 || to >= pages.length) return;
          reorderPage(id, to);
          const node = drag.list.current!;
          if (to * SHEET_ROW_HEIGHT < node.scrollTop)
            node.scrollTop = to * SHEET_ROW_HEIGHT;
          else if (
            (to + 1) * SHEET_ROW_HEIGHT >
            node.scrollTop + node.clientHeight
          )
            node.scrollTop = (to + 1) * SHEET_ROW_HEIGHT - node.clientHeight;
          updateRange(node);
        }}
      >
        <div
          className="sheet-scroll-space"
          style={{ height: pages.length * SHEET_ROW_HEIGHT }}
        >
          {pages.slice(start, end).map((page, offset) => {
            const index = start + offset;
            return (
              <div
                className={`sheet-row ${page.id === activePage ? "selected" : ""} ${page.id === drag.dragged ? "dragging" : ""}`}
                data-sheet-id={page.id}
                key={page.id}
                style={{
                  top: index * SHEET_ROW_HEIGHT,
                  height: SHEET_ROW_HEIGHT,
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  setActions(page.id);
                  setRename(undefined);
                }}
              >
                <button
                  type="button"
                  className="sheet-reorder"
                  aria-label={t("Reorder {name}", { name: page.name })}
                  aria-keyshortcuts={["move-up", "move-down"]
                    .map((id) => shortcutFor(bindings, id))
                    .join(" ")}
                  disabled={loading}
                  onPointerDown={(event) => {
                    setActions(undefined);
                    drag.begin(event, page.id);
                  }}
                >
                  <Icon name="grip" size={18} />
                </button>
                <button
                  type="button"
                  className="sheet-list-item"
                  aria-pressed={page.id === activePage}
                  disabled={loading}
                  onClick={() => {
                    void sheets.switchPage(page.id);
                    close();
                  }}
                >
                  <SheetPreview cache={cache} page={page} />
                  <span>{page.name}</span>
                  <small>{index + 1}</small>
                </button>
                <button
                  type="button"
                  className="sheet-row-menu"
                  aria-label={t("Actions for {name}", { name: page.name })}
                  aria-expanded={actions === page.id}
                  disabled={loading}
                  onClick={() => {
                    setActions(actions === page.id ? undefined : page.id);
                    setRename(undefined);
                  }}
                >
                  <Icon name="more" size={18} />
                </button>
              </div>
            );
          })}
          {drag.slot !== undefined && (
            <div
              className="sheet-insertion"
              style={{
                top: Math.min(
                  drag.slot * SHEET_ROW_HEIGHT,
                  pages.length * SHEET_ROW_HEIGHT - 2,
                ),
              }}
            />
          )}
        </div>
      </div>
      {menuPage && (
        <div
          className="sheet-actions"
          role="group"
          aria-label={t("Actions for {name}", { name: menuPage.name })}
        >
          {rename !== undefined ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                sheets.renamePage(menuPage.id, rename.trim() || menuPage.name);
                setRename(undefined);
                setActions(undefined);
              }}
            >
              <input
                autoFocus
                aria-label={t("Rename sheet")}
                value={rename}
                maxLength={60}
                onChange={(event) => setRename(event.target.value)}
              />
              <button type="submit">{t("Save name")}</button>
            </form>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  sheets.duplicatePage(menuPage.id);
                  close();
                }}
              >
                {t("Duplicate sheet")}
              </button>
              <button type="button" onClick={() => setRename(menuPage.name)}>
                {t("Rename sheet")}
              </button>
              <button
                type="button"
                onClick={() => {
                  sheets.deletePage(menuPage.id);
                  close();
                }}
              >
                {t("Delete sheet")}
              </button>
            </>
          )}
        </div>
      )}
      <div className="menu-separator" />
      <button
        className="menu-item"
        onClick={() => {
          sheets.deletePage();
          close();
        }}
        disabled={loading}
      >
        <Icon name="trash" size={18} /> {t("Delete this sheet")}
      </button>
      <button
        type="button"
        className="secondary-button"
        disabled={loading}
        onClick={() =>
          setDeleteTarget({ id: bookState.projectId, name: bookState.name })
        }
      >
        <Icon name="trash" size={18} /> {t("Delete book")}
      </button>
      {deleteTarget && (
        <CommandDialog
          id="delete-open-book"
          title={t("Delete book")}
          close={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        >
          <p>
            {t("Delete “{name}” and all its sheets from this device?", {
              name: deleteTarget.name,
            })}
          </p>
          <div className="dialog-actions">
            <button
              type="button"
              autoFocus
              className="secondary-button"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              {t("Cancel")}
            </button>
            <button
              type="button"
              className="secondary-button library-danger"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true);
                try {
                  if (await bookState.removeProject(deleteTarget.id)) close();
                } finally {
                  setDeleting(false);
                  setDeleteTarget(null);
                }
              }}
            >
              {t("Delete book")}
            </button>
          </div>
        </CommandDialog>
      )}
      {sheets.deletedPages.length > 0 && (
        <button
          className="menu-item"
          onClick={() => {
            void sheets.restoreDeletedPage();
            close();
          }}
          disabled={loading}
        >
          <Icon name="undo" size={18} /> {t("Restore last deleted sheet")}
        </button>
      )}
    </section>
  );
}
