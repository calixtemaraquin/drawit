import { CommandDialog } from "./CommandDialogs";
import {
  guideLabel,
  GRID_MAX,
  GRID_MIN,
  normalizeAlignment,
  type Axis,
  type Guide,
} from "./alignment";
import type { DrawingAlignment } from "./useDrawingAlignment";
import { t } from "./i18n";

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
      title={t("Alignment settings")}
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
          {t("Snap to grid")}
        </label>
        <label>
          {t("Grid spacing (px)")}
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
          {t("Smart alignment guides")}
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
          {t("Show rulers")}
        </label>
      </div>
      {options.rulers && (
        <>
          <p>{t("Drag from a ruler onto the sheet to add a guide, or:")}</p>
          <form
            className="add-guide"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              alignment.changeGuide({
                axis: data.get("axis") as Axis,
                value: Number(data.get("value")),
              });
            }}
          >
            <select name="axis" aria-label={t("Direction of the guide")}>
              <option value="x">{t("Vertical")}</option>
              <option value="y">{t("Horizontal")}</option>
            </select>
            <input
              name="value"
              type="number"
              required
              defaultValue={100}
              aria-label={t("Position (px)")}
            />
            <button type="submit" className="secondary-button">
              {t("Add a guide")}
            </button>
          </form>
        </>
      )}
      {!!guides.length && (
        <ul className="saved-guides" aria-label={t("Guides on this sheet")}>
          {guides.map((guide) => (
            <li key={`${guide.axis}:${guide.value}`}>
              <span>{guideLabel(guide)}</span>
              <button
                className="secondary-button"
                type="button"
                aria-label={t("Remove {guideLabel}", {
                  guideLabel: guideLabel(guide),
                })}
                onClick={() => alignment.changeGuide(undefined, guide)}
              >
                {t("Remove")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </CommandDialog>
  );
}
