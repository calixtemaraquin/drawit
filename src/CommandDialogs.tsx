import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent,
} from "react";
import {
  definitions,
  eventShortcut,
  findCommands,
  paletteGroups,
  shortcutConflict,
  shortcutLabel,
  type Command,
} from "./commands";
import { plain } from "./contentSearch";
import { IconButton } from "./studioControls";
import { localRead, localWrite } from "./useAppearance";
import type { useBindings } from "./useCommands";
import { t } from "./i18n";

const recentKey = "drawit.recent-commands";

function recentCommands() {
  try {
    const ids: unknown = JSON.parse(localRead(recentKey) || "[]");
    return Array.isArray(ids)
      ? ids.filter((id): id is string => typeof id === "string").slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

export function CommandDialog({
  id,
  title,
  close,
  children,
  className,
}: {
  id: string;
  title: string;
  close: () => void;
  children: ReactNode;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    node.querySelector<HTMLElement>("input, textarea")?.focus();
    return () => node.close();
  }, []);
  return (
    <dialog
      className={className ? `command-dialog ${className}` : "command-dialog"}
      ref={dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="dialog-heading">
        <h2 id={id}>{title}</h2>
        <IconButton
          icon="close"
          label={t("Close {name}", { name: title.toLowerCase() })}
          onClick={close}
        />
      </div>
      {children}
    </dialog>
  );
}

function Label({ command: { label, found } }: { command: Command }) {
  const at = found ? label.indexOf(found) : -1;
  if (!found || at < 0) return <span>{label}</span>;
  return (
    <span>
      {label.slice(0, at)}
      <b>{found}</b>
      {label.slice(at + found.length)}
    </span>
  );
}

export function CommandPalette({
  commands,
  search,
  keys,
  close,
}: {
  commands: Command[];
  // Looks for words in every book and reports the sheets as they are found.
  search: (
    words: string,
    signal: AbortSignal,
    report: (sheets: Command[], reading: boolean) => void,
  ) => Promise<void>;
  keys: ReturnType<typeof useBindings>;
  close: () => void;
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [recent] = useState(recentCommands);
  const selected = useRef<HTMLLIElement>(null);
  const all = commands.filter(({ id }) => id !== "palette");
  const words = query.trim();
  const [sheets, setSheets] = useState<Command[]>([]);
  const [reading, setReading] = useState(false);
  const searchBooks = useEffectEvent((signal: AbortSignal) =>
    search(words, signal, (found, more) => {
      setSheets(found);
      setReading(more);
    }),
  );
  useEffect(() => {
    setReading(false);
    if (words.length < 2 || words.startsWith("/")) return setSheets([]);
    const controller = new AbortController();
    const timer = setTimeout(() => void searchBooks(controller.signal), 150);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [words]);
  const named = findCommands(all, query);
  // Names that hold the words come first, then the sheets that do. Names that
  // only share their letters can wait.
  const key = plain(words);
  const holds = ({ label }: Command) => plain(label).includes(key);
  const groups = !words
    ? paletteGroups(all, recent)
    : !sheets.length
      ? [{ label: "", commands: named }]
      : [
          {
            label: t("Commands, books and sheets"),
            commands: named.filter(holds),
          },
          { label: t("In your books"), commands: sheets },
          {
            label: t("Similar names"),
            commands: named.filter((command) => !holds(command)),
          },
        ].filter((group) => group.commands.length);
  const matches = groups.flatMap((group) => group.commands);
  // A lone group needs no title.
  const rows = groups.flatMap((group) => [
    ...(groups.length > 1 ? [group.label] : []),
    ...group.commands,
  ]);
  const active = Math.min(index, matches.length - 1);
  useLayoutEffect(() => {
    selected.current?.scrollIntoView({ block: "nearest" });
  }, [query, active]);
  function run(command: Command) {
    // Books and sheets already come first or belong to one book.
    if (!/^(book|project|sheet|found):/.test(command.id))
      localWrite(
        recentKey,
        JSON.stringify(
          [command.id, ...recent.filter((id) => id !== command.id)].slice(0, 5),
        ),
      );
    close();
    command.run();
  }
  function navigate(event: KeyboardEvent) {
    if (event.key === "Enter" && matches[active]) run(matches[active]);
    else if (event.key === "Home" && event.ctrlKey) setIndex(0);
    else if (event.key === "End" && event.ctrlKey)
      setIndex(Math.max(0, matches.length - 1));
    else if (event.key === "ArrowDown")
      setIndex((active + 1) % Math.max(1, matches.length));
    else if (event.key === "ArrowUp")
      setIndex(
        (active < 0 ? 0 : active - 1 + matches.length) %
          Math.max(1, matches.length),
      );
    else return;
    event.preventDefault();
  }
  return (
    <CommandDialog
      id="palette-title"
      title={t("Command palette")}
      close={close}
    >
      <input
        autoFocus
        role="combobox"
        aria-label={t("Search commands")}
        aria-expanded="true"
        aria-autocomplete="list"
        aria-controls="command-results"
        aria-activedescendant={
          active < 0 ? undefined : `command-result-${active}`
        }
        placeholder={t("Search a word, a book or a command…")}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setIndex(0);
        }}
        onKeyDown={navigate}
      />
      <ul
        className="command-results"
        id="command-results"
        role="listbox"
        aria-label={t("Commands")}
      >
        {rows.map((command) => {
          if (typeof command === "string")
            return (
              <li key={command} className="command-group" role="presentation">
                {command}
              </li>
            );
          const row = matches.indexOf(command);
          return (
            <li
              key={command.id}
              ref={row === active ? selected : undefined}
              id={`command-result-${row}`}
              className={command.found && "found-text"}
              role="option"
              aria-selected={row === active}
              onPointerMove={(event) => {
                if (event.pointerType === "mouse") setIndex(row);
              }}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => run(command)}
            >
              <Label command={command} />
              {keys.shortcut(command.id) ? (
                <kbd>{shortcutLabel(keys.shortcut(command.id))}</kbd>
              ) : (
                command.hint && <small>{command.hint}</small>
              )}
            </li>
          );
        })}
      </ul>
      {(reading || !matches.length) && (
        <p role="status">
          {reading ? t("Searching your books…") : t("No matching commands.")}
        </p>
      )}
    </CommandDialog>
  );
}

export function ShortcutSettings({
  keys,
  close,
}: {
  keys: ReturnType<typeof useBindings>;
  close: () => void;
}) {
  const [capture, setCapture] = useState<string>();
  const [message, setMessage] = useState("");
  function bind(id: string, key: string, reset = false) {
    const definition = definitions.find((item) => item.id === id)!;
    const defaults = reset
      ? [definition.key, definition.alternate].filter(Boolean)
      : [key];
    const collision = defaults.reduce<ReturnType<typeof shortcutConflict>>(
      (found, choice) =>
        found ||
        (choice ? shortcutConflict(keys.bindings, id, choice) : undefined),
      undefined,
    );
    if (collision) {
      setMessage(
        t("This shortcut is already assigned to {label}.", {
          label: collision.label,
        }),
      );
      return;
    }
    keys.setBindings((current) => {
      const next = { ...current };
      if (reset) delete next[id];
      else next[id] = key;
      return next;
    });
    setCapture(undefined);
    setMessage("");
  }
  return (
    <CommandDialog
      id="shortcut-title"
      title={t("Shortcut settings")}
      close={close}
    >
      <p>
        {t(
          "Choose an action, then press a key combination. Ctrl also works as ⌘ on Mac.",
        )}
      </p>
      {message && (
        <p className="shortcut-error" role="alert">
          {message}
        </p>
      )}
      <div className="shortcut-settings">
        {definitions.map(({ id, label, fixed }) => (
          <div className="shortcut-row" key={id}>
            <span>{label}</span>
            {fixed ? (
              <kbd>
                {shortcutLabel(keys.shortcut(id))} {t("· Reserved")}
              </kbd>
            ) : (
              <button
                type="button"
                className="secondary-button"
                aria-label={t("Change shortcut for {label}", { label: label })}
                aria-pressed={capture === id}
                onClick={() => {
                  setMessage("");
                  setCapture(id);
                }}
                onBlur={() =>
                  setCapture((current) =>
                    current === id ? undefined : current,
                  )
                }
                onKeyDown={(event) => {
                  if (capture !== id || event.key === "Tab") return;
                  event.stopPropagation();
                  event.preventDefault();
                  if (event.key === "Escape") {
                    setCapture(undefined);
                    setMessage("");
                    return;
                  }
                  const key = eventShortcut(event.nativeEvent);
                  if (key) bind(id, key);
                }}
              >
                {capture === id
                  ? t("Press keys…")
                  : shortcutLabel(keys.shortcut(id)) || t("Set shortcut")}
              </button>
            )}
            {!fixed && Object.hasOwn(keys.bindings, id) && (
              <button
                className="secondary-button"
                type="button"
                aria-label={t("Reset shortcut for {label}", { label: label })}
                onClick={() => bind(id, "", true)}
              >
                {t("Reset")}
              </button>
            )}
          </div>
        ))}
      </div>
      <button
        className="secondary-button"
        type="button"
        onClick={() => {
          keys.setBindings({});
          setCapture(undefined);
          setMessage("");
        }}
      >
        {t("Reset all shortcuts")}
      </button>
    </CommandDialog>
  );
}
