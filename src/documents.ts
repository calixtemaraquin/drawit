import {
  FabricImage,
  StaticCanvas,
  util,
  type Canvas,
  type FabricObject,
} from "fabric";
import type { DrawingPage, PdfOriginal } from "./project";
import { dataUrl } from "./storageAssets";

async function documentBackground(page: DrawingPage) {
  if (!page.document) return undefined;
  const background = await FabricImage.fromURL(page.document.src);
  background.set({
    left: 0,
    top: 0,
    originX: "left",
    originY: "top",
    scaleX: page.width / background.width,
    scaleY: page.height / background.height,
    selectable: false,
    evented: false,
  });
  return background;
}

export async function loadPage(
  canvas: Canvas | StaticCanvas,
  page: DrawingPage,
  json = page.json,
) {
  const background = await documentBackground(page);
  const renderOnAddRemove = canvas.renderOnAddRemove;
  try {
    await canvas.loadFromJSON(json || { objects: [] });
    canvas.backgroundImage = background;
    canvas.clipPath = undefined;
    canvas.requestRenderAll();
  } finally {
    canvas.renderOnAddRemove = renderOnAddRemove;
  }
}

export async function restorePage(canvas: Canvas, page: DrawingPage) {
  const [background, objects, decorations] = await Promise.all([
    documentBackground(page),
    util.enlivenObjects<FabricObject>(page.json?.objects ?? []),
    util.enlivenObjectEnlivables({
      backgroundColor: page.json?.background,
      overlayColor: page.json?.overlay,
      overlayImage: page.json?.overlayImage,
    }),
  ]);
  const renderOnAddRemove = canvas.renderOnAddRemove;
  canvas.renderOnAddRemove = false;
  try {
    canvas.clear();
    canvas.add(...objects);
    canvas.set(decorations);
    canvas.backgroundImage = background;
    canvas.clipPath = undefined;
  } finally {
    canvas.renderOnAddRemove = renderOnAddRemove;
  }
}

export async function readPdf(
  file: File,
  onProgress: (message: string) => void,
): Promise<DrawingPage[]> {
  if (file.size > 30 * 1024 * 1024)
    throw new Error("Choose a PDF under 30 MB.");
  const source = await dataUrl(file.slice(0, file.size, "application/pdf"));
  const pdfjs = await import("pdfjs-dist");
  const { default: workerSource } =
    await import("pdfjs-dist/build/pdf.worker.min.mjs?raw");
  const workerUrl = URL.createObjectURL(
    new Blob([workerSource], { type: "text/javascript" }),
  );
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useSystemFonts: true,
    isEvalSupported: false,
  });
  try {
    const document = await task.promise;
    if (document.numPages > 30)
      throw new Error(
        "This PDF has more than 30 pages. Import a shorter excerpt.",
      );
    const pages: DrawingPage[] = [];
    for (let index = 1; index <= document.numPages; index++) {
      onProgress(`Preparing PDF · ${index} / ${document.numPages}`);
      const page = await document.getPage(index);
      const base = page.getViewport({ scale: 1 });
      const scale = Math.min(2, 1800 / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale });
      const canvas = window.document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: canvas.getContext("2d")!, viewport })
        .promise;
      pages.push({
        id: crypto.randomUUID(),
        name: `${file.name.replace(/\.pdf$/i, "")} · ${index}`,
        width: base.width,
        height: base.height,
        json: { objects: [] },
        document: {
          src: canvas.toDataURL("image/jpeg", 0.92),
          filename: file.name,
          pageNumber: index,
          original: {
            src: source,
            transform: base.transform as PdfOriginal["transform"],
          },
        },
      });
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }
    return pages;
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException")
      throw new Error(
        "This PDF is password protected. Import an unlocked copy.",
      );
    throw error;
  } finally {
    await task.destroy();
    URL.revokeObjectURL(workerUrl);
  }
}

export async function renderPage(
  page: DrawingPage,
): Promise<HTMLCanvasElement> {
  const output = new StaticCanvas(undefined, {
    width: page.width,
    height: page.height,
    enableRetinaScaling: false,
  });
  try {
    await loadPage(output, page);
    output.backgroundColor = "#ffffff";
    const bounds = page.document
      ? []
      : output
          .getObjects()
          .filter((o) => o.visible)
          .map((o) => o.getBoundingRect());
    const left = Math.floor(Math.min(0, ...bounds.map((b) => b.left - 8)));
    const top = Math.floor(Math.min(0, ...bounds.map((b) => b.top - 8)));
    const width = Math.ceil(
      Math.max(page.width, ...bounds.map((b) => b.left + b.width + 8)) - left,
    );
    const height = Math.ceil(
      Math.max(page.height, ...bounds.map((b) => b.top + b.height + 8)) - top,
    );
    const scale = Math.min(
      2,
      8192 / width,
      8192 / height,
      Math.sqrt(16_777_216 / (width * height)),
    );
    output.setDimensions({
      width: Math.ceil(width * scale),
      height: Math.ceil(height * scale),
    });
    output.setViewportTransform([
      scale,
      0,
      0,
      scale,
      -left * scale,
      -top * scale,
    ]);
    output.renderAll();
    return output.toCanvasElement();
  } finally {
    await output.dispose();
  }
}

export async function createPdf(
  pages: DrawingPage[],
  onProgress: (message: string) => void,
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  for (let index = 0; index < pages.length; index++) {
    onProgress(`Exporting book · ${index + 1} / ${pages.length}`);
    const rendered = await renderPage(pages[index]);
    const png = await pdf.embedPng(rendered.toDataURL("image/png"));
    const page = pdf.addPage(
      pages[index].document
        ? [pages[index].width, pages[index].height]
        : [rendered.width / 2, rendered.height / 2],
    );
    page.drawImage(png, {
      x: 0,
      y: 0,
      width: page.getWidth(),
      height: page.getHeight(),
    });
    rendered.width = 0;
  }
  return pdf.save();
}
