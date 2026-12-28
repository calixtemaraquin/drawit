import { useCallback } from "react";
import { blankPage, rememberDeletedPage, type DeletedPage } from "./project";
import { loadPage, paperBackground, restorePage } from "./documents";
import type { Paper } from "./paper";
import type { DrawingSession, SheetDeletion } from "./useDrawingSession";
import type { DrawingView } from "./useDrawingView";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingPersistence } from "./useDrawingPersistence";
import type { DrawingHistory } from "./useDrawingHistory";
import type { Template } from "./templates";
import { t } from "./i18n";

function motionDelay(milliseconds: number) {
  return new Promise((resolve) =>
    setTimeout(
      resolve,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : milliseconds,
    ),
  );
}

export type DrawingPages = ReturnType<typeof useDrawingPages>;

export function useDrawingPages({
  canvas,
  busy,
  restoring,
  histories,
  pagesRef,
  setPages,
  activeRef,
  setActivePage,
  deletedRef,
  setDeletedPages,
  setLoading,
  setPageMotion,
  recentDeletion,
  restoredDeletion,
  pageViews,
  nextPageNumber,
  sheetSize,
  notify,
  arrive,
  syncView,
  configure,
  persist,
  commit,
  restore,
  syncHistory,
  reorderPage,
}: DrawingSession &
  DrawingView &
  DrawingTools &
  DrawingPersistence &
  DrawingHistory) {
  const renamePage = useCallback(
    (id: string, value: string) => {
      if (busy.current) return;
      const name = value.slice(0, 60);
      if (pagesRef.current.find((page) => page.id === id)?.name === name)
        return;
      const updatedAt = Date.now();
      pagesRef.current = pagesRef.current.map((page) =>
        page.id === id ? { ...page, name, updatedAt } : page,
      );
      setPages(pagesRef.current);
      persist();
    },
    [busy, pagesRef, persist, setPages],
  );
  const setPaper = useCallback(
    (paper: Paper) => {
      const c = canvas.current;
      const page = pagesRef.current.find((p) => p.id === activeRef.current);
      if (!c || !page || page.document || busy.current) return;
      if ((page.paper ?? "plain") === paper) return;
      const next = { ...page, updatedAt: Date.now() };
      if (paper === "plain") delete next.paper;
      else next.paper = paper;
      pagesRef.current = pagesRef.current.map((p) =>
        p.id === page.id ? next : p,
      );
      setPages(pagesRef.current);
      c.backgroundImage = paperBackground(next);
      c.requestRenderAll();
      persist();
    },
    [activeRef, busy, canvas, pagesRef, persist, setPages],
  );
  const switchPage = useCallback(
    async (id: string) => {
      const c = canvas.current,
        page = pagesRef.current.find((p) => p.id === id);
      if (!c || !page || busy.current) return false;
      if (id === activeRef.current) return true;
      commit(false);
      busy.current = true;
      restoring.current = true;
      setLoading(true);
      try {
        await loadPage(c, page);
        activeRef.current = id;
        setActivePage(id);
        recentDeletion.current = false;
        restoredDeletion.current = null;
        configure();
        const previousView = pageViews.current[id];
        if (previousView) {
          c.setViewportTransform(previousView);
          syncView();
        } else arrive();
      } catch {
        notify(t("Could not open the sheet."));
      } finally {
        busy.current = false;
        restoring.current = false;
        setLoading(false);
        configure();
      }
      commit(!histories.current[id]);
      return activeRef.current === id;
    },
    [
      canvas,
      pagesRef,
      busy,
      activeRef,
      commit,
      restoring,
      setLoading,
      histories,
      setActivePage,
      recentDeletion,
      restoredDeletion,
      configure,
      pageViews,
      arrive,
      syncView,
      notify,
    ],
  );
  const addPage = useCallback(() => {
    if (busy.current) return;
    const page = blankPage(nextPageNumber.current++, sheetSize);
    pagesRef.current = [...pagesRef.current, page];
    setPages(pagesRef.current);
    persist();
    void switchPage(page.id);
  }, [
    busy,
    nextPageNumber,
    pagesRef,
    persist,
    setPages,
    sheetSize,
    switchPage,
  ]);
  const addTemplate = useCallback(
    async (id: Template, name: string) => {
      try {
        const { fillTemplate } = await import("./templates");
        if (busy.current) return;
        const page = blankPage(nextPageNumber.current++, sheetSize);
        pagesRef.current = [
          ...pagesRef.current,
          fillTemplate(id, { ...page, name }),
        ];
        setPages(pagesRef.current);
        persist();
        void switchPage(page.id);
      } catch {
        notify(
          t("Part of Drawit did not load. Reload the page, then try again."),
        );
      }
    },
    [
      busy,
      nextPageNumber,
      notify,
      pagesRef,
      persist,
      setPages,
      sheetSize,
      switchPage,
    ],
  );
  const adjacentPage = useCallback(
    (direction: -1 | 1) => {
      const index = pagesRef.current.findIndex(
        (p) => p.id === activeRef.current,
      );
      const page = pagesRef.current[index + direction];
      if (page) void switchPage(page.id);
    },
    [activeRef, pagesRef, switchPage],
  );
  const duplicatePage = useCallback(
    (id: string) => {
      if (busy.current) return;
      const index = pagesRef.current.findIndex((page) => page.id === id);
      if (index < 0) return;
      const original = pagesRef.current[index];
      const copy = {
        ...original,
        id: crypto.randomUUID(),
        name: t("Copy of {name}", { name: original.name }).slice(0, 60),
        updatedAt: Date.now(),
        json: structuredClone(original.json),
      };
      const pages = pagesRef.current.slice();
      pages.splice(index + 1, 0, copy);
      pagesRef.current = pages;
      setPages(pages);
      persist();
      void switchPage(copy.id);
    },
    [busy, pagesRef, persist, setPages, switchPage],
  );

  const movePageBy = useCallback(
    (direction: -1 | 1, id = activeRef.current) => {
      const index = pagesRef.current.findIndex((page) => page.id === id);
      if (index >= 0) reorderPage(id, index + direction);
    },
    [activeRef, pagesRef, reorderPage],
  );

  const deletePage = useCallback(
    async (
      replay?: SheetDeletion,
      id = replay?.sheetId ?? activeRef.current,
    ) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      commit(false);
      const index = pagesRef.current.findIndex((p) => p.id === id);
      if (index < 0) return;
      const deleted: DeletedPage = { page: pagesRef.current[index], index };
      if (id !== activeRef.current) {
        const remaining = pagesRef.current.filter((page) => page.id !== id);
        pagesRef.current = remaining;
        setPages(remaining);
        deletedRef.current = rememberDeletedPage(deletedRef.current, deleted);
        setDeletedPages(deletedRef.current);
        recentDeletion.current = true;
        restoredDeletion.current = null;
        syncHistory();
        persist();
        notify(t("Sheet deleted. Undo brings it back."), id);
        return;
      }
      busy.current = true;
      restoring.current = true;
      if (!replay) {
        setLoading(true);
        setPageMotion("deleting");
      }
      c.isDrawingMode = false;
      try {
        if (!replay) await motionDelay(300);
        if (canvas.current !== c) return;
        const remaining = pagesRef.current.filter(
          (p) => p.id !== deleted.page.id,
        );
        if (!remaining.length) {
          const replacement =
            replay?.replacement ??
            blankPage(nextPageNumber.current++, sheetSize);
          remaining.push(replacement);
          deleted.replacementId = replacement.id;
        }
        const next = remaining[Math.min(index, remaining.length - 1)];
        await (replay ? restorePage : loadPage)(c, next);
        pagesRef.current = remaining;
        setPages(remaining);
        deletedRef.current = rememberDeletedPage(deletedRef.current, deleted);
        setDeletedPages(deletedRef.current);
        activeRef.current = next.id;
        setActivePage(next.id);
        const previousView = pageViews.current[next.id];
        if (previousView) {
          c.setViewportTransform(previousView);
          syncView();
        } else arrive();
        if (!replay) {
          setPageMotion("arriving");
          await motionDelay(180);
        }
        if (canvas.current !== c) return;
        restoring.current = false;
        configure();
        commit(!histories.current[next.id]);
        persist();
        recentDeletion.current = true;
        restoredDeletion.current = null;
        syncHistory();
        notify(t("Sheet deleted. Undo brings it back."), deleted.page.id);
      } catch {
        notify(t("Could not delete the sheet."));
      } finally {
        if (canvas.current === c) {
          restoring.current = false;
          busy.current = false;
          setLoading(false);
          setPageMotion(null);
          configure();
        }
      }
    },
    [
      activeRef,
      canvas,
      busy,
      commit,
      pagesRef,
      restoring,
      setPages,
      deletedRef,
      setDeletedPages,
      recentDeletion,
      restoredDeletion,
      syncHistory,
      persist,
      notify,
      setLoading,
      setPageMotion,
      setActivePage,
      pageViews,
      arrive,
      configure,
      histories,
      nextPageNumber,
      sheetSize,
      syncView,
    ],
  );
  const restoreDeletedPage = useCallback(async () => {
    const c = canvas.current,
      deleted = deletedRef.current.at(-1);
    if (!c || !deleted || busy.current) return;
    commit(false);
    busy.current = true;
    restoring.current = true;
    configure();
    try {
      await restorePage(c, deleted.page);
      const replacement = pagesRef.current.find(
        (page) =>
          page.id === deleted.replacementId && !page.json?.objects?.length,
      );
      const restoredPages = pagesRef.current.filter(
        (p) =>
          p.id !== deleted.replacementId || (p.json?.objects?.length || 0) > 0,
      );
      restoredPages.splice(
        Math.min(deleted.index, restoredPages.length),
        0,
        deleted.page,
      );
      pagesRef.current = restoredPages;
      setPages(restoredPages);
      deletedRef.current = deletedRef.current.slice(0, -1);
      setDeletedPages(deletedRef.current);
      activeRef.current = deleted.page.id;
      setActivePage(deleted.page.id);
      recentDeletion.current = false;
      const previousView = pageViews.current[deleted.page.id];
      if (previousView) {
        c.setViewportTransform(previousView);
        syncView();
      } else arrive();
      configure();
      restoring.current = false;
      commit(!histories.current[deleted.page.id]);
      persist();
      restoredDeletion.current = { sheetId: deleted.page.id, replacement };
      syncHistory();
      notify(t("Sheet restored."));
    } catch {
      notify(t("Could not restore the sheet."));
    } finally {
      restoring.current = false;
      busy.current = false;
      configure();
    }
  }, [
    canvas,
    deletedRef,
    busy,
    commit,
    restoring,
    configure,
    pagesRef,
    setPages,
    setDeletedPages,
    activeRef,
    setActivePage,
    recentDeletion,
    pageViews,
    arrive,
    histories,
    restoredDeletion,
    persist,
    syncHistory,
    notify,
    syncView,
  ]);
  const undo = useCallback(() => {
    if (recentDeletion.current) void restoreDeletedPage();
    else void restore(-1);
  }, [recentDeletion, restoreDeletedPage, restore]);
  const redo = useCallback(() => {
    const deletion = restoredDeletion.current;
    if (deletion?.sheetId === activeRef.current) void deletePage(deletion);
    else void restore(1);
  }, [activeRef, deletePage, restore, restoredDeletion]);
  return {
    renamePage,
    setPaper,
    duplicatePage,
    reorderPage,
    movePageBy,
    addPage,
    addTemplate,
    adjacentPage,
    switchPage,
    deletePage,
    restoreDeletedPage,
    undo,
    redo,
  };
}
