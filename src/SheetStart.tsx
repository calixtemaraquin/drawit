import { Icon } from "./icons";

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
    <section className="sheet-start" aria-label="Getting started">
      <div className="sheet-start-actions">
        <h2>Start drawing</h2>
        <button onClick={newSheet}>
          <Icon name="plus" size={18} />
          New sheet
        </button>
        <button onClick={openImport}>
          <Icon name="import" size={18} />
          Import a file
        </button>
      </div>
      <ul aria-label="Drawing shortcuts">
        {hints.map(([id, label]) => (
          <li key={id}>
            <span>{label}</span>
            <kbd>{shortcut(id) || "Unassigned"}</kbd>
          </li>
        ))}
      </ul>
    </section>
  );
}
