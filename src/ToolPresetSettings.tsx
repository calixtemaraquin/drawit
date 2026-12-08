import { useStudioPresets, useStudioTools } from "./studioContexts";
import { useState, type CSSProperties } from "react";
import { MAX_PRESETS } from "./toolPreferences";
import { t } from "./i18n";

export function ToolPresetSettings({
  shortcut,
}: {
  shortcut: (id: string) => string;
}) {
  const preferences = useStudioPresets();
  const tools = useStudioTools();
  const { presets, selectedPreset, savePreset, removePreset } = preferences;
  const selected = presets.find((item) => item.id === selectedPreset);
  const [draft, setDraft] = useState<{ name: string; id?: string }>();

  return (
    <div className="tool-presets">
      {/* One tap per pen, like a pencil case: no menu to open first. */}
      <ul className="preset-list" aria-label={t("Tool presets")}>
        {presets.map((item, index) => {
          const key = shortcut(`preset-${index + 1}`);
          return (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={item.id === selected?.id}
                onClick={() => {
                  tools.choosePreset(index);
                  setDraft(undefined);
                }}
              >
                <span
                  className="preset-tip"
                  data-tool={item.tool}
                  style={
                    {
                      background: item.color,
                      "--size": `${Math.min(4 + item.width, 14)}px`,
                    } as CSSProperties
                  }
                />
                <span className="preset-name">{item.name}</span>
                {key && <kbd>{key}</kbd>}
              </button>
            </li>
          );
        })}
      </ul>
      {draft ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!draft.name.trim()) return;
            savePreset(
              draft.name,
              {
                tool: tools.tool === "marker" ? "marker" : "pencil",
                color: tools.color,
                width: tools.strokeWidth,
                smoothing: tools.smoothing,
              },
              draft.id,
            );
            setDraft(undefined);
          }}
        >
          <label>
            {t("Preset name")}
            <input
              autoFocus
              value={draft.name}
              maxLength={36}
              onChange={(event) =>
                setDraft({ ...draft, name: event.target.value })
              }
            />
          </label>
          <div className="preset-actions">
            <button type="submit" disabled={!draft.name.trim()}>
              {t("Save preset")}
            </button>
            <button type="button" onClick={() => setDraft(undefined)}>
              {t("Cancel")}
            </button>
          </div>
        </form>
      ) : (
        <div className="preset-actions">
          <button
            type="button"
            disabled={presets.length >= MAX_PRESETS}
            onClick={() => setDraft({ name: "" })}
          >
            {t("New preset")}
          </button>
          {selected && (
            <>
              <button
                type="button"
                aria-label={t("Edit preset")}
                onClick={() =>
                  setDraft({ name: selected.name, id: selected.id })
                }
              >
                {t("Edit")}
              </button>
              <button
                type="button"
                aria-label={t("Delete preset")}
                onClick={() => removePreset(selected.id)}
              >
                {t("Delete")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function RecentColors() {
  const preferences = useStudioPresets();
  const tools = useStudioTools();
  if (!preferences.recent.length) return null;
  return (
    <section className="recent-colors" aria-label={t("Recent colors")}>
      <div className="settings-heading">{t("Recent colors")}</div>
      <div className="color-palette">
        {preferences.recent.map((color) => (
          <button
            type="button"
            key={color}
            className={`swatch ${tools.color === color ? "selected" : ""}`}
            style={{ background: color }}
            aria-label={t("Recent color {color}", { color: color })}
            aria-pressed={tools.color === color}
            onClick={() => tools.changeColor(color)}
          />
        ))}
      </div>
    </section>
  );
}
