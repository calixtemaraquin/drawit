import { useCallback, useEffect, useRef, useState } from "react";
import { loadToolPreferences, writeToolPreferences } from "./storage";
import {
  DEFAULT_TOOL_PREFERENCES,
  MAX_PRESETS,
  normalizeToolPreferences,
  rememberRecent,
  type BrushSettings,
  type ToolPreferences,
} from "./toolPreferences";
import { t } from "./i18n";

type Mutation = (preferences: ToolPreferences) => ToolPreferences;

export function useToolPreferences(notify: (message: string) => void) {
  const [preferences, setPreferences] = useState(DEFAULT_TOOL_PREFERENCES);
  const [selectedPreset, setSelectedPreset] = useState("");
  const live = useRef(preferences);
  const pending = useRef<Mutation[] | null>([]);

  const save = useCallback(
    (value: ToolPreferences) => {
      void writeToolPreferences(value).catch(() =>
        notify(t("Could not save tool preferences on this device.")),
      );
    },
    [notify],
  );

  useEffect(() => {
    let active = true;
    void loadToolPreferences()
      .catch(() => undefined)
      .then((value) => {
        if (!active) return;
        const initial = normalizeToolPreferences(value);
        const next = (pending.current ?? []).reduce(
          (data, mutation) => mutation(data),
          initial,
        );
        pending.current = null;
        live.current = next;
        setPreferences(next);
        if (next !== initial) save(next);
      });
    return () => {
      active = false;
    };
  }, [save]);

  const apply = useCallback(
    (mutation: Mutation) => {
      const next = mutation(live.current);
      if (next === live.current) return;
      live.current = next;
      setPreferences(next);
      if (pending.current) pending.current.push(mutation);
      else save(next);
    },
    [save],
  );

  const rememberColor = useCallback(
    (color: string) =>
      apply((current) => {
        const recent = rememberRecent(current.recent, color);
        return recent === current.recent ? current : { ...current, recent };
      }),
    [apply],
  );

  const presetAt = useCallback(
    (index: number) => live.current.presets[index],
    [],
  );

  function savePreset(name: string, settings: BrushSettings, replace?: string) {
    const title = name.trim().slice(0, 36);
    if (!title || (!replace && live.current.presets.length >= MAX_PRESETS))
      return;
    const preset = {
      ...settings,
      id: replace ?? crypto.randomUUID(),
      name: title,
    };
    apply((current) => {
      const presets = replace
        ? current.presets.map((item) => (item.id === replace ? preset : item))
        : [...current.presets, preset].slice(0, MAX_PRESETS);
      return { ...current, presets };
    });
    setSelectedPreset(preset.id);
  }

  function removePreset(id: string) {
    apply((current) => ({
      ...current,
      presets: current.presets.filter((item) => item.id !== id),
    }));
    if (selectedPreset === id) setSelectedPreset("");
  }

  return {
    ...preferences,
    rememberColor,
    presetAt,
    selectedPreset,
    setSelectedPreset,
    savePreset,
    removePreset,
  };
}
