import { useEffect, useState } from "react";
import { version } from "../package.json";
import { CommandDialog } from "./CommandDialogs";
import {
  requestPersistentStorage,
  storageSize,
  storageStatus,
} from "./storageStatus";
import type { Theme, useAppearance } from "./useAppearance";

export function SettingsDialog({
  timing,
  appearance,
  close,
  shortcuts,
}: {
  timing: Pick<
    import("./studioControls").StudioDrawing["timing"],
    "enabled" | "change"
  >;
  appearance: ReturnType<typeof useAppearance>;
  close: () => void;
  shortcuts: () => void;
}) {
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
          ? "Persistent storage granted."
          : "The browser kept storage non-persistent.",
      );
    } catch {
      setStorageMessage("The browser could not change the storage permission.");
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
    <CommandDialog id="settings-title" title="Settings" close={close}>
      <label className="theme-choice">
        Interface theme
        <select
          value={appearance.theme}
          onChange={(event) => appearance.setTheme(event.target.value as Theme)}
        >
          <option value="system">Follow system</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      <label className="theme-choice">
        Record drawing timing
        <input
          style={{ width: "auto" }}
          type="checkbox"
          checked={timing.enabled}
          onChange={(e) => timing.change(e.target.checked)}
        />
      </label>
      <dl className="app-settings">
        <div>
          <dt>App version</dt>
          <dd>{version}</dd>
        </div>
        <div>
          <dt>Local storage</dt>
          <dd>
            {!storage
              ? "Checking…"
              : storage.persisted === undefined
                ? "Unavailable"
                : storage.persisted
                  ? "Persistent"
                  : "Non-persistent"}
          </dd>
        </div>
        <div>
          <dt>Space used</dt>
          <dd>{storage ? storageSize(storage.usage) : "Checking…"}</dd>
        </div>
        <div>
          <dt>Space available</dt>
          <dd>{storage ? storageSize(storage.available) : "Checking…"}</dd>
        </div>
      </dl>
      {storage?.persisted === false && (
        <section className="storage-permission">
          <p>
            Persistent storage protects saved books when the browser frees up
            space.
          </p>
          <button
            className="secondary-button"
            type="button"
            disabled={requesting || !navigator.storage?.persist}
            onClick={() => void requestStorage()}
          >
            {requesting ? "Requesting…" : "Request persistent storage"}
          </button>
        </section>
      )}
      {storageMessage && <p role="status">{storageMessage}</p>}
      <button type="button" className="secondary-button" onClick={shortcuts}>
        Keyboard shortcuts
      </button>
    </CommandDialog>
  );
}
