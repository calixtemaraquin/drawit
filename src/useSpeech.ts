import { useCallback, useEffect, useRef, useState } from "react";
import { ActiveSelection, FabricText, Group, type FabricObject } from "fabric";
import { sheetMasks, tapPart } from "./annotations";
import { pickVoice, sentences, textLanguage } from "./speech";
import type { StudioDrawing } from "./studioControls";
import { t } from "./i18n";

function words(object: FabricObject): string {
  if (object.latex) return t("Equation");
  // The letters of a figure name its vertices, they are not a text.
  if (object.solid) return "";
  if (object instanceof FabricText) return object.text;
  if (object instanceof Group && !object.noteText)
    return object.getObjects().map(words).filter(Boolean).join(" ");
  return object.noteText ?? object.statement ?? "";
}

function readingOrder(objects: FabricObject[]) {
  const top = new Map(objects.map((o) => [o, o.getBoundingRect().top]));
  return [...objects].sort((a, b) => top.get(a)! - top.get(b)!).map(words);
}

function textsToRead({
  objects,
  selected,
  pdfText,
}: Pick<StudioDrawing, "objects" | "selected" | "pdfText">) {
  if (selected)
    return readingOrder(
      selected instanceof ActiveSelection ? selected.getObjects() : [selected],
    );
  const page = pdfText?.lines
    .map(({ text }) => text)
    .join(" ")
    .trim();
  const statements = objects.filter((object) => object.statement);
  if (page || statements.length)
    return [page ?? "", ...readingOrder(statements)];
  // Hidden answers stay hidden.
  const covers = sheetMasks(objects).filter((mask) => tapPart(mask)?.visible);
  return readingOrder(
    objects.filter(
      (object) => !covers.some((cover) => cover.intersectsWithObject(object)),
    ),
  );
}

async function voices() {
  const synthesis = window.speechSynthesis;
  // The first call only starts loading them.
  if (!synthesis.getVoices().length)
    await new Promise<unknown>((resolve) => {
      synthesis.onvoiceschanged = resolve;
      setTimeout(resolve, 2000);
    });
  return synthesis.getVoices();
}

export const canSpeak = () => "speechSynthesis" in window;

// Reads the statement of a sheet aloud with a voice installed on the device.
export function useSpeech(
  d: Pick<StudioDrawing, "objects" | "selected" | "pdfText" | "notify">,
) {
  const [reading, setReading] = useState(false);
  // Chrome forgets to say it is done when nothing holds the sentences.
  const queue = useRef<SpeechSynthesisUtterance[]>([]);
  const stop = useCallback(() => {
    queue.current = [];
    window.speechSynthesis.cancel();
    setReading(false);
  }, []);
  // A voice would go on after the page is gone.
  useEffect(() => {
    if (!canSpeak()) return;
    addEventListener("pagehide", stop);
    return () => removeEventListener("pagehide", stop);
  }, [stop]);

  async function read() {
    const texts = textsToRead(d);
    const spoken = texts.flatMap(sentences);
    if (!spoken.length)
      return d.notify(t("There is no text to read on this sheet."));
    const utterances = spoken.map((text) => new SpeechSynthesisUtterance(text));
    queue.current = utterances;
    setReading(true);
    const wanted = textLanguage(texts.join(" "));
    const voice = pickVoice(await voices(), wanted);
    if (queue.current !== utterances) return;
    const end = (message?: string) => {
      if (queue.current !== utterances) return;
      stop();
      if (message) d.notify(message);
    };
    if (!voice)
      return end(
        wanted === "fr"
          ? t("This device has no French voice installed.")
          : t("This device has no English voice installed."),
      );
    utterances.at(-1)!.onend = () => end();
    for (const utterance of utterances) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onerror = () => end(t("The voice of this device stopped."));
      window.speechSynthesis.speak(utterance);
    }
  }

  return { reading, stop, toggle: () => (reading ? stop() : void read()) };
}
