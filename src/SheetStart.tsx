import { Icon } from "./icons";
import { t } from "./i18n";

const hints = [
  ["pencil", "Pencil"],
  ["eraser", "Eraser"],
  ["select", "Select"],
  ["undo", "Undo"],
  ["palette", "Commands"],
];

export function SheetStart({
  shortcut,
  newSheet,
  openImport,
}: {
  shortcut: (id: string) => string;
  newSheet: () => void;
  openImport: () => void;
}) {
  return (
    <section className="sheet-start" aria-label={t("Getting started")}>
      <div className="sheet-start-actions">
        <h2>{t("Start drawing")}</h2>
        <button onClick={newSheet}>
          <Icon name="plus" size={18} />
          {t("New sheet")}
        </button>
        <button onClick={openImport}>
          <Icon name="import" size={18} />
          {t("Import a file")}
        </button>
      </div>
      <ul aria-label={t("Drawing shortcuts")}>
        {hints.map(([id, label]) => (
          <li key={id}>
            <span>{t(label)}</span>
            <kbd>{shortcut(id) || t("Unassigned")}</kbd>
          </li>
        ))}
      </ul>
    </section>
  );
}
