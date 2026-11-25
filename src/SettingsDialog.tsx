import { useEffect, useState } from "react";
import { version } from "../package.json";
import { CommandDialog } from "./CommandDialogs";
import { storageSize, storageStatus } from "./storageStatus";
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
      <button type="button" className="secondary-button" onClick={shortcuts}>
        Keyboard shortcuts
      </button>
    </CommandDialog>
  );
}
