import { useCallback, useEffect, useRef, useState } from "react";
import { useNarrow } from "./mobileLayout";
import { localRead, localWrite } from "./useAppearance";

const storageKey = "drawit.sidebar";

// Beside the page on a wide screen, where folding it is remembered; a drawer
// over the page on a narrow one, closed until it is asked for.
export function useSidebar() {
  const narrow = useNarrow();
  const [folded, setFolded] = useState(
    () => localRead(storageKey) === "folded",
  );
  const [pulled, setPulled] = useState(false);
  const drawer = narrow && pulled;
  const opener = useRef<Element | null>(null);

  const fold = useCallback(
    (value: boolean) => {
      if (narrow) return setPulled(!value);
      setFolded(value);
      localWrite(storageKey, value ? "folded" : "open");
    },
    [narrow],
  );
  const show = useCallback(() => {
    opener.current = document.activeElement;
    fold(false);
  }, [fold]);
  const hide = useCallback(() => fold(true), [fold]);
  // Tells whether there was a drawer to close.
  const picked = useCallback(() => {
    setPulled(false);
    return drawer;
  }, [drawer]);

  // The keyboard follows the drawer in, then goes back where it was.
  useEffect(() => {
    if (!drawer) return;
    document.querySelector<HTMLElement>(".sidebar button")?.focus();
    return () => {
      const button = opener.current;
      requestAnimationFrame(() => {
        if (button instanceof HTMLElement && button.isConnected) button.focus();
      });
    };
  }, [drawer]);

  return { open: narrow ? pulled : !folded, drawer, show, hide, picked };
}
