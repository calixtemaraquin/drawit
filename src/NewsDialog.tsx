import { CommandDialog } from "./CommandDialogs";
import { t } from "./i18n";

const NEWS = [
  {
    title: t("More exercises found"),
    text: t(
      "Plain numbers such as 1, 2, 3 are now enough. When nothing is found in a PDF, select the area of the exercise yourself.",
    ),
  },
  {
    title: t("A frame you can adjust"),
    text: t(
      "In the list of exercises, the crop button lets you drag the edges of a statement to keep more or less of it.",
    ),
  },
  {
    title: t("Clicks and keys instead of drags"),
    text: t(
      "Shapes, selections and the view no longer need a drag. From the sheet, Tab lists its objects.",
    ),
  },
  {
    title: t("Easier to read"),
    text: t(
      "Settings can enlarge the interface and space out its text. Your own texts can use Luciole, a font for low vision.",
    ),
  },
  {
    title: t("Ruler, set square and compass"),
    text: t(
      "They are behind the + button. A line that starts by their edge follows it.",
    ),
  },
  {
    title: t("Reading aloud"),
    text: t(
      "The + button reads a statement, or what is selected, with a voice installed on this device.",
    ),
  },
  {
    title: t("Colored code"),
    text: t(
      "Insert Python, C, Java, SQL and more from the + button. Double-click the code to change it.",
    ),
  },
  {
    title: t("Left-handed mode"),
    text: t(
      "In Settings, it puts the books on the right and the tool settings on the left.",
    ),
  },
  {
    title: t("A blank page"),
    text: t(
      "Your books are in the bar on the left, six tools at the bottom, and all the rest behind the + button.",
    ),
  },
  {
    title: t("Everything can be found"),
    text: t(
      "The search reads your texts, notes, tables, equations and PDFs. A deleted book stays in the trash for 30 days.",
    ),
  },
  {
    title: t("Exercises to tick off"),
    text: t(
      "The Contents tab lists the exercises of a book and counts those that are done.",
    ),
  },
  {
    title: t("Hidden answers"),
    text: t("Cover an answer from the + button, then tap it to check."),
  },
  {
    title: t("Templates and links"),
    text: t(
      "Start from a ready-made sheet, and type @ in a text to link to a sheet or a book.",
    ),
  },
  {
    title: t("Backup folder"),
    text: t(
      "In Chrome, Edge and the desktop app, Settings can copy every book to a folder.",
    ),
  },
  {
    title: t("Sharing"),
    text: t(
      "On a phone or a tablet, the Export menu sends a book or a sheet to another app.",
    ),
  },
];

export function NewsDialog({ close }: { close: () => void }) {
  return (
    <CommandDialog id="news-title" title={t("What’s new")} close={close}>
      <ul className="news-list">
        {NEWS.map(({ title, text }) => (
          <li key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </CommandDialog>
  );
}
