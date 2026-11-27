import { StaticCanvas } from "fabric";
import { loadPage } from "./documents";
import type { DrawingPage } from "./project";

type Listener = (url: string | null) => void;
type Preview = {
  page: DrawingPage;
  listeners: Set<Listener>;
  url?: string | null;
  controller?: AbortController;
};

function sameContent(a: DrawingPage, b: DrawingPage) {
  return (
    a.json === b.json &&
    a.document === b.document &&
    a.paper === b.paper &&
    a.width === b.width &&
    a.height === b.height
  );
}

async function renderPreview(
  page: DrawingPage,
  signal: AbortSignal,
  bounds: { width: number; height: number },
) {
  const scale = Math.min(
    1,
    bounds.width / page.width,
    bounds.height / page.height,
  );
  const width = Math.max(1, Math.round(page.width * scale));
  const height = Math.max(1, Math.round(page.height * scale));
  const output = new StaticCanvas(undefined, {
    width,
    height,
    enableRetinaScaling: false,
    renderOnAddRemove: false,
  });
  try {
    await loadPage(output, page, page.json, signal);
    signal.throwIfAborted();
    output.backgroundColor ||= "#ffffff";
    output.setDimensions({ width, height });
    output.setViewportTransform([scale, 0, 0, scale, 0, 0]);
    output.renderAll();
    return await new Promise<Blob | null>((resolve) =>
      output.getElement().toBlob(resolve),
    );
  } finally {
    await output.dispose();
  }
}

export class SheetThumbnails {
  private previews = new Map<string, Preview>();
  private cancelIdle?: () => void;
  private running = false;

  constructor(private readonly bounds = { width: 192, height: 112 }) {}

  watch(page: DrawingPage, listener: Listener) {
    let preview = this.previews.get(page.id);
    if (preview && !sameContent(preview.page, page)) {
      this.release(preview);
      preview = undefined;
    }
    if (!preview) {
      preview = { page, listeners: new Set() };
      this.previews.set(page.id, preview);
    }
    const entry = preview;
    entry.listeners.add(listener);
    listener(entry.url ?? null);
    this.schedule();
    return () => {
      entry.listeners.delete(listener);
      if (!entry.listeners.size) entry.controller?.abort();
    };
  }

  clear() {
    this.cancelIdle?.();
    this.cancelIdle = undefined;
    for (const entry of this.previews.values()) this.release(entry);
    this.previews.clear();
  }

  private release(entry: Preview) {
    entry.controller?.abort();
    if (entry.url) URL.revokeObjectURL(entry.url);
    entry.listeners.clear();
  }

  private schedule() {
    if (
      this.running ||
      this.cancelIdle ||
      ![...this.previews.values()].some(
        (entry) => entry.url === undefined && entry.listeners.size,
      )
    )
      return;
    const run = () => {
      this.cancelIdle = undefined;
      const selected = [...this.previews.values()].find(
        (entry) => entry.url === undefined && entry.listeners.size,
      );
      if (selected) void this.render(selected);
    };
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run);
      this.cancelIdle = () => window.cancelIdleCallback(id);
    } else {
      const id = setTimeout(run, 48);
      this.cancelIdle = () => clearTimeout(id);
    }
  }

  private async render(entry: Preview) {
    this.running = true;
    const controller = new AbortController();
    entry.controller = controller;
    let blob: Blob | null = null;
    try {
      blob = await renderPreview(entry.page, controller.signal, this.bounds);
    } catch {}
    if (!controller.signal.aborted) {
      entry.url = blob ? URL.createObjectURL(blob) : null;
      for (const listener of entry.listeners) listener(entry.url);
    }
    entry.controller = undefined;
    this.running = false;
    this.schedule();
  }
}
