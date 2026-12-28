import { useCallback } from "react";
import { blankPage, type Project } from "./project";
import { loadPage } from "./documents";
import {
  createStoredFolder,
  createStoredProject,
  deleteStoredFolder,
  deleteStoredProject,
  deleteTrashedBooks,
  loadTrash,
  markStoredFavorite,
  renameStoredBook,
  renameStoredFolder,
  restoreStoredBook,
  selectStoredProject,
  type LibraryIndex,
  type LibrarySnapshot,
} from "./storage";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingView } from "./useDrawingView";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingPersistence } from "./useDrawingPersistence";
import type { DrawingHistory } from "./useDrawingHistory";
import { t } from "./i18n";

export type DrawingBooks = ReturnType<typeof useDrawingBooks>;

export function useDrawingBooks({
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
  nextPageNumber,
  setLoading,
  recentDeletion,
  restoredDeletion,
  pageViews,
  nameRef,
  setName,
  projectIdRef,
  bookVersionRef,
  setProjectId,
  library,
  setLibrary,
  folders,
  setFolders,
  trash,
  setTrash,
  notify,
  sheetSize,
  arrive,
  configure,
  saveTimer,
  saveNow,
  rename,
  commit,
}: DrawingSession &
  DrawingView &
  DrawingTools &
  DrawingPersistence &
  DrawingHistory) {
  const activateProject = useCallback(
    async (stored: LibrarySnapshot) => {
      const c = canvas.current;
      if (!c) throw new Error(t("Canvas unavailable"));
      const project = stored.project;
      const page =
        project.pages.find((item) => item.id === project.activePage) ||
        project.pages[0];
      await loadPage(c, page);
      histories.current = {};
      restoredDeletion.current = null;
      pageViews.current = {};
      recentDeletion.current = false;
      bookVersionRef.current = stored.version;
      projectIdRef.current = stored.activeId;
      setProjectId(stored.activeId);
      setLibrary(stored.entries);
      setFolders(stored.folders);
      nameRef.current = project.name;
      setName(project.name);
      pagesRef.current = project.pages;
      setPages(project.pages);
      deletedRef.current = project.deletedPages;
      setDeletedPages(project.deletedPages);
      nextPageNumber.current = project.nextPageNumber;
      activeRef.current = page.id;
      setActivePage(page.id);
      arrive();
    },
    [
      activeRef,
      canvas,
      deletedRef,
      arrive,
      histories,
      nameRef,
      nextPageNumber,
      pageViews,
      pagesRef,
      projectIdRef,
      bookVersionRef,
      recentDeletion,
      restoredDeletion,
      setActivePage,
      setDeletedPages,
      setFolders,
      setLibrary,
      setName,
      setPages,
      setProjectId,
    ],
  );
  const openProject = useCallback(
    async (id: string): Promise<boolean> => {
      if (busy.current) return false;
      if (id === projectIdRef.current) return true;
      busy.current = true;
      setLoading(true);
      configure();
      commit(false);
      clearTimeout(saveTimer.current);
      try {
        if (!(await saveNow())) throw new Error(t("Could not save"));
        const stored = await selectStoredProject(id);
        restoring.current = true;
        await activateProject(stored);
        restoring.current = false;
        busy.current = false;
        configure();
        commit();
        notify(t("Book opened."));
        return true;
      } catch {
        notify(t("Could not open the book. Check browser storage."));
        return false;
      } finally {
        restoring.current = false;
        busy.current = false;
        setLoading(false);
        configure();
      }
    },
    [
      activateProject,
      busy,
      commit,
      configure,
      notify,
      projectIdRef,

      restoring,
      saveNow,
      saveTimer,
      setLoading,
    ],
  );
  const createProject = useCallback(
    async (requestedName: string, folderId: string): Promise<boolean> => {
      const c = canvas.current;
      if (!c || busy.current) return false;
      busy.current = true;
      setLoading(true);
      configure();
      commit(false);
      clearTimeout(saveTimer.current);
      try {
        if (!(await saveNow())) throw new Error(t("Could not save"));
        const page = blankPage(1, sheetSize);
        const project: Project = {
          version: 1,
          mode: "paper",
          name: requestedName.trim().slice(0, 60),
          activePage: page.id,
          pages: [page],
          deletedPages: [],
          nextPageNumber: 2,
        };
        const stored = await createStoredProject(project, folderId, true);
        restoring.current = true;
        await activateProject(stored);
        restoring.current = false;
        busy.current = false;
        configure();
        commit();
        notify(t("Book created."));
        return true;
      } catch {
        notify(t("Could not create the book. Check browser storage."));
        return false;
      } finally {
        restoring.current = false;
        busy.current = false;
        setLoading(false);
        configure();
      }
    },
    [
      activateProject,
      busy,
      canvas,
      commit,
      configure,
      notify,
      restoring,
      saveNow,
      saveTimer,
      setLoading,
      sheetSize,
    ],
  );
  const removeProject = useCallback(
    async (id: string): Promise<boolean> => {
      if (busy.current) return false;
      if (id === projectIdRef.current) {
        const other = library.find((entry) => entry.id !== id);
        const folderId = library.find((entry) => entry.id === id)?.folderId;
        const moved = other
          ? await openProject(other.id)
          : folderId
            ? await createProject("", folderId)
            : false;
        if (!moved) return false;
      }
      try {
        const index = await deleteStoredProject(id);
        setLibrary(index.entries);
        setFolders(index.folders);
        setTrash(await loadTrash());
        notify(t("Book moved to the trash."), undefined, undefined, id);
        return true;
      } catch {
        notify(t("Could not delete the book."));
        return false;
      }
    },
    [
      busy,
      createProject,
      library,
      notify,
      openProject,
      projectIdRef,
      setFolders,
      setLibrary,
      setTrash,
    ],
  );
  const restoreBook = useCallback(
    async (id: string) => {
      const book = trash.find(({ entry }) => entry.id === id);
      if (!book) return;
      try {
        const index = await restoreStoredBook(book);
        setLibrary(index.entries);
        setFolders(index.folders);
        notify(t("Book restored."));
      } catch {
        notify(t("Could not restore the book."));
      }
      setTrash(await loadTrash());
    },
    [notify, setFolders, setLibrary, setTrash, trash],
  );
  const deleteForGood = useCallback(
    async (ids: string[]) => {
      try {
        setTrash(await deleteTrashedBooks(ids));
      } catch {
        notify(t("Could not delete the book."));
      }
    },
    [notify, setTrash],
  );
  const createFolder = useCallback(
    async (name: string): Promise<string | null> => {
      try {
        const index = await createStoredFolder(name);
        setFolders(index.folders);
        notify(t("Project created."));
        return index.folders[0].id;
      } catch {
        notify(t("Could not create the project."));
        return null;
      }
    },
    [notify, setFolders],
  );
  const renameFolder = useCallback(
    async (id: string, name: string): Promise<boolean> => {
      try {
        const index = await renameStoredFolder(id, name);
        setFolders(index.folders);
        return true;
      } catch {
        notify(t("Could not rename the project."));
        return false;
      }
    },
    [notify, setFolders],
  );
  const deleteFolder = useCallback(
    async (id: string): Promise<boolean> => {
      if (busy.current) return false;
      const books = library.filter((entry) => entry.folderId === id);
      if (books.some((entry) => entry.id === projectIdRef.current)) {
        const other = library.find((entry) => entry.folderId !== id);
        const folder = folders.find((entry) => entry.id !== id);
        const moved = other
          ? await openProject(other.id)
          : folder
            ? await createProject("", folder.id)
            : false;
        if (!moved) return false;
      }
      try {
        const index = await deleteStoredFolder(id);
        setLibrary(index.entries);
        setFolders(index.folders);
        setTrash(await loadTrash());
        notify(
          books.length
            ? t("Project deleted. Its books are in the trash.")
            : t("Empty project deleted."),
        );
        return true;
      } catch {
        notify(t("Could not delete the project."));
        return false;
      }
    },
    [
      busy,
      createProject,
      folders,
      library,
      notify,
      openProject,
      projectIdRef,
      setFolders,
      setLibrary,
      setTrash,
    ],
  );
  const renameBook = useCallback(
    async (id: string, value: string): Promise<boolean> => {
      if (id === projectIdRef.current) {
        const name = value.trim().slice(0, 60);
        if (!name || name === nameRef.current) return true;
        rename(name);
        clearTimeout(saveTimer.current);
        const saved = await saveNow();
        if (!saved) notify(t("Could not save the book name."));
        return saved;
      }
      try {
        const index: LibraryIndex = await renameStoredBook(id, value);
        setLibrary(index.entries);
        return true;
      } catch {
        notify(t("Could not rename the book."));
        return false;
      }
    },
    [nameRef, notify, projectIdRef, rename, saveNow, saveTimer, setLibrary],
  );
  const markFavorite = useCallback(
    async (id: string, favorite: boolean) => {
      try {
        setLibrary((await markStoredFavorite(id, favorite)).entries);
      } catch {
        notify(t("Could not change the favorites."));
      }
    },
    [notify, setLibrary],
  );
  return {
    activateProject,
    openProject,
    createProject,
    removeProject,
    createFolder,
    renameFolder,
    deleteFolder,
    renameBook,
    markFavorite,
    restoreBook,
    deleteForGood,
  };
}
