import { memo, useEffect, useId, useLayoutEffect, useState } from "react";
import { eventShortcut, shortcutFor, type Bindings } from "./commands";
import { Icon } from "./icons";
import type { DrawingPage } from "./project";
import { SHEET_ROW_HEIGHT, sheetWindow } from "./sheetOrder";
import type { SheetThumbnails } from "./sheetThumbnails";
import { useStudioBooks, useStudioSheets } from "./studioContexts";
import { useSheetDrag } from "./useSheetDrag";
import { boxOf, interfaceSize, pointerOf } from "./mobileLayout";
import { t } from "./i18n";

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
  cache,
  bindings,
  picked,
}: {
  cache: SheetThumbnails;
  bindings: Bindings;
  // A phone closes its drawer once a sheet is chosen.
  picked: () => void;
}) {
  const sheets = useStudioSheets();
  const { loading } = useStudioBooks();
  const { pages, activePage, reorderPage } = sheets;
  const drag = useSheetDrag(pages, reorderPage);
  const [metrics, setMetrics] = useState({
    top: 0,
    height: SHEET_ROW_HEIGHT * 8,
  });
  const [actions, setActions] = useState<{
    id: string;
    x: number;
    y: number;
  }>();
  const [rename, setRename] = useState<string>();
  const menu = useId();
  // Drawing must stay fluid, and a picture costs a full render: the one of the
  // open sheet waits until the pointer comes to the list, or another opens.
  const [seen, setSeen] = useState({ activePage, pages });
  if (seen.activePage !== activePage) setSeen({ activePage, pages });
  const pictured = (page: DrawingPage) =>
    page.id === activePage
      ? (seen.pages.find(({ id }) => id === page.id) ?? page)
      : page;

  function updateRange(node: HTMLDivElement) {
    setMetrics({ top: node.scrollTop, height: node.clientHeight });
  }

  // The open sheet stays in sight, whether it was picked here or not.
  const current = pages.findIndex((page) => page.id === activePage);
  useLayoutEffect(() => {
    const node = drag.list.current;
    if (!node) return;
    const top = current * SHEET_ROW_HEIGHT;
    if (
      top < node.scrollTop ||
      top + SHEET_ROW_HEIGHT > node.scrollTop + node.clientHeight
    )
      node.scrollTop = top - (node.clientHeight - SHEET_ROW_HEIGHT) / 2;
    updateRange(node);
  }, [drag.list, current]);
  useEffect(() => {
    const node = drag.list.current;
    if (!node) return;
    const observer = new ResizeObserver(() => updateRange(node));
    observer.observe(node);
    return () => observer.disconnect();
  }, [drag.list]);

  const { start, end } = sheetWindow(pages.length, metrics.top, metrics.height);
  const menuPage = pages.find((page) => page.id === actions?.id);
  function openActions(id: string, x: number, y: number) {
    setRename(undefined);
    // Five rows, 44 px high on a phone, kept on screen.
    const lowest = innerHeight / interfaceSize() - 236;
    setActions({ id, x: Math.max(8, x), y: Math.min(y, lowest) });
  }
  const closeActions = () => setActions(undefined);

  return (
    <div
      className="sheet-panel"
      onPointerEnter={() => setSeen({ activePage, pages })}
    >
      <div
        className="sheet-list"
        role="group"
        aria-label={t("Sheets")}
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
                  const { x, y } = pointerOf(event);
                  openActions(page.id, x, y);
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
                    closeActions();
                    drag.begin(event, page.id);
                  }}
                >
                  <Icon name="grip" size={18} />
                </button>
                <button
                  type="button"
                  className="sheet-list-item"
                  aria-pressed={page.id === activePage}
                  title={page.name}
                  onClick={() => {
                    void sheets.switchPage(page.id);
                    picked();
                  }}
                >
                  <SheetPreview cache={cache} page={pictured(page)} />
                  <span>{page.name}</span>
                </button>
                <button
                  type="button"
                  className="sheet-row-menu"
                  aria-label={t("Actions for {name}", { name: page.name })}
                  aria-expanded={actions?.id === page.id}
                  disabled={loading}
                  onClick={(event) => {
                    const box = boxOf(event.currentTarget);
                    openActions(page.id, box.right - 180, box.bottom);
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
      {menuPage && actions && (
        <>
          <button
            type="button"
            className="insert-backdrop"
            aria-label={t("Close menu")}
            tabIndex={-1}
            onClick={closeActions}
          />
          <div
            className="popover sheet-actions"
            role="group"
            aria-labelledby={menu}
            style={{ left: actions.x, top: actions.y }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              closeActions();
            }}
          >
            <span id={menu} hidden>
              {t("Actions for {name}", { name: menuPage.name })}
            </span>
            {rename !== undefined ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  sheets.renamePage(
                    menuPage.id,
                    rename.trim() || menuPage.name,
                  );
                  closeActions();
                }}
              >
                <input
                  autoFocus
                  aria-label={t("Rename sheet")}
                  value={rename}
                  maxLength={60}
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => setRename(event.target.value)}
                />
                <button type="submit" className="primary-button">
                  {t("Save name")}
                </button>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  className="menu-item"
                  autoFocus
                  onClick={() => setRename(menuPage.name)}
                >
                  <Icon name="edit" size={18} /> {t("Rename sheet")}
                </button>
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    sheets.duplicatePage(menuPage.id);
                    closeActions();
                  }}
                >
                  <Icon name="copy" size={18} /> {t("Duplicate sheet")}
                </button>
                {([-1, 1] as const).map((by) => {
                  const to = pages.indexOf(menuPage) + by;
                  return (
                    // Stays open, and in the keyboard's way, for a next step.
                    <button
                      key={by}
                      type="button"
                      className="menu-item"
                      aria-disabled={to < 0 || to >= pages.length}
                      onClick={() => reorderPage(menuPage.id, to)}
                    >
                      <Icon name={by < 0 ? "arrowUp" : "arrowDown"} size={18} />{" "}
                      {by < 0 ? t("Move sheet up") : t("Move sheet down")}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    sheets.deletePage(menuPage.id);
                    closeActions();
                  }}
                >
                  <Icon name="trash" size={18} /> {t("Delete sheet")}
                </button>
              </>
            )}
          </div>
        </>
      )}
      <button
        type="button"
        className="side-row sheet-add"
        disabled={loading}
        onClick={() => {
          sheets.addPage();
          picked();
        }}
      >
        <Icon name="plus" size={18} />
        <span>{t("New sheet")}</span>
      </button>
      {sheets.deletedPages.length > 0 && (
        <button
          type="button"
          className="side-row sheet-add"
          disabled={loading}
          onClick={() => void sheets.restoreDeletedPage()}
        >
          <Icon name="undo" size={18} />
          <span>{t("Restore last deleted sheet")}</span>
        </button>
      )}
    </div>
  );
}
