import { useEffect, useState } from "react";
import { SheetThumbnails } from "./sheetThumbnails";
import { readCoverSheet, type LibraryEntry } from "./storage";
import type { DrawingPage } from "./project";

export function BookPreview({
  book,
  page,
  cache,
}: {
  book: LibraryEntry;
  page?: DrawingPage;
  cache: SheetThumbnails;
}) {
  const [preview, setPreview] = useState<{ url: string; name: string }>();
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
          if (active) setPreview(url ? { url, name: sheet.name } : undefined);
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
    <div className="cover-sheet">
      {preview && <img src={preview.url} alt={`Preview of ${preview.name}`} />}
    </div>
  );
}
