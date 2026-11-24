import { normalizeProject, type Project } from "./project";

export type LibraryEntry = {
  id: string;
  folderId: string;
  name: string;
  pageCount: number;
  updatedAt: number;
};
export type FolderEntry = { id: string; name: string; updatedAt: number };
export type LibraryIndex = {
  activeId: string;
  entries: LibraryEntry[];
  folders: FolderEntry[];
};
export type LibrarySnapshot = LibraryIndex & { project: Project };

const LIBRARY_KEY = "library";
const projectKey = (id: string) => `project:${id}`;
let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("drawit", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("projects");
    request.onsuccess = () => resolve(request.result);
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
  // Existing local carnets become one-book projects without changing their data.
  const folders = index.entries.map((entry) => ({
    id: crypto.randomUUID(),
    name: entry.name || "Projet sans titre",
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
    name: project.name || "Sans titre",
    pageCount: project.pages.length,
    updatedAt: Date.now(),
  };
}

async function getValue(key: string): Promise<unknown> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("projects").objectStore("projects").get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function writeIndex(
  mutate: (index: LibraryIndex, store: IDBObjectStore) => LibraryIndex,
): Promise<LibraryIndex> {
  return openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction("projects", "readwrite");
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
          reject(transaction.error || new Error("Carnet introuvable"));
      }),
  );
}

export async function loadStoredLibrary(
  fallback: Project,
): Promise<LibrarySnapshot> {
  const indexValue = await getValue(LIBRARY_KEY);
  const normalized = normalizeIndex(indexValue);
  if (normalized) {
    if (!Array.isArray((indexValue as LibraryIndex).folders)) {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction("projects", "readwrite");
        transaction.objectStore("projects").put(normalized, LIBRARY_KEY);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      });
    }
    const ordered = [
      normalized.activeId,
      ...normalized.entries
        .map((entry) => entry.id)
        .filter((id) => id !== normalized.activeId),
    ];
    for (const id of ordered) {
      try {
        const value = await getValue(projectKey(id));
        if (!value) continue;
        const project = normalizeProject(value);
        const index =
          id === normalized.activeId
            ? normalized
            : await writeIndex((current, store) => {
                store.put(project, "current");
                return { ...current, activeId: id };
              });
        return { ...index, project };
      } catch {
        // Try another saved carnet before falling back to the legacy copy.
      }
    }
  }
  const old = await getValue("current");
  let project = fallback;
  if (old) {
    try {
      project = normalizeProject(old);
    } catch {
      // Keep a usable blank carnet if the legacy copy is damaged.
    }
  }
  const id = crypto.randomUUID();
  const folder: FolderEntry = {
    id: crypto.randomUUID(),
    name: project.name || "Mon projet",
    updatedAt: Date.now(),
  };
  const entry = entryFor(id, folder.id, project);
  const index: LibraryIndex = {
    activeId: id,
    entries: [entry],
    folders: [folder],
  };
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("projects", "readwrite");
    const store = transaction.objectStore("projects");
    store.put(project, projectKey(id));
    store.put(index, LIBRARY_KEY);
    store.put(project, "current");
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  return { ...index, project };
}

export async function storeProject(
  project: Project,
  id: string,
): Promise<LibraryIndex> {
  const index = await writeIndex((current, store) => {
    if (!current.entries.some((entry) => entry.id === id))
      throw new Error("Carnet introuvable");
    const book = current.entries.find((entry) => entry.id === id)!;
    store.put(project, projectKey(id));
    if (current.activeId === id) store.put(project, "current");
    return {
      activeId: current.activeId,
      entries: current.entries.map((entry) =>
        entry.id === id ? entryFor(id, entry.folderId, project) : entry,
      ),
      folders: current.folders.map((folder) =>
        folder.id === book.folderId
          ? { ...folder, updatedAt: Date.now() }
          : folder,
      ),
    };
  });
  return index;
}

export async function createStoredProject(
  project: Project,
  folderId: string,
): Promise<LibrarySnapshot> {
  const id = crypto.randomUUID();
  const index = await writeIndex((current, store) => {
    if (!current.folders.some((folder) => folder.id === folderId))
      throw new Error("Projet introuvable");
    store.put(project, projectKey(id));
    store.put(project, "current");
    return {
      activeId: id,
      entries: [entryFor(id, folderId, project), ...current.entries],
      folders: current.folders.map((folder) =>
        folder.id === folderId ? { ...folder, updatedAt: Date.now() } : folder,
      ),
    };
  });
  return { ...index, project };
}

export async function selectStoredProject(
  id: string,
): Promise<LibrarySnapshot> {
  const value = await getValue(projectKey(id));
  if (!value) throw new Error("Carnet introuvable");
  const project = normalizeProject(value);
  const index = await writeIndex((current, store) => {
    if (!current.entries.some((entry) => entry.id === id))
      throw new Error("Carnet introuvable");
    store.put(project, "current");
    return { ...current, activeId: id };
  });
  return { ...index, project };
}

export async function deleteStoredProject(id: string): Promise<LibraryIndex> {
  const index = await writeIndex((current, store) => {
    if (current.activeId === id || current.entries.length < 2)
      throw new Error("Ouvrez un autre carnet avant de supprimer celui-ci");
    store.delete(projectKey(id));
    return {
      ...current,
      entries: current.entries.filter((entry) => entry.id !== id),
    };
  });
  return index;
}

export async function createStoredFolder(name: string): Promise<LibraryIndex> {
  return writeIndex((current) => ({
    ...current,
    folders: [
      {
        id: crypto.randomUUID(),
        name: name.trim().slice(0, 60) || "Nouveau projet",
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
      throw new Error("Projet introuvable");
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

export async function deleteEmptyStoredFolder(
  id: string,
): Promise<LibraryIndex> {
  return writeIndex((current) => {
    if (current.entries.some((entry) => entry.folderId === id))
      throw new Error("Supprimez les livres du projet d’abord");
    return {
      ...current,
      folders: current.folders.filter((folder) => folder.id !== id),
    };
  });
}

export async function renameStoredBook(
  id: string,
  name: string,
): Promise<LibraryIndex> {
  return writeIndex((current, store) => {
    const book = current.entries.find((entry) => entry.id === id);
    if (!book) throw new Error("Livre introuvable");
    const nextName = name.trim().slice(0, 60) || book.name;
    const request = store.get(projectKey(id));
    request.onsuccess = () => {
      try {
        const project = normalizeProject(request.result);
        project.name = nextName;
        store.put(project, projectKey(id));
        if (current.activeId === id) store.put(project, "current");
      } catch {
        store.transaction.abort();
      }
    };
    return {
      ...current,
      entries: current.entries.map((entry) =>
        entry.id === id
          ? { ...entry, name: nextName, updatedAt: Date.now() }
          : entry,
      ),
    };
  });
}
