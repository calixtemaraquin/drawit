import { useCallback, useEffect, useState } from "react";
import {
  backUp,
  chooseBackupFolder,
  resumeBackup,
  stopBackup,
  type BackupStatus,
} from "./backup";
import type { LibraryEntry } from "./storage";
import { t } from "./i18n";

// Long enough for the pen to rest: copying a book with PDFs takes a moment.
const PAUSE = 5000;

export function backupProblem({ problem, folder }: BackupStatus) {
  if (problem === "paused")
    return t("The backup to “{folder}” is paused.", { folder });
  if (problem === "missing")
    return t("Drawit cannot find the backup folder “{folder}”.", { folder });
  if (problem === "failed")
    return t("Some books could not be copied to “{folder}”.", { folder });
}

export type BackupControls = ReturnType<typeof useBackup>;

export function useBackup(
  library: LibraryEntry[],
  notify: (message: string) => void,
) {
  const [status, setStatus] = useState<BackupStatus>();
  const [copying, setCopying] = useState(false);
  const run = useCallback(
    () => backUp().then(setStatus, () => {}),
    [setStatus],
  );
  const ready = library.length > 0;
  useEffect(() => {
    if (ready) void run();
  }, [ready, run]);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => void run(), PAUSE);
    return () => clearTimeout(timer);
  }, [library, ready, run]);

  // Runs what the person asked for, then copies at once.
  const after = (action: () => Promise<unknown>) => async () => {
    setCopying(true);
    try {
      await action();
      await run();
    } catch (error) {
      // They closed the folder window.
      if (!(error instanceof DOMException && error.name === "AbortError"))
        notify(t("Drawit cannot use this folder. Choose another one."));
    } finally {
      setCopying(false);
    }
  };
  return {
    status,
    copying,
    choose: after(chooseBackupFolder),
    resume: after(resumeBackup),
    stop: after(stopBackup),
  };
}
