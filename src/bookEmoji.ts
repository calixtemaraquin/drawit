// The emoji of a book is the one its name starts with, so it follows the name
// into every copy, export and backup, and can simply be typed.
const lead =
  /^((?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic})(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*)\s*/u;

export function splitBookName(name: string) {
  const [match, emoji] = lead.exec(name) ?? ["", ""];
  const text = name.slice(match.length);
  return text ? { emoji, text } : { emoji: "", text: name };
}

export function withEmoji(name: string, emoji: string) {
  const text = name.replace(lead, "");
  return emoji ? `${emoji} ${text}` : text;
}
