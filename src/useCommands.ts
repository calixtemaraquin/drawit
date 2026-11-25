import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  alternateFor,
  eventShortcut,
  readBindings,
  shortcutFor,
  type Command,
} from "./commands";
import { clipboardImage } from "./imageClipboard";
import type { StudioDrawing } from "./studioControls";
import { localRead, localWrite } from "./useAppearance";

const storageKey = "drawit.shortcuts";

export function useBindings() {
  const [bindings, setBindings] = useState(() =>
    readBindings(localRead(storageKey)),
  );
  useEffect(() => localWrite(storageKey, JSON.stringify(bindings)), [bindings]);
  return {
    bindings,
    setBindings,
    shortcut: (id: string) => shortcutFor(bindings, id),
  };
}

export function useCommandKeys(
  d: Pick<
    StudioDrawing,
    "importImage" | "isEditingText" | "pasteObjects" | "setTemporaryPan"
  >,
  commands: Command[],
  keys: ReturnType<typeof useBindings>,
  inBook: boolean,
  hidden: boolean,
  closeMenu: () => boolean,
) {
  const panKey = useRef("");
  const down = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || document.querySelector("dialog[open]"))
      return;
    const key = eventShortcut(event);
    const command = commands.find(
      ({ id }) =>
        keys.shortcut(id) === key || alternateFor(keys.bindings, id) === key,
    );
    if (event.key === "Escape" && closeMenu()) {
      event.preventDefault();
      return;
    }
    if (!key || !command || (event.repeat && !command.repeat)) return;
    const target = event.target instanceof Element ? event.target : null;
    if (
      command.id !== "palette" &&
      !(command.id === "find" && (event.ctrlKey || event.metaKey)) &&
      (target?.closest('input, textarea, select, [contenteditable="true"]') ||
        d.isEditingText())
    )
      return;
    if (
      (key === "Tab" &&
        !hidden &&
        target !== document.body &&
        target?.tagName !== "CANVAS") ||
      (key === "Space" && target?.closest("button, a, summary"))
    )
      return;
    if (command.id === "paste") return;
    if (command.id === "pan") {
      panKey.current = event.code || event.key;
      d.setTemporaryPan(true);
    } else {
      const result = command.run();
      if ((command.id === "copy" || command.id === "cut") && !result) return;
    }
    event.preventDefault();
  });
  const up = useEffectEvent((event?: KeyboardEvent) => {
    if (
      !panKey.current ||
      (event && (event.code || event.key) !== panKey.current)
    )
      return;
    panKey.current = "";
    d.setTemporaryPan(false);
  });
  const paste = useEffectEvent((event: ClipboardEvent) => {
    if (
      event.defaultPrevented ||
      !inBook ||
      document.querySelector("dialog[open]") ||
      (event.target instanceof Element &&
        event.target.closest(
          'input, textarea, select, [contenteditable="true"]',
        )) ||
      d.isEditingText()
    )
      return;
    const image = clipboardImage(event.clipboardData);
    if (image) {
      event.preventDefault();
      void d.importImage(image);
    } else if (d.pasteObjects()) event.preventDefault();
  });

  useEffect(() => {
    const release = () => up();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      window.removeEventListener("paste", paste);
    };
  }, []);
}
