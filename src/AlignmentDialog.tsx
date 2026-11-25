import { CommandDialog } from "./CommandDialogs";
import {
  guideLabel,
  GRID_MAX,
  GRID_MIN,
  normalizeAlignment,
  type Guide,
} from "./alignment";
import type { DrawingAlignment } from "./useDrawingAlignment";

export function AlignmentDialog({
  alignment,
  guides,
  close,
}: {
  alignment: DrawingAlignment;
  guides: Guide[];
  close: () => void;
}) {
  const { options, setOptions } = alignment;
  return (
    <CommandDialog
      id="alignment-title"
      title="Alignment settings"
      close={close}
    >
      <div className="alignment-options">
        <label>
          <input
            type="checkbox"
            checked={options.snap}
            onChange={(event) => {
              const snap = event.target.checked;
              setOptions((current) => ({ ...current, snap }));
            }}
          />
          Snap to grid
        </label>
        <label>
          Grid spacing (px)
          <input
            type="number"
            min={GRID_MIN}
            max={GRID_MAX}
            value={options.gridSize}
            onChange={(event) => {
              const gridSize = event.target.valueAsNumber;
              if (Number.isFinite(gridSize))
                setOptions((current) =>
                  normalizeAlignment({ ...current, gridSize }),
                );
            }}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.smart}
            onChange={(event) => {
              const smart = event.target.checked;
              setOptions((current) => ({ ...current, smart }));
            }}
          />
          Smart alignment guides
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.rulers}
            onChange={(event) => {
              const rulers = event.target.checked;
              setOptions((current) => ({ ...current, rulers }));
            }}
          />
          Show rulers
        </label>
      </div>
      {options.rulers && (
        <p>Drag from a ruler onto the sheet to add a guide.</p>
      )}
      {!!guides.length && (
        <ul className="saved-guides" aria-label="Guides on this sheet">
          {guides.map((guide) => (
            <li key={`${guide.axis}:${guide.value}`}>
              <span>{guideLabel(guide)}</span>
              <button
                className="secondary-button"
                type="button"
                aria-label={`Remove ${guideLabel(guide)}`}
                onClick={() => alignment.changeGuide(undefined, guide)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </CommandDialog>
  );
}
