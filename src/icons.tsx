import type { CSSProperties } from "react";

const paths = {
  books:
    "M3.5 5.5A2 2 0 0 1 5.5 3.5h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-14Zm9 0a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-14ZM6 8h4m5 0h3M6 17h4m5 0h3",
  panelClose:
    "M3.5 5.5A2 2 0 0 1 5.5 3.5h13a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-13ZM9 3.5v17m7-11-2.5 2.5L16 14.5",
  panelOpen:
    "M3.5 5.5A2 2 0 0 1 5.5 3.5h13a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-13ZM9 3.5v17m4.5-11L16 12l-2.5 2.5",
  import: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  marker: "M8.5 3.5h7L18 6v7l-6 7-6-7V6l2.5-2.5ZM6 9h12m-8.5 11h5",
  table: "M3 4h18v16H3V4Zm0 5h18M9 4v16m6-16v16M3 15h18",
  cursor: "M4.5 3.5 19 12.2l-6.5 1.2-2.9 6.8-5.1-16.7Z",
  hand: "M8 12V6a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v7-5a2 2 0 0 1 4 0v10c0 5-3 8-7 8h-1c-3 0-4-2-6-4l-4-5a2 2 0 0 1 3-3l3 3",
  pencil:
    "m14.8 5.2 4 4M4.5 19.5l4.4-.9L20 7.5a2.1 2.1 0 0 0-3-3L5.9 15.6l-1.4 3.9Z M3.5 21h17",
  rectangle:
    "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z",
  circle: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  text: "M4 6V4h16v2M12 4v16m-4 0h8",
  eraser:
    "m14.5 4 5.5 5.5a2 2 0 0 1 0 2.8l-7.7 7.7H7.7L4 16.3a2 2 0 0 1 0-2.8L11.7 4a2 2 0 0 1 2.8 0ZM8.8 9l6.2 6.2M13 20h7.5",
  image:
    "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm-2 14 5-5 4 4 4-6 5 7M7 7h.01",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  chevron: "m8 10 4 4 4-4",
  left: "m14 6-6 6 6 6",
  right: "m10 6 6 6-6 6",
  undo: "M9 5 4 10l5 5M4 10h11a5 5 0 0 1 0 10",
  redo: "m15 5 5 5-5 5m5-5H9a5 5 0 0 0 0 10",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  expand: "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5",
  collapse: "M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5",
  check: "m5 12 4 4L19 6",
  layers: "m12 3 10 5-10 5L2 8l10-5ZM2 12l10 5 10-5M2 16l10 5 10-5",
  page: "M14 2H5v20h14V7l-5-5Zm0 0v6h5",
  grid: "M4 4h16v16H4V4Zm8 0v16M4 12h16",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  copy: "M9 9h12v12H9V9Zm7-4V2H2v14h3",
  eye: "M2 12S6 5 12 5s10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  eyeOff:
    "m3 3 18 18M10 5h2c6 0 10 7 10 7a24 24 0 0 1-4 4M6 6a24 24 0 0 0-4 6s4 7 10 7c2 0 4-1 5-2",
  arrowUp: "M12 20V4m-6 6 6-6 6 6",
  arrowDown: "M12 4v16m-6-6 6 6 6-6",
  fit: "M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M8 8h8v8H8V8Z",
  help: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 8a3 3 0 0 1 6 1c0 2-3 2-3 5m0 3h.01",
  folder: "M3 5h6l2 2h10v13H3V5Z",
  close: "m6 6 12 12M6 18 18 6",
  spark: "m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z",
  lock: "M5 10h14v11H5V10Zm3 0V6a4 4 0 0 1 8 0v4",
};

export type IconName = keyof typeof paths;
function IllustratedIcon({
  name,
  size,
  style,
}: {
  name: "pencil" | "eraser";
  size: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      style={style}
    >
      {name === "pencil" ? (
        <g transform="rotate(45 24 24)">
          <rect
            x="2.5"
            y="16"
            width="10"
            height="16"
            rx="4.5"
            fill="#f18aa7"
            stroke="#bf5575"
            strokeWidth="1.2"
          />
          <path d="M4.5 18h6v3h-6Z" fill="#ffd0da" opacity=".7" />
          <path
            d="M11 15.5h5.5v17H11Z"
            fill="#8fa7bc"
            stroke="#5c7188"
            strokeWidth="1"
          />
          <path d="M12.2 17v14m2-14v14" stroke="#d4e2e9" strokeWidth=".8" />
          <path
            d="M16.5 16h21v16h-21Z"
            fill="#f4b627"
            stroke="#bd7e12"
            strokeWidth="1"
          />
          <path d="M18 18h17v4H18Z" fill="#ffd957" opacity=".8" />
          <path d="M18 29h17v2H18Z" fill="#ce8a18" opacity=".6" />
          <path
            d="M37.5 16 46 24l-8.5 8Z"
            fill="#f2d5a3"
            stroke="#b78d62"
            strokeWidth="1"
          />
          <path d="m42.5 20.7 4 3.3-4 3.3Z" fill="#26324b" />
        </g>
      ) : (
        <g transform="rotate(-24 24 24)">
          <path
            d="M6 13h19v22H9a5 5 0 0 1-5-5V18a5 5 0 0 1 2-5Z"
            fill="#72a9ed"
            stroke="#4478c9"
            strokeWidth="1.2"
          />
          <path
            d="M25 13h14a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H25Z"
            fill="#f48caf"
            stroke="#c95e8b"
            strokeWidth="1.2"
          />
          <path
            d="M6 16h17v6H5v-3a5 5 0 0 1 1-3Z"
            fill="#a7d0ff"
            opacity=".8"
          />
          <path d="M27 16h12a3 3 0 0 1 3 3v3H27Z" fill="#ffc1d4" opacity=".7" />
          <path d="M5 28h38v4H5Z" fill="#f5f8ff" opacity=".9" />
          <path d="M25 13v22" stroke="#ffffff" strokeWidth="1.5" opacity=".7" />
        </g>
      )}
    </svg>
  );
}
export function Icon({
  name,
  size = 20,
  style,
}: {
  name: IconName;
  size?: number;
  style?: CSSProperties;
}) {
  if (name === "pencil" || name === "eraser")
    return <IllustratedIcon name={name} size={size} style={style} />;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
