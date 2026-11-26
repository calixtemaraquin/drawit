import { useEffect, useRef, useState } from "react";
import { supportsWebWorker } from "./storageStatus";
import { t } from "./i18n";

function activate(worker: ServiceWorker) {
  return new Promise<boolean>((resolve) => {
    const finish = (ok: boolean) => {
      clearTimeout(timeout);
      worker.removeEventListener("statechange", changed);
      resolve(ok);
    };
    const changed = () => {
      if (worker.state === "activated") finish(true);
      if (worker.state === "redundant") finish(false);
    };
    const timeout = setTimeout(() => finish(false), 20000);
    worker.addEventListener("statechange", changed);
    changed();
    if (worker.state !== "activated" && worker.state !== "redundant")
      worker.postMessage("activate");
  });
}

export function usePwa({
  canReload,
  flush,
  lock,
  notify,
}: {
  canReload: () => boolean;
  flush: () => Promise<boolean>;
  lock: () => () => void;
  notify: (message: string) => void;
}) {
  const [waiting, setWaiting] = useState<ServiceWorker>();
  const [applying, setApplying] = useState(false);
  const requested = useRef(false);

  useEffect(() => {
    if (
      !import.meta.env.PROD ||
      import.meta.env.MODE === "standalone" ||
      !supportsWebWorker(location.protocol, isSecureContext) ||
      !navigator.serviceWorker
    )
      return;
    const teardown = new AbortController();
    const { signal } = teardown;

    void navigator.serviceWorker
      .register(new URL("service-worker.js", document.baseURI), {
        updateViaCache: "none",
      })
      .then((registration) => {
        if (signal.aborted) return;
        const refresh = () => setWaiting(registration.waiting ?? undefined);
        function watchInstall() {
          registration.installing?.addEventListener("statechange", refresh, {
            signal,
          });
          refresh();
        }
        function check() {
          if (document.visibilityState === "visible")
            void registration.update().catch(() => {});
        }
        watchInstall();
        registration.addEventListener("updatefound", watchInstall, { signal });
        navigator.serviceWorker.addEventListener("controllerchange", refresh, {
          signal,
        });
        document.addEventListener("visibilitychange", check, { signal });
        window.addEventListener("online", check, { signal });
      })
      .catch(() => {});
    return () => teardown.abort();
  }, []);

  async function reload() {
    if (!waiting || requested.current) return;
    if (!canReload()) {
      notify(t("Finish the current action before reloading."));
      return;
    }
    requested.current = true;
    setApplying(true);
    let unlock: (() => void) | undefined;
    let reloading = false;
    try {
      if (!(await flush())) return;
      if (!canReload()) {
        notify(t("Finish the current action before reloading."));
        return;
      }
      unlock = lock();
      if (!(await activate(waiting))) {
        notify(t("Could not apply the update. Try again."));
        return;
      }
      location.reload();
      reloading = true;
    } catch {
      notify(t("Could not apply the update. Try again."));
    } finally {
      if (!reloading) {
        unlock?.();
        requested.current = false;
        setApplying(false);
      }
    }
  }

  return { available: !!waiting || applying, applying, reload };
}
