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
import { interfaceSize, isMobile } from "./mobileLayout";
import { t } from "./i18n";

const ALIGN: { edge: Edge; icon: IconName; label: string }[] = [
  { edge: "left", icon: "alignLeft", label: t("Align left") },
  { edge: "center", icon: "alignCenter", label: t("Center horizontally") },
  { edge: "right", icon: "alignRight", label: t("Align right") },
  { edge: "top", icon: "alignTop", label: t("Align top") },
  { edge: "middle", icon: "alignMiddle", label: t("Center vertically") },
  { edge: "bottom", icon: "alignBottom", label: t("Align bottom") },
];

// What the handles do, one press at a time.
const ADJUST: {
  icon: IconName;
  label: string;
  by: { x?: number; y?: number; turn?: number; scale?: number };
}[] = [
  { icon: "arrowLeft", label: t("Move left"), by: { x: -20 } },
  { icon: "arrowUp", label: t("Move up"), by: { y: -20 } },
  { icon: "arrowDown", label: t("Move down"), by: { y: 20 } },
  { icon: "arrowRight", label: t("Move right"), by: { x: 20 } },
  { icon: "turnBack", label: t("Turn left"), by: { turn: -15 } },
  { icon: "turn", label: t("Turn right"), by: { turn: 15 } },
  { icon: "minus", label: t("Make smaller"), by: { scale: 1 / 1.1 } },
  { icon: "plus", label: t("Make larger"), by: { scale: 1.1 } },
];

// Clear of the resize handles below, and of the rotation handle above.
const BELOW = 18;
const ABOVE = 58;
// The tallest choices, with targets for a finger.
const PANEL = 152;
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
  const [panel, setPanel] = useState<"color" | "place" | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  // The view it was placed in: a zoom or a slide takes it along.
  const placed = useRef(view);
  const box = selection.selectionBox;
  useLayoutEffect(() => {
    const node = bar.current;
    const frame = node?.parentElement;
    if (!node || !frame || !box) return;
    // Stays under the pointer while its buttons move the selection.
    if (panel === "place" && node.dataset.panel && placed.current === view)
      return;
    placed.current = view;
    const { offsetWidth: width, offsetHeight: height } = node;
    // From the sheet to the interface.
    const size = interfaceSize();
    const top = (box.top * view.zoom + view.y) / size;
    const lowest = frame.clientHeight - DOCK_ROOM - height;
    // On a phone, the dock lies below the sheet.
    const floor = frame.clientHeight - (isMobile() ? 0 : DOCK_ROOM);
    let y = top + (box.height * view.zoom) / size + BELOW;
    if (y > lowest) y = top - ABOVE - height;
    const middle = (box.left + box.width / 2) * view.zoom + view.x;
    const x = middle / size - width / 2;
    node.style.left = `${Math.max(8, Math.min(x, frame.clientWidth - width - 8))}px`;
    node.style.top = `${Math.max(8, Math.min(y, lowest))}px`;
    // The choices open away from the selection, if there is room for them.
    const under = y > top;
    const room = under ? y + height + PANEL <= floor : y >= PANEL;
    node.dataset.panel = under === room ? "below" : "above";
  });
  if (!box) return null;
  const locked = !!selection.selected?.locked;
  const toggle = (next: "color" | "place") =>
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
            title={t("Move and align")}
            aria-label={t("Move and align")}
            aria-expanded={panel === "place"}
            onClick={() => toggle("place")}
          >
            <Icon name="move" size={18} />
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
          {panel === "place" && (
            <div
              className="popover selection-panel selection-place"
              role="group"
              aria-label={t("Move and align")}
            >
              {ADJUST.map(({ icon, label, by }) => (
                <IconButton
                  key={icon}
                  icon={icon}
                  label={label}
                  onClick={() => selection.adjust(by)}
                />
              ))}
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
