import { language, type Language } from "./i18n";

const COMMON_WORDS: Record<Language, RegExp> = {
  fr: /\b(?:les?|la|des?|du|une?|est|et|que|qui|pour|dans|sur|avec|par|en)\b/gi,
  en: /\b(?:the|of|and|is|are|to|in|that|for|with|by|on|an?|each|if)\b/gi,
};

export function textLanguage(text: string): Language {
  const [fr, en] = (["fr", "en"] as const).map(
    (id) => text.match(COMMON_WORDS[id])?.length ?? 0,
  );
  return fr === en ? language : fr > en ? "fr" : "en";
}

// Spoken one after the other, so that a long statement can be stopped.
export function sentences(text: string) {
  return text
    .replace(/\s+/g, " ")
    .replace(/([.!?:;…]) /g, "$1\n")
    .split("\n")
    .map((part) => part.trim())
    .filter(Boolean);
}

type Voice = Pick<SpeechSynthesisVoice, "lang" | "localService">;

// The other voices of a browser send the text to a server.
export function pickVoice<T extends Voice>(voices: T[], wanted: Language) {
  const speaks = (region: string) =>
    voices.find(
      ({ lang, localService }) =>
        localService && lang.replace("_", "-").startsWith(region),
    );
  return speaks(wanted === "fr" ? "fr-FR" : "en-US") ?? speaks(wanted);
}
