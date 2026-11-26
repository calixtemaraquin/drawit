import { useEffect, useRef, type PointerEvent } from "react";
import type { PdfPageText } from "./pdfPageText";
import type { DrawingView } from "./useDrawingView";
import { t } from "./i18n";

function caretAt(x: number, y: number) {
  const caret = document.caretPositionFromPoint?.(x, y);
  if (caret) return { node: caret.offsetNode, offset: caret.offset };
  const range = document.caretRangeFromPoint?.(x, y);
  if (range) return { node: range.startContainer, offset: range.startOffset };
}

export function PdfTextSelection({
  text,
  view,
}: {
  text: PdfPageText;
  view: DrawingView["view"];
}) {
  const layer = useRef<HTMLDivElement>(null);
  const touch = useRef<{
    id: number;
    start: NonNullable<ReturnType<typeof caretAt>>;
  }>(null);
  const { viewport, content, scaleX, scaleY } = text;

  useEffect(() => {
    const container = layer.current;
    if (!container) return;
    let cancelled = false;
    let cancel: (() => void) | undefined;
    void import("pdfjs-dist")
      .then(({ TextLayer }) => {
        if (cancelled) return;
        const pdfLayer = new TextLayer({
          textContentSource: content,
          viewport,
          container,
        });
        cancel = () => pdfLayer.cancel();
        return pdfLayer.render();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      cancel?.();
      const selection = document.getSelection();
      if (selection?.anchorNode && container.contains(selection.anchorNode))
        selection.removeAllRanges();
      container.replaceChildren();
    };
  }, [content, viewport]);

  function touchStart(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch") return;
    touch.current = null;
    const start = caretAt(event.clientX, event.clientY);
    if (
      start &&
      start.node.nodeType === Node.TEXT_NODE &&
      layer.current?.contains(start.node)
    )
      touch.current = { id: event.pointerId, start };
  }

  function touchMove(event: PointerEvent<HTMLDivElement>) {
    if (touch.current?.id !== event.pointerId) return;
    const { start } = touch.current;
    const end = caretAt(event.clientX, event.clientY);
    if (
      !end ||
      end.node.nodeType !== Node.TEXT_NODE ||
      !layer.current?.contains(end.node)
    )
      return;
    document
      .getSelection()
      ?.setBaseAndExtent(start.node, start.offset, end.node, end.offset);
  }

  const unit = Math.hypot(viewport.transform[0], viewport.transform[1]);
  return (
    <div
      className="pdf-text-selection"
      role="region"
      aria-label={t("PDF text")}
      style={{
        transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom * scaleX * unit}, ${view.zoom * scaleY * unit})`,
      }}
      onPointerDown={touchStart}
      onPointerMove={touchMove}
      onPointerUp={() => {
        touch.current = null;
      }}
      onPointerCancel={() => {
        touch.current = null;
      }}
    >
      <div className="pdf-text-layer" ref={layer} />
    </div>
  );
}
