import { useSyncExternalStore } from "react";

const mobileQuery = "(max-width: 700px)";
// Below this width a sidebar would leave the sheet too little room.
const narrowQuery = "(max-width: 900px)";
export const isMobile = () => matchMedia(mobileQuery).matches;

function subscriber(media: string) {
  return (update: () => void) => {
    const query = matchMedia(media);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  };
}
const subscribeMobile = subscriber(mobileQuery);
const subscribeNarrow = subscriber(narrowQuery);

export function useMobileLayout() {
  return useSyncExternalStore(subscribeMobile, isMobile);
}

export function useNarrow() {
  return useSyncExternalStore(
    subscribeNarrow,
    () => matchMedia(narrowQuery).matches,
  );
}
