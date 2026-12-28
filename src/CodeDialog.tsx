import { useState } from "react";
import type { Group } from "fabric";
import { colorize, INKS, LANGUAGES, type CodeLanguage } from "./codeHighlight";
import { codeGroup, withoutTabs, type CodeBlock } from "./codeObject";
import { CommandDialog } from "./CommandDialogs";
import { t } from "./i18n";
import "./code.css";

export function CodeDialog({
  initial,
  submit,
  close,
}: {
  initial?: CodeBlock;
  submit: (build: () => Group) => boolean;
  close: () => void;
}) {
  const [language, setLanguage] = useState<CodeLanguage>(
    initial?.language ?? "python",
  );
  const [source, setSource] = useState(initial?.source ?? "");
  const empty = !source.trim();
  return (
    <CommandDialog
      id="code-title"
      title={initial ? t("Edit code") : t("Code")}
      close={close}
      className="code-dialog"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!empty && submit(() => codeGroup({ language, source }))) close();
        }}
      >
        <label className="theme-choice">
          {t("Programming language")}
          <select
            value={language}
            onChange={(event) =>
              setLanguage(event.target.value as CodeLanguage)
            }
          >
            {LANGUAGES.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <textarea
          autoFocus
          aria-label={t("Code")}
          placeholder={t("Type or paste your code")}
          rows={9}
          wrap="off"
          // Every letter has its colour: a whole file would slow the sheet down.
          maxLength={6000}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          value={source}
          onChange={(event) => setSource(event.target.value)}
        />
        <pre role="img" aria-label={t("Preview")}>
          {colorize(withoutTabs(source), language).map(
            ({ text, kind }, index) => (
              <span key={index} style={{ color: INKS[kind ?? "plain"] }}>
                {text}
              </span>
            ),
          )}
        </pre>
        <div className="clip-actions">
          <button type="button" className="secondary-button" onClick={close}>
            {t("Cancel")}
          </button>
          <button type="submit" className="primary-button" disabled={empty}>
            {initial ? t("Update") : t("Insert")}
          </button>
        </div>
      </form>
    </CommandDialog>
  );
}
