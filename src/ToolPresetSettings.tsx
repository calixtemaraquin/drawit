import { useStudioPresets, useStudioTools } from "./studioContexts";
import { useState } from "react";
import { MAX_PRESETS } from "./toolPreferences";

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
    <section className="tool-presets" aria-label="Tool presets">
      <label>
        Tool preset
        <select
          value={selected?.id ?? ""}
          onChange={(event) => {
            tools.choosePreset(
              presets.findIndex((item) => item.id === event.target.value),
            );
            setDraft(undefined);
          }}
        >
          <option value="" disabled>
            Choose a preset
          </option>
          {presets.map((item, index) => (
            <option key={item.id} value={item.id}>
              {shortcut(`preset-${index + 1}`) &&
                `${shortcut(`preset-${index + 1}`)} · `}
              {item.name}
            </option>
          ))}
        </select>
      </label>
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
            Preset name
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
              Save preset
            </button>
            <button type="button" onClick={() => setDraft(undefined)}>
              Cancel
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
            New preset
          </button>
          {selected && (
            <>
              <button
                type="button"
                aria-label="Edit preset"
                onClick={() =>
                  setDraft({ name: selected.name, id: selected.id })
                }
              >
                Edit
              </button>
              <button
                type="button"
                aria-label="Delete preset"
                onClick={() => removePreset(selected.id)}
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export function RecentColors() {
  const preferences = useStudioPresets();
  const tools = useStudioTools();
  if (!preferences.recent.length) return null;
  return (
    <section className="recent-colors" aria-label="Recent colors">
      <div className="settings-heading">Recent colors</div>
      <div className="color-palette">
        {preferences.recent.map((color) => (
          <button
            type="button"
            key={color}
            className={`swatch ${tools.color === color ? "selected" : ""}`}
            style={{ background: color }}
            aria-label={`Recent color ${color}`}
            aria-pressed={tools.color === color}
            onClick={() => tools.changeColor(color)}
          />
        ))}
      </div>
    </section>
  );
}
