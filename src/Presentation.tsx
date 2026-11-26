import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { eventShortcut, shortcutFor, type Bindings } from "./commands";
import type { DrawingPage } from "./project";
import { postponeStoragePrompt } from "./storageStatus";
import { sheetScene } from "./sheetScene";
import { attachPresentationSurface } from "./presentationSurface";
import { inkLifetime, type PresentationTool } from "./presentationGestures";
import { localRead, localWrite } from "./useAppearance";
import { Icon } from "./icons";
import { t } from "./i18n";

function Slide({ page }: { page: DrawingPage }) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = host.current!;
    const controller = new AbortController();
    let current: Awaited<ReturnType<typeof sheetScene>> | undefined;
    function render() {
      if (!current) return;
      const { width, height } = current.bounds;
      const density = Math.min(2, devicePixelRatio);
      const scale = Math.min(
        (element.clientWidth * density) / width,
        (element.clientHeight * density) / height,
        4096 / width,
        4096 / height,
      );
      current.resize(
        Math.max(1, Math.round(width * scale)),
        Math.max(1, Math.round(height * scale)),
      );
      current.canvas.renderAll();
    }
    const resize = new ResizeObserver(render);
    resize.observe(element);
    void sheetScene(page, controller.signal)
      .then((scene) => {
        if (controller.signal.aborted) {
          void scene.canvas.dispose();
          return;
        }
        current = scene;
        render();
        element.replaceChildren(scene.canvas.getElement());
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      resize.disconnect();
      void current?.canvas.dispose();
    };
  }, [page]);
  return (
    <div
      className="presentation-sheet"
      ref={host}
      role="img"
      aria-label={page.name}
    >
      {failed && <span>{t("Could not display this sheet.")}</span>}
    </div>
  );
}

function PointerSurface({
  tool,
  seconds,
  navigate,
}: {
  tool: PresentationTool;
  seconds: number;
  navigate: (direction: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const options = useRef({ tool, seconds });
  const surface = useRef<
    ReturnType<typeof attachPresentationSurface> | undefined
  >(undefined);
  useLayoutEffect(() => {
    options.current = { tool, seconds };
    surface.current?.resetLaser();
  }, [tool, seconds]);
  useEffect(() => {
    const attached = attachPresentationSurface(
      canvas.current!,
      () => options.current,
      navigate,
    );
    surface.current = attached;
    return () => {
      attached.dispose();
      surface.current = undefined;
    };
  }, [navigate]);
  return (
    <canvas
      ref={canvas}
      className="presentation-pointer"
      aria-label={t("Presentation pointer surface")}
      data-tool={tool}
    />
  );
}

export function Presentation({
  pages,
  initial,
  bindings,
  close,
}: {
  pages: DrawingPage[];
  initial: number;
  bindings: Bindings;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(initial);
  const [tool, setTool] = useState<PresentationTool>("laser");
  const [controls, setControls] = useState(false);
  const [seconds, setSeconds] = useState(() =>
    inkLifetime(Number(localRead("drawit.inkLifetime"))),
  );
  const navigate = useCallback(
    (delta: number) =>
      setIndex((i) => Math.max(0, Math.min(pages.length - 1, i + delta))),
    [pages.length],
  );
  useLayoutEffect(() => {
    const node = dialog.current!;
    const root = stage.current!;
    const wasFull = !!document.fullscreenElement;
    const resumeStorage = postponeStoragePrompt();
    let mounted = true;
    function exitNative() {
      if (!wasFull && document.fullscreenElement === root)
        return document.exitFullscreen().catch(() => {});
    }
    function changed() {
      if (!document.fullscreenElement) close();
    }
    document.addEventListener("fullscreenchange", changed);
    node.showModal();
    root.focus();
    if (!wasFull && root.requestFullscreen)
      void root
        .requestFullscreen()
        .then(() => {
          if (!mounted) exitNative();
        })
        .catch(() => {});
    return () => {
      mounted = false;
      document.removeEventListener("fullscreenchange", changed);
      node.close();
      void Promise.resolve(exitNative()).finally(resumeStorage);
    };
  }, [close]);
  const page = pages[index];
  return (
    <dialog
      className="presentation"
      aria-label={t("Presentation")}
      tabIndex={-1}
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        const key = eventShortcut(e.nativeEvent);
        if (key === "Escape") close();
        else if (e.target instanceof HTMLSelectElement) return;
        else if (key === "ArrowRight" || key === "PageDown") navigate(1);
        else if (key === "ArrowLeft" || key === "PageUp") navigate(-1);
        else if (key && key === shortcutFor(bindings, "presentation-laser"))
          setTool("laser");
        else if (key && key === shortcutFor(bindings, "presentation-ink"))
          setTool("ink");
        else return;
        e.preventDefault();
        e.stopPropagation();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <div ref={stage} className="presentation-stage" tabIndex={-1}>
        <Slide key={page.id} page={page} />
        <PointerSurface
          key={`pointer-${page.id}`}
          {...{ tool, seconds, navigate }}
        />
        <div className="presentation-controls">
          <button
            aria-label={t("Presentation controls")}
            aria-expanded={controls}
            onClick={() => setControls((v) => !v)}
          >
            <Icon name="more" />
          </button>
          {controls && (
            <div className="presentation-options">
              <div className="presentation-navigation">
                <button
                  aria-label={t("Previous slide")}
                  disabled={!index}
                  onClick={() => navigate(-1)}
                >
                  <Icon name="left" />
                </button>
                <span>
                  {index + 1} / {pages.length} · {page.name}
                </span>
                <button
                  aria-label={t("Next slide")}
                  disabled={index === pages.length - 1}
                  onClick={() => navigate(1)}
                >
                  <Icon name="right" />
                </button>
              </div>
              <button
                aria-pressed={tool === "laser"}
                onClick={() => setTool("laser")}
              >
                {t("Laser pointer")}
              </button>
              <button
                aria-pressed={tool === "ink"}
                onClick={() => setTool("ink")}
              >
                {t("Temporary ink")}
              </button>
              <label>
                {t("Ink lifetime")}{" "}
                <select
                  value={seconds}
                  onChange={(e) => {
                    const value = inkLifetime(Number(e.target.value));
                    setSeconds(value);
                    localWrite("drawit.inkLifetime", String(value));
                  }}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option value={n} key={n}>
                      {n} s
                    </option>
                  ))}
                </select>
              </label>
              <button onClick={close}>{t("Exit presentation")}</button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
