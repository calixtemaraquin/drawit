import { useEffect, useState } from "react";
import { version } from "../package.json";
import { BackupSettings } from "./BackupSettings";
import { CommandDialog } from "./CommandDialogs";
import {
  requestPersistentStorage,
  storageSize,
  storageStatus,
} from "./storageStatus";
import type { Theme, useAppearance } from "./useAppearance";
import type { BackupControls } from "./useBackup";
import {
  canResize,
  setInterfaceSize,
  SIZES,
  useInterfaceSize,
} from "./mobileLayout";
import { languageSetting, t, type LanguageSetting } from "./i18n";

export function SettingsDialog({
  timing,
  appearance,
  backup,
  close,
  shortcuts,
  news,
  changeLanguage,
}: {
  timing: Pick<
    import("./studioControls").StudioDrawing["timing"],
    "enabled" | "change"
  >;
  appearance: ReturnType<typeof useAppearance>;
  backup: BackupControls;
  close: () => void;
  shortcuts: () => void;
  news: () => void;
  changeLanguage: (setting: LanguageSetting) => void;
}) {
  const size = useInterfaceSize();
  const [storage, setStorage] =
    useState<Awaited<ReturnType<typeof storageStatus>>>();
  const [requesting, setRequesting] = useState(false);
  const [storageMessage, setStorageMessage] = useState("");
  async function requestStorage() {
    setRequesting(true);
    try {
      const granted = await requestPersistentStorage();
      setStorage(await storageStatus(navigator.storage));
      setStorageMessage(
        granted
          ? t("Persistent storage granted.")
          : t("The browser kept storage non-persistent."),
      );
    } catch {
      setStorageMessage(
        t("The browser could not change the storage permission."),
      );
    } finally {
      setRequesting(false);
    }
  }
  useEffect(() => {
    let active = true;
    void storageStatus(navigator.storage).then((value) => {
      if (active) setStorage(value);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <CommandDialog id="settings-title" title={t("Settings")} close={close}>
      <label className="theme-choice">
        {t("Interface theme")}
        <select
          value={appearance.theme}
          onChange={(event) => appearance.setTheme(event.target.value as Theme)}
        >
          <option value="system">{t("Follow system")}</option>
          <option value="light">{t("Light")}</option>
          <option value="dark">{t("Dark")}</option>
        </select>
      </label>
      {canResize() && (
        <label className="theme-choice">
          {t("Interface size")}
          <select
            value={size}
            onChange={(event) => setInterfaceSize(Number(event.target.value))}
          >
            {SIZES.map((value) => (
              <option key={value} value={value}>
                {value * 100} %
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="theme-choice">
        {t("Wider text spacing")}
        <input
          style={{ width: "auto" }}
          type="checkbox"
          checked={appearance.spaced}
          onChange={(e) => appearance.setSpaced(e.target.checked)}
        />
      </label>
      <label className="theme-choice">
        {t("Language")}
        <select
          value={languageSetting()}
          onChange={(event) =>
            changeLanguage(event.target.value as LanguageSetting)
          }
        >
          <option value="system">{t("Follow system")}</option>
          <option value="fr" lang="fr">
            {t("Français")}
          </option>
          <option value="en" lang="en">
            {t("English")}
          </option>
        </select>
      </label>
      <label className="theme-choice">
        {t("Left-handed mode")}
        <input
          style={{ width: "auto" }}
          type="checkbox"
          checked={appearance.leftHanded}
          onChange={(e) => appearance.setLeftHanded(e.target.checked)}
        />
      </label>
      <label className="theme-choice">
        {t("Record drawing timing")}
        <input
          style={{ width: "auto" }}
          type="checkbox"
          checked={timing.enabled}
          onChange={(e) => timing.change(e.target.checked)}
        />
      </label>
      <dl className="app-settings">
        <div>
          <dt>{t("App version")}</dt>
          <dd>{version}</dd>
        </div>
        <div>
          <dt>{t("Local storage")}</dt>
          <dd>
            {!storage
              ? t("Checking…")
              : storage.persisted === undefined
                ? t("Unavailable")
                : storage.persisted
                  ? t("Persistent")
                  : t("Non-persistent")}
          </dd>
        </div>
        <div>
          <dt>{t("Space used")}</dt>
          <dd>{storage ? storageSize(storage.usage) : t("Checking…")}</dd>
        </div>
        <div>
          <dt>{t("Space available")}</dt>
          <dd>{storage ? storageSize(storage.available) : t("Checking…")}</dd>
        </div>
      </dl>
      {storage?.persisted === false && (
        <section className="storage-permission">
          <p>
            {t(
              "Persistent storage protects saved books when the browser frees up space.",
            )}
          </p>
          <button
            className="secondary-button"
            type="button"
            disabled={requesting || !navigator.storage?.persist}
            onClick={() => void requestStorage()}
          >
            {requesting ? t("Requesting…") : t("Request persistent storage")}
          </button>
        </section>
      )}
      {storageMessage && <p role="status">{storageMessage}</p>}
      <BackupSettings backup={backup} />
      <div className="settings-buttons">
        <button type="button" className="secondary-button" onClick={shortcuts}>
          {t("Keyboard shortcuts")}
        </button>
        <button type="button" className="secondary-button" onClick={news}>
          {t("What’s new")}
        </button>
      </div>
    </CommandDialog>
  );
}
