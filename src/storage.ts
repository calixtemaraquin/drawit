import {
  latestEditedSheet,
  normalizeProject,
  portableProject,
  UNTITLED_BOOK,
  type DrawingPage,
  type Project,
} from "./project";
import type { Backup } from "./backup";
import type { ToolPreferences } from "./toolPreferences";
import {
  assetBytes,
  assetReferences,
  embeddedPieces,
  embedImages,
  externalizeImages,
  referenceKnownImages,
  writeImages,
  type StoredAsset,
} from "./storageAssets";
import { t } from "./i18n";

export type LibraryEntry = {
  id: string;
  folderId: string;
  name: string;
  pageCount: number;
  revision?: number;
  recovered?: boolean;
  favorite?: boolean;
  updatedAt: number;
};
export type FolderEntry = { id: string; name: string; updatedAt: number };
export type LibraryIndex = {
  activeId: string;
  entries: LibraryEntry[];
  folders: FolderEntry[];
};
// A deleted book, and the project to bring back with it.
export type TrashedBook = {
  entry: LibraryEntry;
  folder: FolderEntry;
  deletedAt: number;
};
export type BookVersion = { id: string; revision: number; folderId: string };
export type LibrarySnapshot = LibraryIndex & {
  project: Project;
  version: BookVersion;
};

function bookVersion(index: LibraryIndex, value: unknown): BookVersion {
  const entry = index.entries.find((item) => item.id === index.activeId)!;
  const revision = (value as { storageRevision?: number }).storageRevision ?? 0;
  return { id: entry.id, revision, folderId: entry.folderId };
}

const TOOL_PREFERENCES_KEY = "tool-preferences";
const SIGNATURE_KEY = "signature";
const LIBRARY_KEY = "library";
const BACKUP_KEY = "backup";
const projectKey = (id: string) => `project:${id}`;
const TRASH_KEY = "trash";
const TRASH_DAYS = 30;
const DAY = 86_400_000;
const trashKey = (id: string) => `trash:${id}`;
let database: Promise<IDBDatabase> | undefined;
let saving = Promise.resolve();

function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("drawit", 2);
    request.onupgradeneeded = (event) => {
      if (!event.oldVersion) request.result.createObjectStore("projects");
      request.result.createObjectStore("images");
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        database = undefined;
      };
      resolve(db);
    };
    request.onerror = () => {
      database = undefined;
      reject(request.error);
    };
  });
  return database;
}

function normalizeIndex(value: unknown): LibraryIndex | null {
  if (!value || typeof value !== "object") return null;
  const index = value as LibraryIndex;
  if (
    typeof index.activeId !== "string" ||
    !Array.isArray(index.entries) ||
    !index.entries.length ||
    !index.entries.every(
      (entry) =>
        entry &&
        typeof entry.id === "string" &&
        typeof entry.name === "string" &&
        Number.isInteger(entry.pageCount) &&
        Number.isFinite(entry.updatedAt),
    ) ||
    !index.entries.some((entry) => entry.id === index.activeId)
  )
    return null;
  if (
    Array.isArray(index.folders) &&
    index.folders.every(
      (folder) =>
        folder &&
        typeof folder.id === "string" &&
        typeof folder.name === "string" &&
        Number.isFinite(folder.updatedAt),
    ) &&
    index.entries.every((entry) =>
      index.folders.some((folder) => folder.id === entry.folderId),
    )
  )
    return index;
  const folders = index.entries.map((entry) => ({
    id: crypto.randomUUID(),
    name: entry.name || t("Untitled project"),
    updatedAt: entry.updatedAt,
  }));
  return {
    activeId: index.activeId,
    entries: index.entries.map((entry, i) => ({
      ...entry,
      folderId: folders[i].id,
    })),
    folders,
  };
}

function entryFor(
  id: string,
  folderId: string,
  project: Project,
): LibraryEntry {
  return {
    id,
    folderId,
    name: project.name || UNTITLED_BOOK,
    pageCount: project.pages.length,
    updatedAt: Date.now(),
  };
}

async function getValue<T = unknown>(
  key: string,
  store = "projects",
): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function loadSignature() {
  return getValue<string[] | undefined>(SIGNATURE_KEY);
}

export function writeSignature(paths: string[]) {
  return putLocalValue(SIGNATURE_KEY, paths);
}

export function loadToolPreferences() {
  return getValue(TOOL_PREFERENCES_KEY);
}

export function writeToolPreferences(preferences: ToolPreferences) {
  return putLocalValue(TOOL_PREFERENCES_KEY, preferences);
}

export const loadBackup = () => getValue<Backup | undefined>(BACKUP_KEY);

export const writeBackup = (backup: Backup | undefined) =>
  putLocalValue(BACKUP_KEY, backup);

async function putLocalValue(key: string, value: unknown, store = "projects") {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(store, "readwrite");
    transaction.objectStore(store).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

// The book as it was saved, its images and PDFs left as references.
export const readSavedBook = (id: string) =>
  getValue<Project | undefined>(projectKey(id));

export async function readAsset(id: string) {
  const asset = await getValue<StoredAsset | undefined>(id, "images");
  return asset && assetBytes(asset);
}

// The text lines of a PDF, by page. They leave with their file.
type PdfTexts = Record<number, string[]>;
const pdfTextsKey = (file: string) => `${file}#text`;

export const readPdfTexts = (file: string) =>
  getValue<PdfTexts | undefined>(pdfTextsKey(file), "images");

export const writePdfTexts = (file: string, texts: PdfTexts) =>
  putLocalValue(pdfTextsKey(file), texts, "images");

export async function readCoverSheet(id: string) {
  const book = await getValue<Project | undefined>(projectKey(id));
  if (!book?.pages) return;
  const page = latestEditedSheet(book);
  if (!page) return;
  const preview = {
    ...page,
    document: page.document && { ...page.document, original: undefined },
  };
  const single = await readBook({
    ...book,
    pages: [preview],
    activePage: page.id,
    deletedPages: [],
  });
  return single.pages[0];
}

async function readBook(value: unknown) {
  return normalizeProject(
    await embedImages(value, (id) =>
      getValue<StoredAsset | undefined>(id, "images"),
    ),
  );
}

export async function readLibraryEntries() {
  return normalizeIndex(await getValue(LIBRARY_KEY))?.entries ?? [];
}

// The file of a saved book, the one an export makes, in pieces.
export async function* readBookFile(id: string) {
  const book = await readSavedBook(id);
  if (!book) throw new Error(t("Book not found"));
  yield* embeddedPieces(
    portableProject({ ...book, deletedPages: book.deletedPages ?? [] }),
    assetReferences(book),
    (asset) => getValue<StoredAsset | undefined>(asset, "images"),
  );
}

// A closing page dies before IndexedDB can save, but localStorage writes at
// once: the open sheet waits there until its book is read again.
// shortcut: localStorage holds about 5 MB, a larger sheet keeps its last save.
const unsavedKey = (id: string) => `drawit.unsaved.${id}`;

export function setSheetAside(
  { id, revision }: BookVersion,
  sheet: DrawingPage,
) {
  try {
    const light = referenceKnownImages({ ...sheet, document: undefined });
    localStorage.setItem(
      unsavedKey(id),
      JSON.stringify({ revision, sheet: light }),
    );
  } catch {}
}

export function forgetSheetAside(id: string) {
  try {
    localStorage.removeItem(unsavedKey(id));
  } catch {}
}

async function readLatestBook(
  id: string,
  book: Project & { storageRevision?: number },
) {
  try {
    const { revision, sheet } = JSON.parse(
      localStorage.getItem(unsavedKey(id)) ?? "{}",
    );
    // Another revision means a newer save already replaced this sheet.
    if (sheet && revision === (book.storageRevision ?? 0))
      return await readBook({
        ...book,
        activePage: sheet.id,
        pages: book.pages.some((page) => page.id === sheet.id)
          ? book.pages.map((page) =>
              page.id === sheet.id ? { ...page, ...sheet } : page,
            )
          : [...book.pages, sheet],
      });
  } catch {}
  return readBook(book);
}

function putBook(
  store: IDBObjectStore,
  book: Awaited<ReturnType<typeof externalizeImages<Project>>>,
  id: string,
  revision = 0,
) {
  if (book.assets.size)
    writeImages(store.transaction.objectStore("images"), book.assets);
  store.put({ ...book.value, storageRevision: revision }, projectKey(id));
}

function writeIndex(
  mutate: (index: LibraryIndex, store: IDBObjectStore) => LibraryIndex,
): Promise<LibraryIndex> {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(["projects", "images"], "readwrite");
        const store = transaction.objectStore("projects");
        let result: LibraryIndex;
        const request = store.get(LIBRARY_KEY);
        request.onsuccess = () => {
          const current = normalizeIndex(request.result);
          if (!current) {
            transaction.abort();
            return;
          }
          try {
            result = mutate(current, store);
            store.put(result, LIBRARY_KEY);
          } catch {
            transaction.abort();
          }
        };
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () =>
          reject(transaction.error || new Error(t("Book not found")));
      }),
  );
}

// Inspect and repair the catalogue atomically. The individual book records and
// their shared images stay intact, including books that cannot be decoded.
async function loadIndex() {
  const db = await openDatabase();
  return new Promise<{ index: LibraryIndex | null; repaired: boolean }>(
    (resolve, reject) => {
      const tx = db.transaction("projects", "readwrite");
      const store = tx.objectStore("projects");
      let index: LibraryIndex | null = null;
      let repaired = false;
      const request = store.get(LIBRARY_KEY);
      request.onsuccess = () => {
        const original = request.result;
        index = normalizeIndex(original);
        if (index) {
          if (index !== original) {
            if (original.folders) store.put(original, "library-before-repair");
            store.put(index, LIBRARY_KEY);
          }
          return;
        }
        const folder = {
          id: crypto.randomUUID(),
          name: t("Recovered books"),
          updatedAt: Date.now(),
        };
        const entries: LibraryEntry[] = [];
        const scan = store.openCursor(
          IDBKeyRange.bound("project:", "project;"),
        );
        let foundRecords = false;
        scan.onsuccess = () => {
          const cursor = scan.result;
          if (cursor) {
            foundRecords = true;
            // Stored pages may reference external images. Fully validate each book
            // after hydrating those assets in readBook, outside this transaction.
            const project = cursor.value;
            if (
              project?.version === 1 &&
              typeof project.name === "string" &&
              Array.isArray(project.pages) &&
              project.pages.length
            ) {
              entries.push({
                ...entryFor(
                  String(cursor.key).slice("project:".length),
                  folder.id,
                  project,
                ),
                revision: project.storageRevision ?? 0,
              });
            }
            cursor.continue();
          } else if (entries.length) {
            index = { activeId: entries[0].id, entries, folders: [folder] };
            if (original !== undefined)
              store.put(original, "library-before-repair");
            store.put(index, LIBRARY_KEY);
            repaired = true;
          } else if (original !== undefined || foundRecords) tx.abort();
        };
      };
      tx.oncomplete = () => resolve({ index, repaired });
      tx.onabort = () =>
        reject(tx.error ?? new Error(t("No readable book in the library")));
    },
  );
}

export async function loadStoredLibrary(
  fallback: Project,
): Promise<LibrarySnapshot & { repaired?: boolean }> {
  const { index: normalized, repaired } = await loadIndex();
  if (normalized) {
    const ordered = [
      normalized.activeId,
      ...normalized.entries
        .map((entry) => entry.id)
        .filter((id) => id !== normalized.activeId),
    ];
    for (const id of ordered) {
      try {
        const value = await getValue<Project | undefined>(projectKey(id));
        if (!value) continue;
        const project = await readLatestBook(id, value);
        const index =
          id === normalized.activeId
            ? normalized
            : await writeIndex((current) => ({ ...current, activeId: id }));
        return {
          ...index,
          repaired,
          project,
          version: bookVersion(index, value),
        };
      } catch {}
    }
    throw new Error(t("No readable book in the library"));
  }
  const old = await getValue("current");
  const project = old ? await readBook(old) : fallback;
  const id = crypto.randomUUID();
  const folder: FolderEntry = {
    id: crypto.randomUUID(),
    // The first project stays out of sight until there is a second one.
    name: t("My books"),
    updatedAt: Date.now(),
  };
  const entry = entryFor(id, folder.id, project);
  const index: LibraryIndex = {
    activeId: id,
    entries: [entry],
    folders: [folder],
  };
  try {
    const book = await externalizeImages(project);
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(["projects", "images"], "readwrite");
      const store = transaction.objectStore("projects");
      putBook(store, book, id);
      store.add(index, LIBRARY_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "ConstraintError")
      return loadStoredLibrary(fallback);
    throw error;
  }
  return { ...index, project, version: bookVersion(index, project) };
}

export async function storeProject(
  project: Project,
  version: BookVersion,
  updatedAt?: number,
) {
  const result = saving.then(async () => {
    const book = await externalizeImages(project);
    let written: BookVersion | undefined;
    let forked = false;
    const index = await writeIndex((current, store) => {
      const entry = current.entries.find((item) => item.id === version.id);
      const stale = !entry || (entry.revision ?? 0) !== version.revision;
      // Navigating or hiding an idle stale tab must not replace a newer edit.
      if (stale && updatedAt === undefined) return current;
      forked = stale;
      const id = stale ? crypto.randomUUID() : version.id;
      const folderId =
        entry?.folderId ??
        current.folders.find((item) => item.id === version.folderId)?.id ??
        current.folders[0].id;
      const revision =
        (stale ? 0 : version.revision) + (updatedAt !== undefined ? 1 : 0);
      const next = {
        ...entryFor(id, folderId, project),
        revision,
        ...(forked || entry?.recovered ? { recovered: true } : {}),
        ...(!forked && entry?.favorite ? { favorite: true } : {}),
        updatedAt: updatedAt ?? entry!.updatedAt,
      };
      putBook(store, book, id, revision);
      written = { id, revision, folderId };
      return {
        activeId: stale ? id : current.activeId,
        entries: stale
          ? [next, ...current.entries]
          : current.entries.map((item) => (item.id === id ? next : item)),
        folders: current.folders.map((folder) =>
          folder.id === folderId && updatedAt !== undefined
            ? { ...folder, updatedAt }
            : folder,
        ),
      };
    });
    // Queued saves from this editor share a cursor only after the transaction commits.
    if (written) Object.assign(version, written);
    return { index, forked };
  });
  saving = result.then(
    () => {},
    () => {},
  );
  return result;
}

export async function createStoredProject(
  project: Project,
  folderId: string,
  nameUntitled = false,
): Promise<LibrarySnapshot> {
  let namedProject = project;
  const id = crypto.randomUUID();
  const book = await externalizeImages(project);
  const index = await writeIndex((current, store) => {
    if (!current.folders.some((folder) => folder.id === folderId))
      throw new Error(t("Project not found"));
    if (nameUntitled && !project.name) {
      const names = new Set(
        current.entries.map((entry) => entry.name.toLowerCase()),
      );
      let name = UNTITLED_BOOK;
      for (let number = 2; names.has(name.toLowerCase()); number++) {
        name = `${UNTITLED_BOOK} ${number}`;
      }
      namedProject = { ...project, name };
      book.value.name = name;
    }
    putBook(store, book, id);
    return {
      activeId: id,
      entries: [entryFor(id, folderId, namedProject), ...current.entries],
      folders: current.folders.map((folder) =>
        folder.id === folderId ? { ...folder, updatedAt: Date.now() } : folder,
      ),
    };
  });
  return {
    ...index,
    project: namedProject,
    version: bookVersion(index, namedProject),
  };
}

export async function selectStoredProject(
  id: string,
): Promise<LibrarySnapshot> {
  const value = await getValue<Project | undefined>(projectKey(id));
  if (!value) throw new Error(t("Book not found"));
  const project = await readLatestBook(id, value);
  const index = await writeIndex((current) => {
    if (!current.entries.some((entry) => entry.id === id))
      throw new Error(t("Book not found"));
    return { ...current, activeId: id };
  });
  return { ...index, project, version: bookVersion(index, value) };
}

export async function deleteStoredProject(id: string): Promise<LibraryIndex> {
  const index = await writeIndex((current, store) => {
    if (current.activeId === id || current.entries.length < 2)
      throw new Error(t("Open another book before deleting this one"));
    moveToTrash(store, current, [id]);
    return {
      ...current,
      entries: current.entries.filter((entry) => entry.id !== id),
    };
  });
  return index;
}

const trashList = (value: unknown) => (value ?? []) as TrashedBook[];

export const daysLeft = ({ deletedAt }: TrashedBook) =>
  Math.ceil((deletedAt - Date.now()) / DAY) + TRASH_DAYS;

// The record changes key and the list stays out of the library index: a Drawit
// too old to know the trash neither lists these books nor loses them.
function moveToTrash(
  store: IDBObjectStore,
  { entries, folders }: LibraryIndex,
  ids: string[],
) {
  const books = entries
    .filter((entry) => ids.includes(entry.id))
    .map((entry) => ({
      entry,
      folder: folders.find((folder) => folder.id === entry.folderId)!,
      deletedAt: Date.now(),
    }));
  const list = store.get(TRASH_KEY);
  list.onsuccess = () =>
    store.put([...books, ...trashList(list.result)], TRASH_KEY);
  for (const id of ids) {
    const book = store.get(projectKey(id));
    book.onsuccess = () => {
      store.put(book.result, trashKey(id));
      store.delete(projectKey(id));
    };
  }
}

export function restoreStoredBook({ entry, folder }: TrashedBook) {
  const { id } = entry;
  return writeIndex((current, store) => {
    const book = store.get(trashKey(id));
    book.onsuccess = () => {
      if (!book.result) return store.transaction.abort();
      store.put(book.result, projectKey(id));
      store.delete(trashKey(id));
    };
    const list = store.get(TRASH_KEY);
    list.onsuccess = () =>
      store.put(
        trashList(list.result).filter((item) => item.entry.id !== id),
        TRASH_KEY,
      );
    return {
      ...current,
      entries: [entry, ...current.entries],
      folders: current.folders.some((item) => item.id === folder.id)
        ? current.folders
        : [folder, ...current.folders],
    };
  });
}

// Deletes for good the books it does not keep.
async function keepInTrash(keep: (book: TrashedBook) => boolean) {
  const db = await openDatabase();
  return new Promise<TrashedBook[]>((resolve, reject) => {
    const transaction = db.transaction("projects", "readwrite");
    const store = transaction.objectStore("projects");
    let kept: TrashedBook[] = [];
    const list = store.get(TRASH_KEY);
    list.onsuccess = () => {
      const all = trashList(list.result);
      kept = all.filter(keep);
      if (kept.length === all.length) return;
      for (const book of all)
        if (!keep(book)) store.delete(trashKey(book.entry.id));
      store.put(kept, TRASH_KEY);
      scheduleAssetCleanup();
    };
    transaction.oncomplete = () => resolve(kept);
    transaction.onabort = () => reject(transaction.error);
  });
}

export const loadTrash = () => keepInTrash((book) => daysLeft(book) > 0);

export const deleteTrashedBooks = (ids: string[]) =>
  keepInTrash((book) => !ids.includes(book.entry.id));

// Books share content-addressed assets, so a PDF or image can only be removed
// once no stored value references it. One readwrite transaction over both
// stores keeps a concurrent save from adding a reference mid-scan. Open books
// keep their files as data URLs in memory and write them back if needed.
export async function collectUnusedAssets(): Promise<number> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(["projects", "images"], "readwrite");
    const images = transaction.objectStore("images");
    const used = new Set<string>();
    let removed = 0;
    const values = transaction.objectStore("projects").openCursor();
    values.onsuccess = () => {
      const cursor = values.result;
      if (cursor) {
        assetReferences(cursor.value, used);
        cursor.continue();
        return;
      }
      const keys = images.openKeyCursor();
      keys.onsuccess = () => {
        const key = keys.result;
        if (!key) return;
        if (!used.has(String(key.primaryKey).split("#")[0])) {
          images.delete(key.primaryKey);
          removed++;
        }
        key.continue();
      };
    };
    transaction.oncomplete = () => resolve(removed);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

let cleanupTimer: ReturnType<typeof setTimeout> | undefined;

export function scheduleAssetCleanup(delay = 5000) {
  clearTimeout(cleanupTimer);
  cleanupTimer = setTimeout(() => {
    cleanupTimer = undefined;
    void collectUnusedAssets().catch(() => {});
  }, delay);
}

export async function createStoredFolder(name: string): Promise<LibraryIndex> {
  return writeIndex((current) => ({
    ...current,
    folders: [
      {
        id: crypto.randomUUID(),
        name: name.trim().slice(0, 60) || t("New project"),
        updatedAt: Date.now(),
      },
      ...current.folders,
    ],
  }));
}

export async function renameStoredFolder(
  id: string,
  name: string,
): Promise<LibraryIndex> {
  return writeIndex((current) => {
    if (!current.folders.some((folder) => folder.id === id))
      throw new Error(t("Project not found"));
    return {
      ...current,
      folders: current.folders.map((folder) =>
        folder.id === id
          ? { ...folder, name: name.trim().slice(0, 60) || folder.name }
          : folder,
      ),
    };
  });
}

// A project and all its books go to the trash in one transaction: all or nothing.
export async function deleteStoredFolder(id: string): Promise<LibraryIndex> {
  const index = await writeIndex((current, store) => {
    const books = current.entries.filter((entry) => entry.folderId === id);
    if (
      current.folders.length < 2 ||
      books.some((entry) => entry.id === current.activeId)
    )
      throw new Error(t("Open a book in another project first"));
    moveToTrash(
      store,
      current,
      books.map((book) => book.id),
    );
    return {
      ...current,
      entries: current.entries.filter((entry) => entry.folderId !== id),
      folders: current.folders.filter((folder) => folder.id !== id),
    };
  });
  return index;
}

export async function markStoredFavorite(
  id: string,
  favorite: boolean,
): Promise<LibraryIndex> {
  return writeIndex((current) => ({
    ...current,
    entries: current.entries.map((entry) =>
      entry.id === id ? { ...entry, favorite } : entry,
    ),
  }));
}

export async function renameStoredBook(
  id: string,
  name: string,
): Promise<LibraryIndex> {
  return writeIndex((current, store) => {
    const book = current.entries.find((entry) => entry.id === id);
    if (!book) throw new Error(t("Book not found"));
    const nextName = name.trim().slice(0, 60) || book.name;
    const request = store.get(projectKey(id));
    request.onsuccess = () => {
      try {
        if (!request.result) throw new Error(t("Book not found"));
        const project = {
          ...request.result,
          name: nextName,
          storageRevision: (book.revision ?? 0) + 1,
        };
        store.put(project, projectKey(id));
      } catch {
        store.transaction.abort();
      }
    };
    return {
      ...current,
      entries: current.entries.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              name: nextName,
              revision: (book.revision ?? 0) + 1,
              updatedAt: Date.now(),
            }
          : entry,
      ),
    };
  });
}
