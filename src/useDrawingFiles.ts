import type { PdfClipSource } from "./pdfClip";
import { useCallback, useRef, useState } from "react";
import { FabricImage } from "fabric";
import { createPdf, readPdf } from "./documents";
import {
  exportSheetImage,
  selectedSheet,
  type ImageOptions,
} from "./imageExport";
import type { ImageFormat } from "./exportGeometry";
import { normalizeProject, portableProject, UNTITLED_BOOK } from "./project";
import { createStoredProject } from "./storage";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingPersistence } from "./useDrawingPersistence";
import type { DrawingHistory } from "./useDrawingHistory";
import type { DrawingPages } from "./useDrawingPages";
import type { DrawingBooks } from "./useDrawingBooks";

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useDrawingFiles({
  canvas,
  busy,
  pagesRef,
  activeRef,
  nameRef,
  notify,
  configure,
  setLoading,
  setOperation,
  setPages,
  switchPage,
  persist,
  projectData,
  restoring,
  saveTimer,
  saveNow,
  library,
  projectIdRef,
  activateProject,
  toolRef,
  setTool,
  commit,
}: DrawingSession &
  DrawingTools &
  DrawingPersistence &
  DrawingHistory &
  DrawingPages &
  DrawingBooks) {
  const pendingImageExports = useRef(0);
  const [imageOptions, setImageOptions] = useState<ImageOptions>({
    scale: 2,
    transparent: false,
    margin: 8,
  });
  const exportImage = useCallback(
    async (format: ImageFormat, selection = false) => {
      const c = canvas.current;
      if (busy.current || !c) return;
      commit(false);
      const page = pagesRef.current.find((p) => p.id === activeRef.current);
      if (!page) return;
      const target = selection ? selectedSheet(c, page) : page;
      const name = nameRef.current || "My drawing";
      pendingImageExports.current++;
      try {
        const blob = await exportSheetImage(
          target,
          format,
          imageOptions,
          selection,
        );
        download(blob, `${name}${selection ? "-selection" : ""}.${format}`);
        notify(`${format.toUpperCase()} downloaded.`);
      } catch (error) {
        notify(
          error instanceof Error
            ? error.message
            : `Could not export the ${format.toUpperCase()}.`,
        );
      } finally {
        pendingImageExports.current--;
      }
    },
    [canvas, busy, commit, pagesRef, nameRef, activeRef, imageOptions, notify],
  );
  const exportPdf = useCallback(async () => {
    if (busy.current) return;
    commit(false);
    busy.current = true;
    setLoading(true);
    configure();
    try {
      const bytes = await createPdf(pagesRef.current, setOperation);
      download(
        new Blob([bytes as BlobPart], { type: "application/pdf" }),
        `${nameRef.current || UNTITLED_BOOK}.pdf`,
      );
      notify("PDF downloaded.");
    } catch {
      notify("Could not export the PDF. Try a smaller book.");
    } finally {
      busy.current = false;
      setLoading(false);
      setOperation("");
      configure();
    }
  }, [
    busy,
    commit,
    configure,
    nameRef,
    notify,
    pagesRef,
    setLoading,
    setOperation,
  ]);
  const importPdf = useCallback(
    async (file: File) => {
      if (busy.current) return;
      commit(false);
      const keepSheet = !!canvas.current?.getObjects().length;
      busy.current = true;
      setLoading(true);
      setOperation("Opening PDF…");
      configure();
      try {
        const imported = await readPdf(file, setOperation);
        const updatedAt = Date.now();
        pagesRef.current = [
          ...pagesRef.current,
          ...imported.map((page) => ({ ...page, updatedAt })),
        ];
        setPages(pagesRef.current);
        persist();
        if (!keepSheet) {
          busy.current = false;
          await switchPage(imported[0].id);
        }
        const count = imported.length;
        notify(
          `Added ${count} PDF sheet${count === 1 ? "" : "s"}.${keepSheet ? " Find the PDF under Sheets." : ""}`,
        );
      } catch (error) {
        notify(
          error instanceof Error ? error.message : "Could not open the PDF.",
        );
      } finally {
        busy.current = false;
        setLoading(false);
        setOperation("");
        configure();
      }
    },
    [
      busy,
      canvas,
      commit,
      setLoading,
      setOperation,
      configure,
      pagesRef,
      setPages,
      persist,
      switchPage,
      notify,
    ],
  );
  const exportProject = useCallback(() => {
    if (busy.current) return;
    commit(false);
    download(
      new Blob([JSON.stringify(portableProject(projectData()), null, 2)], {
        type: "application/json",
      }),
      `${nameRef.current || "My drawing"}.drawit.json`,
    );
    notify("Drawit file downloaded. You can reopen it here.");
  }, [busy, commit, nameRef, notify, projectData]);
  const importProject = useCallback(
    async (file: File) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      try {
        if (file.size > 100 * 1024 * 1024) throw new Error("size");
        const project = normalizeProject(JSON.parse(await file.text()));
        busy.current = true;
        setLoading(true);
        configure();
        commit(false);
        clearTimeout(saveTimer.current);
        if (!(await saveNow())) throw new Error("storage");
        const folderId = library.find(
          (entry) => entry.id === projectIdRef.current,
        )?.folderId;
        if (!folderId) throw new Error("Project not found");
        const stored = await createStoredProject(project, folderId);
        restoring.current = true;
        await activateProject(stored);
        restoring.current = false;
        busy.current = false;
        configure();
        commit();
        notify("Book added to this project.");
      } catch {
        notify(
          "Could not import the book. Check the .drawit.json file and browser storage.",
        );
      } finally {
        busy.current = false;
        restoring.current = false;
        setLoading(false);
        configure();
      }
    },
    [
      canvas,
      busy,
      setLoading,
      configure,
      commit,
      saveTimer,
      saveNow,
      library,
      restoring,
      activateProject,
      notify,
      projectIdRef,
    ],
  );
  const importImage = useCallback(
    async (file: File, pdfClip?: PdfClipSource) => {
      if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) {
        notify("Choose an image under 15 MB.");
        return false;
      }
      const c = canvas.current;
      if (!c || busy.current) return false;
      busy.current = true;
      setLoading(true);
      configure();
      try {
        const source = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const image = await FabricImage.fromURL(source);
        image.scale(Math.min(1, 600 / image.width, 450 / image.height));
        const center = c.getVpCenter();
        image.set({
          left: center.x - image.getScaledWidth() / 2,
          top: center.y - image.getScaledHeight() / 2,
          label: file.name,
          ...(pdfClip ? { pdfClip } : {}),
        });
        c.add(image);
        toolRef.current = "select";
        setTool("select");
        configure();
        c.setActiveObject(image);
        commit();
        return true;
      } catch {
        notify("Could not open the image. Try a PNG or JPEG.");
        return false;
      } finally {
        busy.current = false;
        setLoading(false);
        configure();
      }
    },
    [busy, canvas, commit, configure, notify, setLoading, setTool, toolRef],
  );

  return {
    exportImage,
    imageOptions,
    setImageOptions,
    isExportingImage: () => pendingImageExports.current > 0,
    exportPdf,
    importPdf,
    exportProject,
    importProject,
    importImage,
  };
}

export type DrawingFiles = ReturnType<typeof useDrawingFiles>;
