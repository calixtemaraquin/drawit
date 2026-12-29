import { useSyncExternalStore } from "react";
import { localRead, localWrite } from "./useAppearance";

export const SIZES = [1, 1.25, 1.5];
const sizeKey = "drawit.size";
let size = 1;
// How many pixels of the screen make one of the interface. On the sheet, a
// pixel stays a pixel.
export const interfaceSize = () => size;
// Firefox before 126 has no zoom.
export const canResize = () => CSS.supports("zoom", "1");

// Widths of the interface: at 150 %, a screen of 1050 is laid out like 700.
const WIDTHS = [320, 520, 640, 700, 900, 1100];
const under = (width: number) =>
  matchMedia(`(max-width: ${width * size}px)`).matches;
export const isMobile = () => under(700);
// Below this width a sidebar would leave the sheet too little room.
const isNarrow = () => under(900);

const touch = "(pointer: coarse)";
// What the styles have instead of media queries, which ignore the size.
function layOut() {
  const widths: (number | string)[] = WIDTHS.filter(under);
  if (matchMedia(touch).matches || isMobile()) widths.push("touch");
  document.documentElement.dataset.under = widths.join(" ");
}

export function setInterfaceSize(value: number) {
  size = value;
  document.documentElement.style.setProperty("--size", String(value));
  localWrite(sizeKey, String(value));
  dispatchEvent(new Event("resize"));
}

// Before the first render.
export function startLayout() {
  addEventListener("resize", layOut);
  matchMedia(touch).addEventListener("change", layOut);
  const stored = Number(localRead(sizeKey));
  setInterfaceSize(canResize() && SIZES.includes(stored) ? stored : 1);
}

function subscribe(update: () => void) {
  addEventListener("resize", update);
  return () => removeEventListener("resize", update);
}
export const useMobileLayout = () => useSyncExternalStore(subscribe, isMobile);
export const useNarrow = () => useSyncExternalStore(subscribe, isNarrow);
export const useInterfaceSize = () =>
  useSyncExternalStore(subscribe, interfaceSize);

// Where a part of the interface is, in its own pixels. Some browsers already
// say it in them: the page, as wide as the screen, tells which.
export function boxOf(node: Element) {
  const box = node.getBoundingClientRect();
  const page = document.documentElement.getBoundingClientRect().width;
  const scale = innerWidth / size / page;
  return new DOMRect(
    box.x * scale,
    box.y * scale,
    box.width * scale,
    box.height * scale,
  );
}
// And where a pointer is over it.
export const pointerOf = (event: { clientX: number; clientY: number }) => ({
  x: event.clientX / size,
  y: event.clientY / size,
});
