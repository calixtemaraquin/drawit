import { useEffect, useState, type CSSProperties } from "react";
import { SheetThumbnails } from "./sheetThumbnails";
import { readCoverSheet, type LibraryEntry } from "./storage";
import type { DrawingPage } from "./project";
import { t } from "./i18n";

export function BookPreview({
  book,
  page,
  cache,
}: {
  book: LibraryEntry;
  page?: DrawingPage;
  cache: SheetThumbnails;
}) {
  const [preview, setPreview] = useState<{
    url: string;
    name: string;
    ratio: number;
  }>();
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    setPreview(undefined);
    async function load() {
      const sheet = page ?? (await readCoverSheet(book.id));
      if (!active || !sheet) return;
      unsubscribe = cache.watch(
        { ...sheet, id: book.id + "/" + sheet.id },
        (url) => {
          if (active)
            setPreview(
              url
                ? { url, name: sheet.name, ratio: sheet.width / sheet.height }
                : undefined,
            );
        },
      );
    }
    void load().catch(() => {});
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [book.id, book.updatedAt, cache, page]);
  return (
    <div className="cover-sheet" data-stack={book.pageCount > 1 || undefined}>
      {preview && (
        <span
          className="cover-paper"
          style={{ "--ratio": preview.ratio } as CSSProperties}
        >
          <img
            src={preview.url}
            alt={t("Preview of {name}", { name: preview.name })}
          />
        </span>
      )}
    </div>
  );
}
