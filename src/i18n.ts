import { fr } from "./locales/fr";

export type Language = "en" | "fr";
export type LanguageSetting = Language | "system";

const STORAGE_KEY = "drawit.language";

export function languageSetting(): LanguageSetting {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    if (value === "en" || value === "fr") return value;
  } catch {}
  return "system";
}

export function saveLanguageSetting(value: LanguageSetting) {
  try {
    if (value === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, value);
  } catch {}
}

function detect(): Language {
  const setting = languageSetting();
  if (setting !== "system") return setting;
  const preferred =
    typeof navigator === "undefined"
      ? []
      : (navigator.languages ?? [navigator.language]);
  return /^fr\b/i.test(preferred[0] ?? "") ? "fr" : "en";
}

// The language is chosen once per page load; changing it reloads the app.
export const language: Language = detect();
export const locale = language === "fr" ? "fr-FR" : "en";
const dictionary: Readonly<Record<string, string>> =
  language === "fr" ? fr : {};

// English text is the key, so untranslated text stays readable. A "#one"
// suffix marks a singular form that only differs in other languages.
export function t(text: string, values?: Record<string, string | number>) {
  const template = dictionary[text] ?? text.replace(/#\w+$/, "");
  return values
    ? template.replace(/\{(\w+)\}/g, (match, name: string) =>
        name in values ? String(values[name]) : match,
      )
    : template;
}

// French uses the singular for 0 and 1.
export function plural(
  count: number,
  one: string,
  other: string,
  values?: Record<string, string | number>,
) {
  const singular = language === "fr" ? Math.abs(count) < 2 : count === 1;
  return t(singular ? one : other, { count, ...values });
}

const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
const plainDate = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

// "2 hours ago", "yesterday", then a plain date once it is a month old.
export function timeAgo(then: number, now = Date.now()) {
  const minutes = Math.round((then - now) / 60_000);
  if (minutes > -1) return relative.format(0, "second");
  if (minutes > -60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours > -24) return relative.format(hours, "hour");
  const days = Math.round(hours / 24);
  return days > -30 ? relative.format(days, "day") : plainDate.format(then);
}
