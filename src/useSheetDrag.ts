import { useEffect, useRef, useState, type PointerEvent } from "react";
import { dropIndex, SHEET_ROW_HEIGHT } from "./sheetOrder";
import type { DrawingPage } from "./project";

export function useSheetDrag(
  pages: DrawingPage[],
  move: (id: string, to: number) => void,
) {
  const list = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    id: string;
    pointer: number;
    start: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const frame = useRef(0);
  const [slot, setSlot] = useState<number>();
  const [dragged, setDragged] = useState<string>();

  function targetSlot(y: number) {
    const node = list.current!;
    return Math.max(
      0,
      Math.min(
        pages.length,
        Math.round(
          (node.scrollTop + y - node.getBoundingClientRect().top) /
            SHEET_ROW_HEIGHT,
        ),
      ),
    );
  }

  function track() {
    const node = list.current;
    const drag = gesture.current;
    if (!node || !drag?.moved) return;
    const { top, bottom } = node.getBoundingClientRect();
    const distance =
      Math.min(0, drag.y - top - 26) + Math.max(0, drag.y - bottom + 26);
    if (distance)
      node.scrollTop +=
        Math.sign(distance) * Math.min(20, Math.abs(distance) / 2);
    setSlot(targetSlot(drag.y));
    frame.current = requestAnimationFrame(track);
  }

  function begin(event: PointerEvent, id: string) {
    if (event.button !== 0 || !event.isPrimary || gesture.current) return;
    list.current?.setPointerCapture(event.pointerId);
    gesture.current = {
      id,
      pointer: event.pointerId,
      start: event.clientY,
      y: event.clientY,
      moved: false,
    };
    event.preventDefault();
  }

  function update(event: PointerEvent) {
    const drag = gesture.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    drag.y = event.clientY;
    if (drag.moved || Math.abs(drag.y - drag.start) < 4) return;
    drag.moved = true;
    setDragged(drag.id);
    track();
  }

  function finish(event: PointerEvent, commit = false) {
    const drag = gesture.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    gesture.current = null;
    cancelAnimationFrame(frame.current);
    setSlot(undefined);
    setDragged(undefined);
    if (!commit || !drag.moved || !list.current) return;
    const rect = list.current.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right) return;
    const from = pages.findIndex((page) => page.id === drag.id);
    if (from >= 0) move(drag.id, dropIndex(from, targetSlot(event.clientY)));
  }

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return { list, slot, dragged, begin, update, finish };
}
