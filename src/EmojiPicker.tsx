import { splitBookName, withEmoji } from "./bookEmoji";
import { Icon } from "./icons";
import { t } from "./i18n";

const choices = [
  ..."📐🧮🧪🧬🔭🌍📜💻🎨🎵📚📖📝📌💡🧠🎯⭐🏃🏠".matchAll(/./gu),
].map(([emoji]) => emoji);

export function BookIcon({ name }: { name: string }) {
  const { emoji } = splitBookName(name);
  return emoji ? (
    <span className="book-emoji" aria-hidden="true">
      {emoji}
    </span>
  ) : (
    <Icon name="page" size={18} />
  );
}

// Sits next to a name field and edits its text: pressing the current emoji
// takes it away, and any other one can be typed at the start of the name.
export function EmojiPicker({
  name,
  change,
}: {
  name: string;
  change: (name: string) => void;
}) {
  const typed = withEmoji(name, "");
  const current = name.slice(0, name.length - typed.length).trim();
  return (
    <div className="emoji-picker" role="group" aria-label={t("Emoji")}>
      {choices.map((emoji) => (
        <button
          key={emoji}
          type="button"
          aria-pressed={emoji === current}
          // A press leaves the keyboard, and the cursor, in the name field.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() =>
            change(withEmoji(name, emoji === current ? "" : emoji))
          }
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
