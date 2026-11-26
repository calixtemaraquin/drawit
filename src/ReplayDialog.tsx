import { useCallback, useEffect, useRef, useState } from "react";
import { CommandDialog } from "./CommandDialogs";
import { replayScene, type ReplayScene } from "./replayScene";
import { recordReplay, videoTypes } from "./replayVideo";
import { download } from "./useDrawingFiles";
import type { DrawingPage } from "./project";
import { t } from "./i18n";

function clock(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function ReplayDialog({
  page,
  close,
}: {
  page: DrawingPage;
  close: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<ReplayScene>();
  const position = useRef(0);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [height, setHeight] = useState<720 | 1080>(720);
  const [exporting, setExporting] = useState(false);
  const exportController = useRef<AbortController | null>(null);
  const [message, setMessage] = useState("");
  const [supported] = useState(() => videoTypes().length > 0);
  const seek = useCallback(
    (value: number) => {
      position.current = value;
      scene?.draw(value);
      setTime(value);
    },
    [scene],
  );
  useEffect(() => {
    const controller = new AbortController();
    let current: ReplayScene | undefined;
    void replayScene(page, controller.signal)
      .then((value) => {
        if (controller.signal.aborted) {
          void value.canvas.dispose();
          return;
        }
        current = value;
        value.resize(1280, 720);
        value.draw(0);
        host.current?.replaceChildren(value.canvas.getElement());
        setScene(value);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setMessage(t("Could not open this sheet for replay."));
      });
    return () => {
      controller.abort();
      exportController.current?.abort();
      void current?.canvas.dispose();
    };
  }, [page]);
  useEffect(() => {
    if (!scene || !playing) return;
    const start = performance.now(),
      offset = position.current;
    let frame = 0;
    function tick(now: number) {
      const next = Math.min(scene!.duration, offset + (now - start) * speed);
      seek(next);
      if (next < scene!.duration) frame = requestAnimationFrame(tick);
      else setPlaying(false);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [scene, playing, speed, seek]);
  async function saveVideo() {
    if (!scene || exportController.current) return;
    setPlaying(false);
    setExporting(true);
    setMessage("");
    const controller = new AbortController();
    exportController.current = controller;
    const before = position.current;
    try {
      const blob = await recordReplay(
        scene,
        height,
        speed,
        controller.signal,
        setTime,
      );
      if (!controller.signal.aborted)
        download(
          blob,
          `${page.name}.${blob.type.includes("mp4") ? "mp4" : "webm"}`,
        );
    } catch (error) {
      if (!controller.signal.aborted)
        setMessage(
          error instanceof Error
            ? error.message
            : t("Could not export the video."),
        );
    } finally {
      exportController.current = null;
      if (host.current) {
        scene.resize(1280, 720);
        seek(before);
        setExporting(false);
      }
    }
  }
  return (
    <CommandDialog id="replay-title" title={t("Sheet replay")} close={close}>
      <div
        className="replay-screen"
        ref={host}
        aria-label={t("Replay preview")}
      />
      <div className="replay-controls">
        <button
          className="secondary-button"
          disabled={!scene || exporting}
          onClick={() => {
            if (!scene) return;
            if (time >= scene.duration) seek(0);
            setPlaying(!playing);
          }}
        >
          {playing ? t("Pause") : t("Play")}
        </button>
        <label>
          {t("Speed")}{" "}
          <select
            value={speed}
            disabled={exporting}
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            {[0.5, 1, 2, 4].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>
        <span>
          {clock(time)} / {clock(scene?.duration ?? 0)}
        </span>
      </div>
      <input
        type="range"
        aria-label={t("Replay position")}
        min={0}
        max={scene?.duration ?? 1}
        value={Math.round(time)}
        disabled={!scene || exporting}
        onChange={(e) => {
          setPlaying(false);
          seek(Number(e.target.value));
        }}
      />
      <div className="replay-controls">
        <label>
          {t("Video resolution")}{" "}
          <select
            value={height}
            disabled={exporting}
            onChange={(e) => setHeight(Number(e.target.value) as 720 | 1080)}
          >
            <option value={720}>720p</option>
            <option value={1080}>1080p</option>
          </select>
        </label>
        {exporting ? (
          <button
            className="secondary-button"
            onClick={() => exportController.current?.abort()}
          >
            {t("Cancel export")}
          </button>
        ) : (
          <button
            className="primary-button"
            disabled={!scene || !supported}
            onClick={() => void saveVideo()}
          >
            {t("Export video")}
          </button>
        )}
      </div>
      {exporting && (
        <progress
          aria-label={t("Video export progress")}
          value={time}
          max={scene?.duration}
        />
      )}
      {(!supported || message) && (
        <p role="status">
          {message || t("Video recording is unavailable in this browser.")}
        </p>
      )}
    </CommandDialog>
  );
}
