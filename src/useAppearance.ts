import { useEffect, useLayoutEffect, useState } from "react";

export type Theme = "light" | "dark" | "system";
export const themeKey = "drawit.theme";
const handKey = "drawit.hand";

export function localRead(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function localWrite(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function useAppearance() {
  const [theme, setTheme] = useState<Theme>(() => {
    const stored = localRead(themeKey);
    return stored === "light" || stored === "dark" ? stored : "system";
  });

  useLayoutEffect(() => {
    const preference = matchMedia("(prefers-color-scheme: dark)");
    const update = () => {
      document.documentElement.dataset.theme =
        theme === "system" ? (preference.matches ? "dark" : "light") : theme;
    };
    update();
    if (theme === "system") preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, [theme]);
  useEffect(() => localWrite(themeKey, theme), [theme]);

  const [leftHanded, setLeftHanded] = useState(
    () => localRead(handKey) === "left",
  );
  useLayoutEffect(() => {
    const hand = leftHanded ? "left" : "right";
    document.documentElement.dataset.hand = hand;
    localWrite(handKey, hand);
  }, [leftHanded]);

  return { theme, setTheme, leftHanded, setLeftHanded };
}
