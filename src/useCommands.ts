import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ARROWS,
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
    | "adjust"
    | "importImage"
    | "isEditingText"
    | "panBy"
    | "pasteObjects"
    | "selected"
    | "setTemporaryPan"
  >,
  commands: Command[],
  keys: ReturnType<typeof useBindings>,
  inBook: boolean,
  hidden: boolean,
  closeMenu: () => boolean,
) {
  const panKey = useRef("");
  const nudging = useRef(false);
  // Whether the pointer, not the Tab key, put the focus where it is.
  const pointed = useRef(false);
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
    const target = event.target instanceof Element ? event.target : null;
    const onSheet = target?.tagName === "CANVAS";
    if (event.key === "Tab" && !onSheet) pointed.current = false;
    const [x, y] = ARROWS[key.replace("Shift+", "")] ?? [0, 0];
    if (
      (x || y) &&
      inBook &&
      (onSheet ||
        target === document.body ||
        target?.closest(".selection-bar")) &&
      !d.isEditingText()
    ) {
      const far = event.shiftKey ? 10 : 1;
      if (d.selected) {
        nudging.current = true;
        d.adjust({ x: x * far, y: y * far }, true);
      } else if (!command) d.panBy(x * 60 * far, y * 60 * far);
      if (d.selected || !command) return event.preventDefault();
    }
    if (!key || !command || (event.repeat && !command.repeat)) return;
    if (
      command.id !== "palette" &&
      !(command.id === "find" && (event.ctrlKey || event.metaKey)) &&
      (target?.closest('input, textarea, select, [contenteditable="true"]') ||
        d.isEditingText())
    )
      return;
    if (
      // Tab goes from one control to the next, the sheet included. It only
      // hides them after a click on the sheet.
      (key === "Tab" && !hidden && !(onSheet && pointed.current)) ||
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
    if (nudging.current && (!event || ARROWS[event.key])) {
      nudging.current = false;
      d.adjust({});
    }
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
    const point = () => (pointed.current = true);
    window.addEventListener("pointerdown", point, true);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", release);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("pointerdown", point, true);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", release);
      window.removeEventListener("paste", paste);
    };
  }, []);
}
