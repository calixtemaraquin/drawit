import type { ReplayScene } from "./replayScene";
import { t } from "./i18n";

export function videoTypes() {
  if (
    typeof MediaRecorder === "undefined" ||
    !HTMLCanvasElement.prototype.captureStream
  )
    return [];
  return [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4;codecs=avc1.42E01E",
    "video/mp4",
  ].filter((type) => MediaRecorder.isTypeSupported(type));
}

export async function recordReplay(
  scene: ReplayScene,
  height: 720 | 1080,
  speed: number,
  signal: AbortSignal,
  progress: (time: number) => void,
) {
  const types = videoTypes();
  if (!types.length)
    throw new Error(t("Video recording is unavailable in this browser."));
  signal.throwIfAborted();
  scene.resize((height * 16) / 9, height);
  scene.draw(0);
  const stream = scene.canvas.getElement().captureStream(30);
  try {
    for (const mimeType of types) {
      signal.throwIfAborted();
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType });
      } catch {
        continue;
      }
      try {
        return await new Promise<Blob>((resolve, reject) => {
          const chunks: Blob[] = [];
          let frame = 0;
          const stop = () => {
            cancelAnimationFrame(frame);
            if (recorder.state !== "inactive") recorder.stop();
          };
          const abort = () => {
            stop();
            reject(signal.reason);
          };
          recorder.ondataavailable = (e) => {
            if (e.data.size) chunks.push(e.data);
          };
          recorder.onerror = () => {
            stop();
            reject(
              new Error(t("The video encoder could not record this sheet.")),
            );
          };
          recorder.onstop = () => {
            signal.removeEventListener("abort", abort);
            const blob = new Blob(chunks, {
              type: recorder.mimeType || mimeType,
            });
            if (blob.size) resolve(blob);
            else
              reject(new Error(t("The video encoder returned an empty file.")));
          };
          recorder.start();
          signal.addEventListener("abort", abort, { once: true });
          const start = performance.now();
          function tick(now: number) {
            const time = Math.min(scene.duration, (now - start) * speed);
            scene.draw(time);
            progress(time);
            if (time >= scene.duration) stop();
            else frame = requestAnimationFrame(tick);
          }
          frame = requestAnimationFrame(tick);
        });
      } catch (error) {
        if (signal.aborted || mimeType === types.at(-1)) throw error;
      }
    }
    throw new Error(t("Video recording is unavailable in this browser."));
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}
