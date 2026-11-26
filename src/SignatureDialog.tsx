import { useEffect, useRef, useState, type PointerEvent } from "react";
import { strokePath, type InkPoint } from "./strokes";
import { t } from "./i18n";

export function SignatureDialog({
  close,
  save,
}: {
  close: () => void;
  save: (paths: string[]) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const gesture = useRef<{ id: number; points: InkPoint[] } | null>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const [preview, setPreview] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function point(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(
        0,
        Math.min(360, ((event.clientX - box.left) * 360) / box.width),
      ),
      y: Math.max(
        0,
        Math.min(140, ((event.clientY - box.top) * 140) / box.height),
      ),
      pressure: event.pressure || 0.5,
    };
  }

  function path(points: InkPoint[], done: boolean) {
    return strokePath(points, 3, 0.4, true, done);
  }

  return (
    <dialog
      ref={dialog}
      className="signature-dialog"
      aria-label={t("Draw signature")}
      onCancel={close}
    >
      <h2>{t("Draw signature")}</h2>
      <svg
        className="signature-pad"
        aria-label={t("Signature drawing area")}
        role="img"
        viewBox="0 0 360 140"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0 || saving) return;
          event.preventDefault();
          const points = [point(event)];
          gesture.current = { id: event.pointerId, points };
          event.currentTarget.setPointerCapture(event.pointerId);
          setPreview(path(points, false));
        }}
        onPointerMove={(event) => {
          if (gesture.current?.id !== event.pointerId) return;
          gesture.current.points.push(point(event));
          setPreview(path(gesture.current.points, false));
        }}
        onPointerUp={(event) => {
          if (gesture.current?.id !== event.pointerId) return;
          const points = [...gesture.current.points, point(event)];
          const stroke = path(points, true);
          gesture.current = null;
          setPreview("");
          if (stroke) setPaths((current) => [...current, stroke]);
        }}
        onPointerCancel={() => {
          gesture.current = null;
          setPreview("");
        }}
      >
        <line x1="16" x2="344" y1="108" y2="108" />
        {paths.map((d, index) => (
          <path d={d} key={index} />
        ))}
        {preview && <path d={preview} />}
      </svg>
      <div className="annotation-dialog-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={saving}
          onClick={() => setPaths([])}
        >
          {t("Clear")}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={saving}
          onClick={close}
        >
          {t("Cancel")}
        </button>
        <button
          type="button"
          className="primary-button"
          disabled={!paths.length || saving}
          onClick={async () => {
            setSaving(true);
            await save(paths);
            setSaving(false);
          }}
        >
          {t("Save signature")}
        </button>
      </div>
    </dialog>
  );
}
