import { Fragment, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";
import { interfaceSize } from "./mobileLayout";
import { t } from "./i18n";
import "./insert-menu.css";

export type InsertItem = {
  id: string;
  // The title above the items of one kind; a search drops the titles.
  group: string;
  label: string;
  icon: IconName;
  hint?: string;
  keywords?: string;
  run: () => void;
};

const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// A small menu opened with "/" at the pointer, like a slash command.
export function InsertMenu({
  at,
  above,
  typing,
  title = t("Insert"),
  search = t("Search what to insert"),
  items,
  close,
}: {
  at: { x: number; y: number };
  // Opened from a button: the menu sits above it, wherever things land.
  above?: { x: number; y: number };
  // Puts the cursor in the search field, ready to filter.
  typing: boolean;
  title?: string;
  search?: string;
  items: InsertItem[];
  // Given what was typed when nothing is picked.
  close: (typed?: string) => void;
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState(at);
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const matches = items.filter((item) => {
    const text = normalize(`${item.label} ${item.keywords ?? ""}`);
    return words.every((word) => text.includes(word));
  });
  const current = Math.min(active, matches.length - 1);
  const selected = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    selected.current?.scrollIntoView({ block: "nearest" });
  }, [query, current]);

  // Keep the menu on screen: flip above or left of the pointer when needed.
  useLayoutEffect(() => {
    const node = panel.current;
    if (!node) return;
    const { offsetWidth: width, offsetHeight: height } = node;
    const size = interfaceSize();
    const { x, y } = above ?? { x: at.x / size, y: at.y / size };
    setPosition({
      x: Math.max(8, Math.min(x, innerWidth / size - width - 8)),
      y:
        above || y + height + 8 > innerHeight / size
          ? Math.max(8, y - height)
          : y,
    });
  }, [above, at]);

  useLayoutEffect(() => {
    if (!typing) panel.current?.focus();
  }, [typing]);

  function run(item: InsertItem) {
    close();
    item.run();
  }

  return (
    <>
      <button
        type="button"
        className="insert-backdrop"
        aria-label={t("Close menu")}
        tabIndex={-1}
        onClick={() => close(query)}
      />
      <div
        ref={panel}
        className="insert-menu"
        role="dialog"
        tabIndex={-1}
        aria-label={title}
        style={{ left: position.x, top: position.y }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive(
              (current + step + matches.length) % Math.max(1, matches.length),
            );
          } else if (event.key === "Enter") {
            event.preventDefault();
            if (matches[current]) run(matches[current]);
            else close(query);
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            close(query);
          } else if (event.key === "Backspace" && !query) close(query);
        }}
      >
        <input
          autoFocus={typing}
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-activedescendant={
            matches[current] ? `${id}-${matches[current].id}` : undefined
          }
          aria-label={search}
          placeholder={`${title}…`}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
        />
        <ul id={`${id}-list`} role="listbox" aria-label={title}>
          {matches.map((item, index) => (
            <Fragment key={item.id}>
              {!words.length && item.group !== matches[index - 1]?.group && (
                <li className="insert-group" role="presentation">
                  {item.group}
                </li>
              )}
              <li
                ref={index === current ? selected : undefined}
                id={`${id}-${item.id}`}
                role="option"
                aria-selected={index === current}
                onPointerMove={() => setActive(index)}
                onClick={() => run(item)}
              >
                <Icon name={item.icon} size={18} />
                <span>{item.label}</span>
                {item.hint && <kbd>{item.hint}</kbd>}
              </li>
            </Fragment>
          ))}
          {!matches.length && (
            <li className="insert-empty" role="presentation">
              {t("Nothing by that name.")}
            </li>
          )}
        </ul>
      </div>
    </>
  );
}
