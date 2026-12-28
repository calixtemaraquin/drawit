import { useStudioAnnotations, useStudioTools } from "./studioContexts";
import { simpleText, unsupportedStampCharacters } from "./annotationGeometry";
import { STAMPS } from "./annotations";
import { t } from "./i18n";

export function AnnotationSettings() {
  const annotations = useStudioAnnotations();
  const tools = useStudioTools();
  const a = annotations;
  const missing = unsupportedStampCharacters(simpleText(a.stamp));
  const line =
    tools.tool === "line" || tools.tool === "arrow" ? tools.tool : undefined;
  return (
    <div className="annotation-settings">
      {line && (
        <>
          <label>
            {t("Arrowheads")}
            <select
              value={a.lineHeads[line]}
              onChange={(event) => {
                const value = event.target
                  .value as (typeof a.lineHeads)[typeof line];
                a.setLineHeads((current) => ({ ...current, [line]: value }));
              }}
            >
              <option value="none">{t("None")}</option>
              <option value="arrow">{t("Arrow")}</option>
              <option value="double">{t("Double")}</option>
            </select>
          </label>
          <label>
            {t("Line style")}
            <select
              value={a.lineStyle}
              onChange={(event) =>
                a.setLineStyle(event.target.value as typeof a.lineStyle)
              }
            >
              <option value="solid">{t("Solid")}</option>
              <option value="dotted">{t("Dotted")}</option>
              <option value="dashed">{t("Dashed")}</option>
            </select>
          </label>
          <label className="range-label">
            {t("Width")}
            <span>{tools.strokeWidth} px</span>
            <input
              type="range"
              min="1"
              max="40"
              value={tools.strokeWidth}
              onChange={(event) =>
                tools.changeWidth(Number(event.target.value))
              }
              aria-label={t("Line width")}
            />
          </label>
        </>
      )}
      {tools.tool === "check" && (
        <label>
          {t("Mark")}
          <select
            value={a.cross ? "cross" : "check"}
            onChange={(event) => a.setCross(event.target.value === "cross")}
          >
            <option value="check">{t("Check")}</option>
            <option value="cross">{t("Cross")}</option>
          </select>
        </label>
      )}
      {tools.tool === "stamp" && (
        <>
          <label>
            {t("Stamp preset")}
            <select
              value={a.stampPreset}
              onChange={(event) =>
                a.setStampPreset(event.target.value as typeof a.stampPreset)
              }
            >
              {STAMPS.map((value) => (
                <option key={value}>{value}</option>
              ))}
              <option value="custom">{t("Custom")}</option>
            </select>
          </label>
          <label>
            {t("Stamp text")}
            <input
              value={a.stamp}
              maxLength={60}
              aria-invalid={missing.length > 0}
              aria-describedby={
                missing.length ? "stamp-font-warning" : undefined
              }
              onChange={(event) => a.setStamp(event.target.value)}
            />
          </label>
          <small
            id="stamp-font-warning"
            className="stamp-font-warning"
            role="status"
          >
            {missing.length > 0 && (
              <>
                {t("Unsupported by the PDF font ·")}{" "}
                {missing
                  .map((character) =>
                    /[\p{C}\p{M}]/u.test(character)
                      ? `U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`
                      : `“${character}”`,
                  )
                  .join(", ")}
              </>
            )}
          </small>
        </>
      )}
      {tools.tool === "signature" && (
        <>
          <button
            type="button"
            className="secondary-button"
            onClick={() => a.setSignatureOpen(true)}
          >
            {a.signature.length
              ? t("Replace signature")
              : t("Create signature")}
          </button>
          {a.signature.length > 0 && (
            <button
              type="button"
              className="primary-button"
              onClick={() => a.insertSignature()}
            >
              {t("Insert saved signature")}
            </button>
          )}
        </>
      )}
      {tools.tool === "mask" && (
        <p className="settings-note">
          {t("Drag over an answer to hide it. A tap shows it.")}
        </p>
      )}
      {tools.tool !== "note" && tools.tool !== "mask" && (
        <label className="custom-color">
          <span>{t("Color")}</span>
          <input
            type="color"
            aria-label={t("Annotation color")}
            value={tools.color}
            onChange={(event) => tools.changeColor(event.target.value)}
          />
        </label>
      )}
    </div>
  );
}
