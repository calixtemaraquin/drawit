import { IconButton } from "./studioControls";
import type { usePdfSearch } from "./usePdfSearch";
import { t } from "./i18n";

export function PdfSearchBar({
  search,
  loading,
}: {
  search: ReturnType<typeof usePdfSearch>;
  loading: boolean;
}) {
  return (
    <div
      role="search"
      className="pdf-search-bar"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          search.close();
        }
        if (event.key === "Enter") {
          event.preventDefault();
          search.move(event.shiftKey ? -1 : 1);
        }
      }}
    >
      <input
        ref={search.input}
        type="search"
        aria-label={t("Find in PDF book")}
        placeholder={t("Find in PDF book")}
        value={search.query}
        onChange={(event) => search.changeQuery(event.target.value)}
      />
      <output aria-live="polite">{search.status}</output>
      <IconButton
        icon="left"
        label={t("Previous result")}
        disabled={loading || !search.count}
        onClick={() => search.move(-1)}
      />
      <IconButton
        icon="right"
        label={t("Next result")}
        disabled={loading || !search.count}
        onClick={() => search.move(1)}
      />
      <IconButton
        icon="close"
        label={t("Close search")}
        onClick={search.close}
      />
    </div>
  );
}
