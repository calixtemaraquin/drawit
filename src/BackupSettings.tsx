import { canBackUp } from "./backup";
import { t, timeAgo } from "./i18n";
import { backupProblem, type BackupControls } from "./useBackup";

export function BackupSettings({ backup }: { backup: BackupControls }) {
  const { status, copying } = backup;
  return (
    <section className="settings-section" aria-labelledby="backup-title">
      <h3 id="backup-title">{t("Backup folder")}</h3>
      {!canBackUp() ? (
        <p>
          {t(
            "This browser cannot write to a folder. Use Chrome, Edge or the desktop app, or export each book.",
          )}
        </p>
      ) : (
        <>
          <p role="status">
            {copying
              ? t("Copying…")
              : !status
                ? t(
                    "Drawit can copy every book to a folder you choose, a few seconds after each change.",
                  )
                : (backupProblem(status) ??
                  t("Every book is in “{folder}”. Last copy: {time}", {
                    folder: status.folder,
                    time: timeAgo(status.savedAt!),
                  }))}
          </p>
          {status && (
            <p>
              {t(
                "To get your books back, import these files. The copy of a deleted book stays in the folder.",
              )}
            </p>
          )}
          <div className="settings-buttons">
            {status?.problem === "paused" && (
              <button
                type="button"
                className="primary-button"
                disabled={copying}
                onClick={() => void backup.resume()}
              >
                {t("Resume")}
              </button>
            )}
            <button
              type="button"
              className="secondary-button"
              disabled={copying}
              onClick={() => void backup.choose()}
            >
              {status ? t("Change folder") : t("Choose a folder")}
            </button>
            {status && (
              <button
                type="button"
                className="secondary-button"
                disabled={copying}
                onClick={() => void backup.stop()}
              >
                {t("Stop the backup")}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
