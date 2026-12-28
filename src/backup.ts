import { UNTITLED_BOOK } from "./project";
import {
  loadBackup,
  readBookFile,
  readLibraryEntries,
  writeBackup,
} from "./storage";

// What TypeScript does not know yet about the folders of Chrome and Edge.
type Folder = FileSystemDirectoryHandle & {
  keys(): AsyncIterable<string>;
  queryPermission(options: typeof WRITE): Promise<PermissionState>;
  requestPermission(options: typeof WRITE): Promise<PermissionState>;
};
declare global {
  interface Window {
    showDirectoryPicker?(
      options: typeof WRITE & { id: string; startIn: string },
    ): Promise<Folder>;
  }
}

export type Backup = {
  folder: Folder;
  // The file of each book, by book id. Without a revision, its copy was cut
  // short; "old" is the file to remove once a renamed book has its new one.
  files: Record<
    string,
    { name: string; title: string; revision?: number; old?: string }
  >;
  savedAt?: number;
};
export type BackupStatus = {
  folder: string;
  savedAt?: number;
  problem?: "paused" | "missing" | "failed";
};

const WRITE = { mode: "readwrite" } as const;
const SUFFIX = ".drawit.json";
// Windows and Mac see "TD.json" and "td.json" as one file.
const key = (name: string) => name.normalize().toLowerCase();

export const canBackUp = () => !!window.showDirectoryPicker;

export function fileTitle(name: string) {
  const title = name
    .normalize()
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, "-")
    // Invisible characters, except those that join two emojis.
    .replace(/(?![\u200c\u200d])\p{Cf}/gu, "")
    .replace(/^[\s.~]+/, "")
    .trim();
  // Names Windows keeps for its devices.
  return /^(con|prn|aux|nul|clock\$|(com|lpt)\d)(\.|$)/i.test(title)
    ? `_${title}`
    : title || UNTITLED_BOOK;
}

// One window at a time: two of them would give one book two files.
const alone = async <T>(action: () => Promise<T>) =>
  (await navigator.locks.request("drawit-backup", action)) as T;

async function writeCopy(folder: Folder, name: string, id: string) {
  const file = await folder.getFileHandle(name, { create: true });
  let stream: FileSystemWritableFileStream | undefined;
  try {
    // The previous copy stays whole until this one is complete.
    stream = await file.createWritable();
    for await (const piece of readBookFile(id)) await stream.write(piece);
    await stream.close();
  } catch (error) {
    await stream?.abort().catch(() => {});
    // A new file is still empty, and would pass for a copy.
    if (!(await file.getFile()).size) await folder.removeEntry(name);
    throw error;
  }
}

async function copyBooks(backup: Backup) {
  const { folder, files } = backup;
  const taken = new Set<string>();
  for await (const name of folder.keys()) taken.add(key(name));
  let complete = true;
  for (const { id, name, revision = 0 } of await readLibraryEntries()) {
    const title = fileTitle(name);
    const known = files[id];
    const same = known && key(known.title) === key(title);
    if (same && known.revision === revision && taken.has(key(known.name)))
      continue;
    let file = same ? known.name : title + SUFFIX;
    for (let n = 2; !same && taken.has(key(file)); n++)
      file = `${title} ${n}${SUFFIX}`;
    try {
      const old = same ? known.old : known?.name;
      // Noted before it is written: a copy cut short keeps its file.
      files[id] = { name: file, title, old };
      taken.add(key(file));
      await writeBackup(backup);
      await writeCopy(folder, file, id);
      files[id] = { name: file, title, revision };
      await writeBackup(backup);
      if (old) await folder.removeEntry(old).catch(() => {});
    } catch {
      complete = false;
    }
  }
  return complete;
}

export async function backUp(): Promise<BackupStatus | undefined> {
  if (!canBackUp()) return;
  return alone(async () => {
    const backup = await loadBackup();
    if (!backup) return;
    const status = { folder: backup.folder.name, savedAt: backup.savedAt };
    if ((await backup.folder.queryPermission(WRITE)) !== "granted")
      return { ...status, problem: "paused" };
    try {
      if (!(await copyBooks(backup))) return { ...status, problem: "failed" };
      backup.savedAt = Date.now();
      await writeBackup(backup);
      return { ...status, savedAt: backup.savedAt };
    } catch (error) {
      const missing =
        error instanceof DOMException && error.name === "NotFoundError";
      return { ...status, problem: missing ? "missing" : "failed" };
    }
  });
}

export async function chooseBackupFolder() {
  const folder = await window.showDirectoryPicker!({
    ...WRITE,
    id: "backup",
    startIn: "documents",
  });
  await alone(async () => {
    const before = await loadBackup();
    const same = before && (await folder.isSameEntry(before.folder));
    await writeBackup({ folder, files: same ? before.files : {} });
  });
}

export async function resumeBackup() {
  await (await loadBackup())?.folder.requestPermission(WRITE);
}

// The copies stay in the folder.
export const stopBackup = () => alone(() => writeBackup(undefined));
