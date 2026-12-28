import { useLayoutEffect, useRef, useState } from "react";
import type { Edge } from "./alignObjects";
import { ColorSwatches } from "./ColorSwatches";
import { Icon, type IconName } from "./icons";
import { IconButton } from "./studioControls";
import {
  useStudioSelection,
  useStudioTools,
  useStudioView,
} from "./studioContexts";
import { linksOf, type LinkTarget } from "./textLinks";
import { t } from "./i18n";

const ALIGN: { edge: Edge; icon: IconName; label: string }[] = [
  { edge: "left", icon: "alignLeft", label: t("Align left") },
  { edge: "center", icon: "alignCenter", label: t("Center horizontally") },
  { edge: "right", icon: "alignRight", label: t("Align right") },
  { edge: "top", icon: "alignTop", label: t("Align top") },
  { edge: "middle", icon: "alignMiddle", label: t("Center vertically") },
  { edge: "bottom", icon: "alignBottom", label: t("Align bottom") },
];

// Clear of the resize handles below, and of the rotation handle above.
const BELOW = 18;
const ABOVE = 58;
// What floats over the bottom of the sheet.
const DOCK_ROOM = 68;

// What a selection can do, right where it is.
export function SelectionBar({
  openLink,
}: {
  openLink: (link: LinkTarget) => void;
}) {
  const selection = useStudioSelection();
  const tools = useStudioTools();
  const { view } = useStudioView();
  const [panel, setPanel] = useState<"color" | "align" | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const box = selection.selectionBox;
  useLayoutEffect(() => {
    const node = bar.current;
    const frame = node?.parentElement;
    if (!node || !frame || !box) return;
    const { offsetWidth: width, offsetHeight: height } = node;
    const top = box.top * view.zoom + view.y;
    const lowest = frame.clientHeight - DOCK_ROOM - height;
    let y = top + box.height * view.zoom + BELOW;
    if (y > lowest) y = top - ABOVE - height;
    const x = (box.left + box.width / 2) * view.zoom + view.x - width / 2;
    node.style.left = `${Math.max(8, Math.min(x, frame.clientWidth - width - 8))}px`;
    node.style.top = `${Math.max(8, Math.min(y, lowest))}px`;
    // The choices open towards the side that has room.
    node.dataset.panel = y > frame.clientHeight / 2 ? "above" : "below";
  });
  if (!box) return null;
  const locked = !!selection.selected?.locked;
  const toggle = (next: "color" | "align") =>
    setPanel(panel === next ? null : next);
  return (
    <div
      ref={bar}
      className="selection-bar"
      role="toolbar"
      aria-label={t("Selection")}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !panel) return;
        event.stopPropagation();
        setPanel(null);
      }}
    >
      {[...linksOf(selection.selected)].map(([link, name]) => (
        <button
          key={link}
          type="button"
          className="selection-wide"
          onClick={() => openLink(link)}
        >
          <Icon name={link.startsWith("book:") ? "books" : "page"} size={18} />
          <span>{t("Open {name}", { name })}</span>
        </button>
      ))}
      {locked ? (
        <button
          type="button"
          className="selection-wide"
          onClick={selection.toggleLock}
        >
          <Icon name="unlock" size={18} /> {t("Unlock")}
        </button>
      ) : (
        <>
          <button
            type="button"
            className="icon-button"
            title={t("Color")}
            aria-label={t("Color")}
            aria-expanded={panel === "color"}
            onClick={() => toggle("color")}
          >
            <span className="ink-dot" style={{ background: tools.color }} />
          </button>
          <IconButton
            icon="copy"
            label={t("Duplicate selection")}
            onClick={selection.duplicate}
          />
          <IconButton
            icon="arrowUp"
            label={t("Bring selection forward")}
            onClick={() => selection.reorder(true)}
          />
          <IconButton
            icon="arrowDown"
            label={t("Send selection backward")}
            onClick={() => selection.reorder(false)}
          />
          <button
            type="button"
            className="icon-button"
            title={t("Align")}
            aria-label={t("Align")}
            aria-expanded={panel === "align"}
            onClick={() => toggle("align")}
          >
            <Icon name="alignLeft" size={18} />
          </button>
          <IconButton
            icon="lock"
            label={t("Lock")}
            onClick={selection.toggleLock}
          />
          <IconButton
            icon="trash"
            label={t("Delete selection")}
            onClick={selection.remove}
          />
          {panel === "color" && (
            <div
              className="popover selection-panel"
              role="group"
              aria-label={t("Color")}
            >
              <ColorSwatches
                selected={tools.color}
                choose={tools.changeColor}
              />
            </div>
          )}
          {panel === "align" && (
            <div
              className="popover selection-panel selection-align"
              role="group"
              aria-label={t("Align")}
            >
              {ALIGN.map(({ edge, icon, label }) => (
                <IconButton
                  key={edge}
                  icon={icon}
                  label={label}
                  onClick={() => selection.align(edge)}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
