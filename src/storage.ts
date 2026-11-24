import { normalizeProject, type Project } from "./project";

export type LibraryEntry = {
  id: string;
  name: string;
  pageCount: number;
  updatedAt: number;
};
type LibraryIndex = { activeId: string; entries: LibraryEntry[] };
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

function validIndex(value: unknown): value is LibraryIndex {
  if (!value || typeof value !== "object") return false;
  const index = value as LibraryIndex;
  return (
    typeof index.activeId === "string" &&
    Array.isArray(index.entries) &&
    index.entries.length > 0 &&
    index.entries.every(
      (entry) =>
        entry &&
        typeof entry.id === "string" &&
        typeof entry.name === "string" &&
        Number.isInteger(entry.pageCount) &&
        Number.isFinite(entry.updatedAt),
    ) &&
    index.entries.some((entry) => entry.id === index.activeId)
  );
}

function entryFor(id: string, project: Project): LibraryEntry {
  return {
    id,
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
          if (!validIndex(request.result)) {
            transaction.abort();
            return;
          }
          try {
            result = mutate(request.result, store);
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
  if (validIndex(indexValue)) {
    const ordered = [
      indexValue.activeId,
      ...indexValue.entries
        .map((entry) => entry.id)
        .filter((id) => id !== indexValue.activeId),
    ];
    for (const id of ordered) {
      try {
        const value = await getValue(projectKey(id));
        if (!value) continue;
        const project = normalizeProject(value);
        const index =
          id === indexValue.activeId
            ? indexValue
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
  const entry = entryFor(id, project);
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("projects", "readwrite");
    const store = transaction.objectStore("projects");
    store.put(project, projectKey(id));
    store.put({ activeId: id, entries: [entry] }, LIBRARY_KEY);
    store.put(project, "current");
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  return { activeId: id, entries: [entry], project };
}

export async function storeProject(
  project: Project,
  id: string,
): Promise<LibraryEntry[]> {
  const index = await writeIndex((current, store) => {
    if (!current.entries.some((entry) => entry.id === id))
      throw new Error("Carnet introuvable");
    store.put(project, projectKey(id));
    if (current.activeId === id) store.put(project, "current");
    return {
      activeId: current.activeId,
      entries: current.entries.map((entry) =>
        entry.id === id ? entryFor(id, project) : entry,
      ),
    };
  });
  return index.entries;
}

export async function createStoredProject(
  project: Project,
): Promise<LibrarySnapshot> {
  const id = crypto.randomUUID();
  const index = await writeIndex((current, store) => {
    store.put(project, projectKey(id));
    store.put(project, "current");
    return {
      activeId: id,
      entries: [entryFor(id, project), ...current.entries],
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

export async function deleteStoredProject(id: string): Promise<LibraryEntry[]> {
  const index = await writeIndex((current, store) => {
    if (current.activeId === id || current.entries.length < 2)
      throw new Error("Ouvrez un autre carnet avant de supprimer celui-ci");
    store.delete(projectKey(id));
    return {
      ...current,
      entries: current.entries.filter((entry) => entry.id !== id),
    };
  });
  return index.entries;
}
