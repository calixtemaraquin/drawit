import { useSyncExternalStore } from "react";

const mobileQuery = "(max-width: 700px)";
function subscribeMobile(update: () => void) {
  const query = matchMedia(mobileQuery);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}
export const isMobile = () => matchMedia(mobileQuery).matches;

export function useMobileLayout() {
  return useSyncExternalStore(subscribeMobile, isMobile);
}
