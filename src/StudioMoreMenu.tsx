import { Icon, type IconName } from "./icons";
import { t } from "./i18n";
import type { SheetSize } from "./project";
import { useStudioSheets, useStudioView } from "./studioContexts";
import type { Setter } from "./studioControls";

// What is useful now and then: the view of the sheet, then the app itself.
export function StudioMoreMenu({
  grid,
  setGrid,
  openAlignment,
  startPresentation,
  toggleFullscreen,
  showHelp,
  shortcut,
  close,
}: {
  grid: boolean;
  setGrid: Setter<boolean>;
  openAlignment: () => void;
  startPresentation: () => void;
  toggleFullscreen: () => void;
  showHelp: () => void;
  shortcut: (id: string) => string;
  close: () => void;
}) {
  const { zoom } = useStudioView();
  const { sheetSize, setSheetSize } = useStudioSheets();
  const item = (
    icon: IconName,
    label: string,
    run: () => void,
    { id = "", stay = false, pressed = undefined as boolean | undefined } = {},
  ) => (
    <button
      type="button"
      className="menu-item"
      aria-label={shortcut(id) ? `${label} (${shortcut(id)})` : label}
      aria-pressed={pressed}
      onClick={() => {
        // Zooming takes several presses, so its menu waits.
        if (!stay) close();
        run();
      }}
    >
      <Icon name={icon} size={18} />
      <span>{label}</span>
      {pressed && <Icon name="check" size={18} />}
      {shortcut(id) && <kbd>{shortcut(id)}</kbd>}
    </button>
  );
  return (
    <section className="popover more-popover" aria-label={t("More options")}>
      {item("plus", t("Zoom in"), () => zoom(1.2), { stay: true })}
      {item("minus", t("Zoom out"), () => zoom(1 / 1.2), { stay: true })}
      {item("grid", t("Toggle grid"), () => setGrid((shown) => !shown), {
        pressed: grid,
      })}
      {item("ruler", t("Alignment settings"), openAlignment)}
      <label className="menu-field">
        {t("New sheet size")}
        <select
          value={sheetSize}
          onChange={(event) => setSheetSize(event.target.value as SheetSize)}
        >
          <option value="landscape">{t("Landscape (1600 × 1000)")}</option>
          <option value="portrait">{t("Portrait (1000 × 1600)")}</option>
          <option value="a4">{t("A4 portrait (595 × 842)")}</option>
        </select>
      </label>
      <div className="menu-separator" />
      {item("presentation", t("Start presentation"), startPresentation, {
        id: "presentation",
      })}
      {item("expand", t("Full screen"), toggleFullscreen)}
      {item("help", t("Help and shortcuts"), showHelp)}
    </section>
  );
}
