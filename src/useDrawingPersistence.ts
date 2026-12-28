import { useCallback, useEffect, useRef, useState } from "react";
import { UNTITLED_BOOK, type Project } from "./project";
import { forgetSheetAside, setSheetAside, storeProject } from "./storage";
import { requestStoragePersistence } from "./storageStatus";
import type { Commit, DrawingSession } from "./useDrawingSession";
import { t } from "./i18n";

export type DrawingPersistence = ReturnType<typeof useDrawingPersistence>;

export function useDrawingPersistence({
  nameRef,
  activeRef,
  pagesRef,
  deletedRef,
  nextPageNumber,
  projectIdRef,
  bookVersionRef,
  setProjectId,
  setLibrary,
  setFolders,
  busy,
  setName,
  notify,
  commit,
}: DrawingSession & { commit: Commit }) {
  const [saveState, setSaveState] = useState(() => t("Opening book…"));
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const saveRevision = useRef(0);
  const modifiedAt = useRef<number>(undefined);

  const projectData = useCallback(
    (): Project => ({
      version: 1,
      mode: "paper",
      name: nameRef.current,
      activePage: activeRef.current,
      pages: pagesRef.current,
      deletedPages: deletedRef.current,
      nextPageNumber: nextPageNumber.current,
    }),
    [activeRef, deletedRef, nameRef, nextPageNumber, pagesRef],
  );
  const saveNow = useCallback(async () => {
    const revision = saveRevision.current;
    try {
      const cursor = bookVersionRef.current;
      if (!cursor) throw new Error(t("Book not found"));
      const { id } = cursor;
      const { index, forked } = await storeProject(
        projectData(),
        cursor,
        modifiedAt.current,
      );
      if (cursor !== bookVersionRef.current) return true;
      if (forked) {
        projectIdRef.current = cursor.id;
        setProjectId(cursor.id);
        setLibrary(index.entries);
        notify(t("Concurrent changes saved in a recovered copy."));
      }
      requestStoragePersistence();
      if (revision === saveRevision.current) {
        modifiedAt.current = undefined;
        forgetSheetAside(id);
        setLibrary(index.entries);
        setFolders(index.folders);
        setSaveState(t("Saved on this device"));
      }
      return true;
    } catch {
      if (revision === saveRevision.current)
        setSaveState(t("Storage unavailable. Download a copy."));
      return false;
    }
  }, [
    projectData,
    projectIdRef,
    bookVersionRef,
    setProjectId,
    notify,
    setFolders,
    setLibrary,
  ]);
  const persist = useCallback(
    (modified = true) => {
      clearTimeout(saveTimer.current);
      saveRevision.current++;
      if (modified) modifiedAt.current = Date.now();
      const updatedAt = modifiedAt.current;
      setSaveState(t("Saving…"));
      setLibrary((entries) =>
        entries.map((entry) =>
          entry.id === projectIdRef.current
            ? {
                ...entry,
                name: nameRef.current || UNTITLED_BOOK,
                pageCount: pagesRef.current.length,
                updatedAt: updatedAt ?? entry.updatedAt,
              }
            : entry,
        ),
      );
      saveTimer.current = setTimeout(() => {
        void saveNow();
      }, 600);
    },
    [nameRef, pagesRef, projectIdRef, saveNow, setLibrary],
  );
  useEffect(() => {
    const flush = () => {
      if (busy.current) return;
      // Includes a text that is still being typed.
      commit(false);
      clearTimeout(saveTimer.current);
      const sheet = pagesRef.current.find(({ id }) => id === activeRef.current);
      if (modifiedAt.current && bookVersionRef.current && sheet)
        setSheetAside(bookVersionRef.current, sheet);
      void saveNow();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(saveTimer.current);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [activeRef, bookVersionRef, busy, commit, pagesRef, saveNow]);
  const rename = useCallback(
    (value: string) => {
      setName(value);
      nameRef.current = value;
      persist();
    },
    [nameRef, persist, setName],
  );
  const flushProject = useCallback(async (): Promise<boolean> => {
    if (busy.current) return false;
    commit(false);
    clearTimeout(saveTimer.current);
    const saved = await saveNow();
    if (!saved) notify(t("Could not save. Export this book to keep a copy."));
    return saved;
  }, [busy, commit, notify, saveNow]);
  return {
    projectData,
    saveNow,
    persist,
    rename,
    flushProject,
    saveState,
    saveTimer,
  };
}
