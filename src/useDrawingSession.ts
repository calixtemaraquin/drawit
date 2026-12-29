import { useCallback, useEffect, useRef, useState } from "react";
import { useMobileLayout } from "./mobileLayout";
import type { Canvas } from "fabric";
import type { ObjectHistory } from "./history";
import type { SerializedObject } from "./canvasHistory";
import type {
  BookVersion,
  FolderEntry,
  LibraryEntry,
  TrashedBook,
} from "./storage";
import { readProject, type DrawingPage, type SheetSize } from "./project";

export type SheetDeletion = { sheetId: string; replacement?: DrawingPage };
type Toast = {
  message: string;
  deletedSheetId?: string;
  returnSheetId?: string;
  deletedBookId?: string;
  share?: () => void;
  // The PDF just imported had no exercise: offers to select one by hand.
  selectExercise?: boolean;
};
export type Commit = (addHistory?: boolean, replay?: -1 | 1) => void;
export type DrawingSession = ReturnType<typeof useDrawingSession>;

export function useDrawingSession() {
  const defaultSize = useMobileLayout() ? "portrait" : "landscape";
  const [selectedSize, setSheetSize] = useState<SheetSize>();
  const sheetSize = selectedSize ?? defaultSize;
  const [initial] = useState(() => readProject(defaultSize));
  const canvasEl = useRef<HTMLCanvasElement>(null);
  const stageEl = useRef<HTMLDivElement>(null);
  const canvas = useRef<Canvas | null>(null);
  const [name, setName] = useState(initial.name);
  const nameRef = useRef(name);
  const [projectId, setProjectId] = useState<string>(() => crypto.randomUUID());
  const bookVersionRef = useRef<BookVersion | null>(null);
  const projectIdRef = useRef(projectId);
  const [library, setLibrary] = useState<LibraryEntry[]>([]);
  const [folders, setFolders] = useState<FolderEntry[]>([]);
  const [trash, setTrash] = useState<TrashedBook[]>([]);
  const [pages, setPages] = useState(initial.pages);
  const pagesRef = useRef(pages);
  const [activePage, setActivePage] = useState(initial.activePage);
  const activeRef = useRef(activePage);
  const [deletedPages, setDeletedPages] = useState(initial.deletedPages);
  const deletedRef = useRef(deletedPages);
  const nextPageNumber = useRef(initial.nextPageNumber);
  const recentDeletion = useRef(false);
  const restoredDeletion = useRef<SheetDeletion | null>(null);
  const pageViews = useRef<
    Record<string, [number, number, number, number, number, number]>
  >({});
  const [pageMotion, setPageMotion] = useState<"deleting" | "arriving" | null>(
    null,
  );
  const [operation, setOperation] = useState("");
  const [toast, setToast] = useState<Toast | null>(null);
  const [libraryReadFailed, setLibraryReadFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const histories = useRef<Record<string, ObjectHistory<SerializedObject>>>({});
  const restoring = useRef(false);
  const busy = useRef(true);
  const gestureActive = useRef<() => boolean>(() => false);
  const notify = useCallback(
    (
      message: string,
      deletedSheetId?: string,
      returnSheetId?: string,
      deletedBookId?: string,
      share?: () => void,
      selectExercise?: boolean,
    ) =>
      setToast({
        message,
        deletedSheetId,
        returnSheetId,
        deletedBookId,
        share,
        selectExercise,
      }),
    [],
  );
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(
      () => setToast(null),
      // The file is lost with the notice: leave time to come back to it.
      toast.share
        ? 30_000
        : toast.selectExercise
          ? 12_000
          : toast.returnSheetId || toast.deletedBookId
            ? 6000
            : 3500,
    );
    return () => clearTimeout(timer);
  }, [toast]);

  return {
    initial,
    canvasEl,
    stageEl,
    canvas,
    name,
    setName,
    nameRef,
    projectId,
    setProjectId,
    projectIdRef,
    bookVersionRef,
    library,
    setLibrary,
    folders,
    setFolders,
    trash,
    setTrash,
    pages,
    setPages,
    pagesRef,
    activePage,
    setActivePage,
    activeRef,
    deletedPages,
    setDeletedPages,
    deletedRef,
    nextPageNumber,
    sheetSize,
    setSheetSize,
    recentDeletion,
    restoredDeletion,
    pageViews,
    pageMotion,
    setPageMotion,
    operation,
    setOperation,
    toast,
    loading,
    setLoading,
    libraryReadFailed,
    setLibraryReadFailed,
    histories,
    restoring,
    busy,
    gestureActive,
    notify,
  };
}
