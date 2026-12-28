import type { PdfClipSource } from "./pdfClip";
import { useCallback, useRef, useState } from "react";
import { ActiveSelection, FabricImage, type IText } from "fabric";
import { createPdf, openPdf, pdfSheets, type OpenedPdf } from "./documents";
import {
  exportSheetImage,
  selectedSheet,
  type ImageOptions,
} from "./imageExport";
import type { ImageFormat } from "./exportGeometry";
import {
  blankPage,
  normalizeProject,
  portableProject,
  UNTITLED_BOOK,
  type DrawingPage,
} from "./project";
import type { Exercise } from "./exerciseDetection";
import { exerciseName } from "./exerciseHeading";
import {
  exercisePlacement,
  exerciseSheetName,
  type ExerciseLayout,
} from "./exerciseLayout";
import { fileTitle } from "./backup";
import { createStoredProject } from "./storage";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingPersistence } from "./useDrawingPersistence";
import type { DrawingHistory } from "./useDrawingHistory";
import type { DrawingPages } from "./useDrawingPages";
import type { DrawingBooks } from "./useDrawingBooks";
import { plural, t } from "./i18n";

export function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const canShareFiles = () =>
  !!navigator.canShare?.({
    files: [new File([], "a.pdf", { type: "application/pdf" })],
  });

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
  nextPageNumber,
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
  const deliver = useCallback(
    (blob: Blob, filename: string, message: string, share: boolean) => {
      const save = (message: string) => {
        download(blob, filename);
        notify(message);
      };
      if (!share) return save(message);
      const file = new File([blob], fileTitle(filename), { type: blob.type });
      const send = () =>
        void navigator.share({ files: [file] }).catch((error: unknown) => {
          // They closed the share window.
          if (error instanceof DOMException && error.name === "AbortError")
            return;
          save(
            t("This device cannot share this file. It was downloaded instead."),
          );
        });
      // Sharing needs a recent tap, and a long export outlives the one it had.
      if (navigator.userActivation?.isActive === false)
        notify(t("Ready to share."), undefined, undefined, undefined, send);
      else send();
    },
    [notify],
  );
  const exportImage = useCallback(
    async (format: ImageFormat, selection = false, share = false) => {
      const c = canvas.current;
      if (busy.current || !c) return;
      commit(false);
      const page = pagesRef.current.find((p) => p.id === activeRef.current);
      if (!page) return;
      const target = selection ? selectedSheet(c, page) : page;
      const name = nameRef.current || t("My drawing");
      pendingImageExports.current++;
      try {
        const blob = await exportSheetImage(
          target,
          format,
          imageOptions,
          selection,
        );
        deliver(
          blob,
          `${name}${selection ? "-selection" : ""}.${format}`,
          t("{toUpperCase} downloaded.", { toUpperCase: format.toUpperCase() }),
          share,
        );
      } catch (error) {
        notify(
          error instanceof Error
            ? error.message
            : t("Could not export the {toUpperCase}.", {
                toUpperCase: format.toUpperCase(),
              }),
        );
      } finally {
        pendingImageExports.current--;
      }
    },
    [
      canvas,
      busy,
      commit,
      deliver,
      pagesRef,
      nameRef,
      activeRef,
      imageOptions,
      notify,
    ],
  );
  const exportPdf = useCallback(
    async (share = false) => {
      if (busy.current) return;
      commit(false);
      busy.current = true;
      setLoading(true);
      configure();
      try {
        const bytes = await createPdf(pagesRef.current, setOperation);
        deliver(
          new Blob([bytes as BlobPart], { type: "application/pdf" }),
          `${nameRef.current || UNTITLED_BOOK}.pdf`,
          t("PDF downloaded."),
          share,
        );
      } catch {
        notify(t("Could not export the PDF. Try a smaller book."));
      } finally {
        busy.current = false;
        setLoading(false);
        setOperation("");
        configure();
      }
    },
    [
      busy,
      commit,
      configure,
      deliver,
      nameRef,
      notify,
      pagesRef,
      setLoading,
      setOperation,
    ],
  );
  const openPdfFile = useCallback(
    async (file: File): Promise<OpenedPdf | null> => {
      if (busy.current) return null;
      busy.current = true;
      setLoading(true);
      setOperation(t("Opening PDF…"));
      configure();
      try {
        const pdf = await openPdf(file);
        // A single page decides whether the picker opens at all; longer PDFs
        // open the picker at once and look for exercises there.
        if (pdf.pageCount === 1) {
          const found = await import("./pdfExercises")
            .then((file) => file.findExercises(pdf.document))
            .catch(() => ({ exercises: [], scanned: false }));
          pdf.exercises = found.exercises;
          pdf.scanned = found.scanned;
        }
        return pdf;
      } catch (error) {
        notify(
          error instanceof Error ? error.message : t("Could not open the PDF."),
        );
        return null;
      } finally {
        busy.current = false;
        setLoading(false);
        setOperation("");
        configure();
      }
    },
    [busy, configure, notify, setLoading, setOperation],
  );
  const importPdfPages = useCallback(
    async (pdf: OpenedPdf, pageNumbers: number[]) => {
      if (busy.current) {
        void pdf.destroy();
        return false;
      }
      const editing = canvas.current?.getActiveObject() as IText | undefined;
      if (editing?.isEditing) editing.exitEditing();
      commit(false);
      const returnSheetId = activeRef.current;
      busy.current = true;
      setLoading(true);
      setOperation(t("Preparing PDF…"));
      configure();
      try {
        const imported = await pdfSheets(pdf, pageNumbers, setOperation);
        const updatedAt = Date.now();
        pagesRef.current = [
          ...pagesRef.current,
          ...imported.map((page) => ({ ...page, updatedAt })),
        ];
        setPages(pagesRef.current);
        persist();
        busy.current = false;
        const opened = await switchPage(imported[0].id);
        const count = imported.length;
        notify(
          plural(
            count,
            "Added {count} PDF sheet.",
            "Added {count} PDF sheets.",
          ),
          undefined,
          opened ? returnSheetId : undefined,
        );
        return true;
      } catch (error) {
        notify(
          error instanceof Error ? error.message : t("Could not open the PDF."),
        );
        return false;
      } finally {
        void pdf.destroy();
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
      activeRef,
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
  const importPdfExercises = useCallback(
    async (pdf: OpenedPdf, exercises: Exercise[], layout: ExerciseLayout) => {
      if (busy.current || !exercises.length) {
        void pdf.destroy();
        return false;
      }
      const editing = canvas.current?.getActiveObject() as IText | undefined;
      if (editing?.isEditing) editing.exitEditing();
      commit(false);
      const returnSheetId = activeRef.current;
      busy.current = true;
      setLoading(true);
      setOperation(t("Cropping exercises…"));
      configure();
      const count = exercises.length;
      try {
        const { renderExercise } = await import("./pdfExercises");
        const images: { source: string; width: number; height: number }[] = [];
        for (const [index, exercise] of exercises.entries()) {
          setOperation(
            t("Cropping exercise · {value} / {count}", {
              value: index + 1,
              count: count,
            }),
          );
          const image = await renderExercise(pdf.document, exercise);
          images.push({
            source: image.canvas.toDataURL("image/png"),
            width: image.width,
            height: image.height,
          });
          image.canvas.width = image.canvas.height = 0;
        }
        const objects = await Promise.all(
          images.map(async (image, index) => {
            const object = await FabricImage.fromURL(image.source);
            object.set({
              label: exercises[index].title,
              statement: exercises[index].text,
            });
            return { object, size: image };
          }),
        );

        if (layout === "current") {
          const c = canvas.current;
          if (!c) return false;
          const center = c.getVpCenter();
          const placed = objects.map(({ object, size }) => {
            const { scale } = exercisePlacement("current", size, c);
            object.scale((scale * size.width) / object.width);
            return object;
          });
          const total =
            placed.reduce((sum, object) => sum + object.getScaledHeight(), 0) +
            24 * (placed.length - 1);
          let top = center.y - total / 2;
          for (const object of placed) {
            object.set({ left: center.x - object.getScaledWidth() / 2, top });
            top += object.getScaledHeight() + 24;
            c.add(object);
          }
          toolRef.current = "select";
          setTool("select");
          configure();
          c.setActiveObject(
            placed.length === 1
              ? placed[0]
              : new ActiveSelection(placed, { canvas: c }),
          );
          commit();
          notify(
            plural(
              count,
              "Added {count} exercise.",
              "Added {count} exercises.",
            ),
          );
          return true;
        }

        const sheets: DrawingPage[] = objects.map(({ object, size }) => {
          const sheet = blankPage(
            nextPageNumber.current++,
            layout === "below" ? "portrait" : "landscape",
          );
          const { left, top, scale } = exercisePlacement(layout, size, sheet);
          object.set({ left, top, id: crypto.randomUUID() });
          object.scale((scale * size.width) / object.width);
          return {
            ...sheet,
            name: exerciseSheetName(
              pdf.file.name,
              exerciseName(object.label ?? ""),
            ),
            json: { objects: [object.toObject()] },
          };
        });
        pagesRef.current = [...pagesRef.current, ...sheets];
        setPages(pagesRef.current);
        persist();
        busy.current = false;
        const opened = await switchPage(sheets[0].id);
        notify(
          plural(
            count,
            "Added {count} exercise sheet.",
            "Added {count} exercise sheets.",
          ),
          undefined,
          opened ? returnSheetId : undefined,
        );
        return true;
      } catch (error) {
        notify(
          error instanceof Error
            ? error.message
            : t("Could not crop the exercises."),
        );
        return false;
      } finally {
        void pdf.destroy();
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
      activeRef,
      setLoading,
      setOperation,
      configure,
      toolRef,
      setTool,
      notify,
      nextPageNumber,
      pagesRef,
      setPages,
      persist,
      switchPage,
    ],
  );
  const exportProject = useCallback(
    (share = false) => {
      if (busy.current) return;
      commit(false);
      deliver(
        new Blob([JSON.stringify(portableProject(projectData()), null, 2)], {
          type: "application/json",
        }),
        `${nameRef.current || t("My drawing")}.drawit.json`,
        t("Drawit file downloaded. You can reopen it here."),
        share,
      );
    },
    [busy, commit, deliver, nameRef, projectData],
  );
  const importProject = useCallback(
    async (
      file: File,
      folderId = library.find((entry) => entry.id === projectIdRef.current)
        ?.folderId,
    ) => {
      const c = canvas.current;
      if (!c || busy.current) return false;
      try {
        // Browsers cannot hold a longer text.
        if (file.size > 500 * 1024 * 1024) throw new Error("size");
        const project = normalizeProject(JSON.parse(await file.text()));
        busy.current = true;
        setLoading(true);
        configure();
        commit(false);
        clearTimeout(saveTimer.current);
        if (!(await saveNow())) throw new Error("storage");
        if (!folderId) throw new Error(t("Project not found"));
        const stored = await createStoredProject(project, folderId);
        restoring.current = true;
        await activateProject(stored);
        restoring.current = false;
        busy.current = false;
        configure();
        commit();
        notify(t("Book added to this project."));
        return true;
      } catch {
        notify(
          t(
            "Could not import the book. Check the .drawit.json file and browser storage.",
          ),
        );
        return false;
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
    async (
      file: File,
      pdfClip?: PdfClipSource,
      size?: { width: number; height: number },
      shift = 0,
    ) => {
      if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) {
        notify(t("Choose an image under 15 MB."));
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
        const shown =
          size && size.width > 0 && size.height > 0
            ? size
            : { width: image.width, height: image.height };
        image.scale(
          (Math.min(1, 600 / shown.width, 450 / shown.height) * shown.width) /
            image.width,
        );
        const center = c.getVpCenter();
        image.set({
          left: center.x - image.getScaledWidth() / 2 + shift,
          top: center.y - image.getScaledHeight() / 2 + shift,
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
        notify(t("Could not open the image. Try a PNG or JPEG."));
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
    openPdfFile,
    importPdfPages,
    importPdfExercises,
    exportProject,
    importProject,
    importImage,
  };
}

export type DrawingFiles = ReturnType<typeof useDrawingFiles>;
