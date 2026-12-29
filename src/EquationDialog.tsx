import { useEffect, useRef, useState, type FormEvent } from "react";
import { CommandDialog } from "./CommandDialogs";
import {
  EQUATION_SIZES,
  svgDataUrl,
  texToSvg,
  type EquationSize,
} from "./equations";
import { t } from "./i18n";
import "./equation.css";

// Snippets with "|" where the caret lands.
const SNIPPETS = [
  ["a/b", "\\frac{|}{}", t("Fraction")],
  ["√", "\\sqrt{|}", t("Square root")],
  ["xⁿ", "^{|}", t("Exponent")],
  ["xₙ", "_{|}", t("Index")],
  ["∑", "\\sum_{i=1}^{|}", t("Sum")],
  ["∫", "\\int_{|}^{}", t("Integral")],
  ["lim", "\\lim_{x \\to |}", t("Limit")],
  ["v→", "\\vec{|}", t("Vector")],
  ["→", "\\to |", t("Arrow")],
  ["≤", "\\leq |", t("Less than or equal")],
  ["≠", "\\neq |", t("Not equal")],
  ["∞", "\\infty|", t("Infinity")],
  ["ℝ", "\\mathbb{R}|", t("Real numbers")],
  ["α", "\\alpha|", t("Alpha")],
  ["π", "\\pi|", t("Pi")],
] as const;
const PREVIEW_INK = "#2c2b28";

export function EquationDialog({
  initial,
  submit,
  close,
}: {
  initial?: { tex: string; size: number };
  submit: (tex: string, size: number) => Promise<boolean>;
  close: () => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [tex, setTex] = useState(initial?.tex ?? "");
  const [size, setSize] = useState<EquationSize>(() => {
    const match = Object.entries(EQUATION_SIZES).find(
      ([, value]) => value === initial?.size,
    );
    return (match?.[0] as EquationSize | undefined) ?? "medium";
  });
  const [preview, setPreview] = useState<{
    tex: string;
    url?: string;
    width?: number;
  }>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const source = tex.trim();
  const ready = !!source && preview?.tex === source && !!preview.url;

  useEffect(() => {
    if (!source) return;
    let active = true;
    const timer = setTimeout(() => {
      texToSvg(source, PREVIEW_INK)
        .then(({ svg, width }) => {
          if (!active) return;
          setError("");
          setPreview({ tex: source, url: svgDataUrl(svg), width });
        })
        .catch((reason: unknown) => {
          if (!active) return;
          setPreview({ tex: source });
          const message =
            reason &&
            typeof (reason as { message?: unknown }).message === "string"
              ? (reason as { message: string }).message
              : "";
          setError(
            message
              ? t("Formula error: {message}", { message })
              : t("Could not read this formula."),
          );
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [source]);

  function insertSnippet(snippet: string) {
    const element = field.current;
    const start = element?.selectionStart ?? tex.length;
    const end = element?.selectionEnd ?? tex.length;
    const caret = snippet.indexOf("|");
    const text = snippet.replace("|", "");
    const next = tex.slice(0, start) + text + tex.slice(end);
    setTex(next);
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(start + caret, start + caret);
    });
  }

  async function confirm(event?: FormEvent) {
    event?.preventDefault();
    if (!ready || saving) return;
    setSaving(true);
    try {
      if (await submit(source, EQUATION_SIZES[size])) close();
    } catch {
      setError(t("Could not insert this equation."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <CommandDialog
      id="equation-title"
      title={initial ? t("Edit equation") : t("Equation")}
      close={close}
      className="equation-dialog"
    >
      <form onSubmit={(event) => void confirm(event)}>
        <label className="equation-field">
          LaTeX
          <textarea
            ref={field}
            value={tex}
            rows={3}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            placeholder={t("For example \\frac{a}{b} or x^2 + y^2 = 1")}
            aria-describedby="equation-status"
            onChange={(event) => setTex(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void confirm();
              }
            }}
          />
        </label>
        <div
          className="equation-snippets"
          role="toolbar"
          aria-label={t("Insert a symbol")}
        >
          {SNIPPETS.map(([symbol, snippet, name]) => (
            <button
              key={snippet}
              type="button"
              title={`${name} · ${snippet.replace("|", "")}`}
              aria-label={`${name} ${symbol}`}
              onClick={() => insertSnippet(snippet)}
            >
              {symbol}
            </button>
          ))}
        </div>
        <div className="equation-preview" aria-live="polite">
          {!source ? (
            <span>{t("The preview appears as you type.")}</span>
          ) : preview?.tex === source && preview.url ? (
            <img
              src={preview.url}
              alt={source}
              // One em of the formula is about 30 px, like large body text.
              style={{ width: ((preview.width ?? 0) * 30) / 1000 }}
            />
          ) : (
            <span>{error ? "" : t("Rendering…")}</span>
          )}
        </div>
        <p
          id="equation-status"
          role="status"
          className={error && source ? "equation-error" : undefined}
        >
          {error && source
            ? error
            : t("Enter inserts the equation. Shift+Enter adds a line.")}
        </p>
        <fieldset className="equation-sizes">
          <legend>{t("Size")}</legend>
          {(
            [
              ["small", t("Small")],
              ["medium", t("Medium")],
              ["large", t("Large")],
            ] as const
          ).map(([id, label]) => (
            <label key={id} data-selected={size === id || undefined}>
              <input
                type="radio"
                name="equation-size"
                checked={size === id}
                onChange={() => setSize(id)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className="clip-actions">
          <button type="button" className="secondary-button" onClick={close}>
            {t("Cancel")}
          </button>
          <button
            type="submit"
            className="primary-button"
            disabled={!ready || saving}
          >
            {initial ? t("Update equation") : t("Insert equation")}
          </button>
        </div>
      </form>
    </CommandDialog>
  );
}
