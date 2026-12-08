---
version: 1
name: Drawit « Trousse »
description: "A student's pencil case, made digital. Ballpoint ink blue (#1d2bd8) carries every action, highlighter yellow (#f7f03c) marks what is active, and each book is a brightly coloured school notebook with its last sheet clipped on the cover. The library is a Seyès page — violet ruled lines and a red margin under the title — and the studio is a dotted cutting mat where white sheets float. Headings use Bricolage Grotesque, the interface Figtree; both ship with the app. The dark theme, « Ardoise », is a slate board with chalk text and the same highlighters."

colors:
  ink: "#151933"
  muted: "#50546b"
  accent: "#1d2bd8"
  accent-hover: "#1520a6"
  on-accent: "#ffffff"
  highlight: "#f7f03c"
  highlight-hover: "#efe20e"
  on-highlight: "#151933"
  surface: "#ffffff"
  surface-raised: "#f3f4f9"
  surface-selected: "#e8eaff"
  line: "#e1e3ed"
  control-line: "#8a8ea6"
  desk: "#eceef5"
  desk-dot: "#cdd1e2"
  library-paper: "#f7f6f2"
  library-sidebar: "#f0eee7"
  seyes-line: "#cbc8ef"
  margin-red: "#ec5a6e"
  danger: "#c0213a"
  cover-1: "#2f55f5"
  cover-2: "#ef4f5b"
  cover-3: "#1faf7a"
  cover-4: "#f2b51d"
  cover-5: "#7c5cf2"
  cover-6: "#f57b31"
  cover-7: "#0f9aa8"
  dark-ground: "#10121a"
  dark-surface: "#181b27"
  dark-ink: "#eef0f8"
  dark-muted: "#a7acc4"
  dark-accent: "#9ba7ff"
  dark-on-accent: "#0c0f2c"

typography:
  display:
    fontFamily: "Bricolage Grotesque Variable"
    fontWeight: 800
    letterSpacing: "-0.03em"
    use: "Library title (34–48px), dialog titles (26px), wordmark (19–21px)"
  ui:
    fontFamily: "Figtree Variable"
    fontWeight: "400–700"
    use: "Everything else: 13–16px, buttons 13–14px at 650"
  keycap:
    fontFamily: "Figtree Variable"
    fontWeight: 600
    fontSize: "12px"

rounded:
  small: 8px
  default: 12px
  large: 18px
  sheet: 14px
  pill: 9999px

elevation:
  float: "0 1px 2px rgb(21 25 51 / 7%), 0 12px 32px rgb(21 25 51 / 13%)"
  sheet: "0 0 0 1px rgb(21 25 51 / 7%), 0 2px 4px rgb(21 25 51 / 5%), 0 18px 40px rgb(21 25 51 / 12%)"
  cover: "inset 12px 0 0 rgb(0 0 0 / 16%), 0 12px 26px rgb(21 25 51 / 16%)"
---

## Overview

Drawit is where students solve their exercises, so its interface borrows from the objects already on their desk: a ballpoint pen, highlighters, Seyès paper and colourful notebooks. The chrome stays white and quiet so the sheet keeps the attention; colour appears where it means something — an action (ink blue), the current state (highlighter yellow) or a book's identity (its cover).

The tokens live in `src/appearance.css`. Components read them; no component hard-codes a palette colour.

## Colors

- **Ink blue `{colors.accent}`** is the only action colour: primary buttons, links, focus rings, selected rows, section headings in help. It is never used for large backgrounds.
- **Highlighter `{colors.highlight}`** marks the current tool in the rail and the action in a notification. The current place in the library sidebar uses a quiet ink-blue tint (`{colors.surface-selected}`) instead, which stays readable on hover. Text and icons on it always use `{colors.on-highlight}`, in both themes. Its edges are cut on a slant (`linear-gradient(100deg, transparent …)`) to read as a highlighter stroke, and it swipes in from the left when a tool is picked. Hovering a highlighted control adds a second pass of ink (`{colors.highlight-hover}`, the highlighter multiplied over itself): the stroke never disappears under the pointer.
- **Covers `{colors.cover-1}`…`{colors.cover-7}`**: a book's colour comes from a hash of its id, so it never changes. Covers carry no text except the white « No sheets yet » label.
- **Desk and paper**: the studio ground `{colors.desk}` is dotted every 18px with `{colors.desk-dot}`; sheets are always white, in both themes. The library ground is warm paper `{colors.library-paper}`.
- **Ardoise (dark)**: slate `{colors.dark-ground}`, chalk `{colors.dark-ink}`, a lighter ink `{colors.dark-accent}` with dark text on buttons. Highlighter and covers do not change.

## Typography

- Bricolage Grotesque at 800 for headings, tight tracking. Never below 19px.
- Figtree for all interface text: 13px for labels and sentences, 12px only for keycaps and secondary values (counts, units, colour codes), 14px for lists and labels in dialogs. Numbers that change in place use tabular figures.
- Shortcuts are drawn as keycaps: one `<kbd>` per key, 26px tall, a 2px bottom border.

## Layout

- Library: a 248px sidebar, then a content column up to 1112px wide whose gutter (`--gutter`) also places the red Seyès margin 16px before the title.
- Studio: the tool rail floats on the desk at the left, and the tool settings float beside it as a second card; the sheet fills the workspace with 14px corners; the footer controls float as three pills (history, sheets, view).
- Help shows shortcuts in balanced columns, one section per theme; the dialog scrolls, the columns do not.

## States

Every control reads in four steps: rest, hover, selected, selected under the pointer. Hover is the quietest (`{colors.surface-raised}`), and it never replaces a selected cue.

- **Current tool**: the highlighter stroke; on hover, its second pass.
- **Chosen option** (a preset, a stroke size, an annotation tool in its menu, a toggle that is on such as the grid): the ink tint `{colors.surface-selected}` with ink-blue icon or border, kept under the pointer.
- **Open menu**: the ink tint on the button that opened it. The highlighter stays on the current tool only.
- **Selected swatch**: a 2px ink-blue ring; every swatch has a faint ring so white and near-black stay visible in both themes.
- **Library rows and buttons**: hover is a veil of 8% ink over the surface it sits on (`--library-hover`, `--library-sidebar-hover`), so it shows on the sidebar as well as on paper and never looks like a selection. The current place keeps its ink tint under the pointer.
- **Tabs** (PDF import): the current tab has an ink-blue underline; hover darkens the label and draws a grey underline.

## Elevation & Depth

Floating chrome (rail, menus, dialogs, footer pills) uses `{elevation.float}` over a 1px `{colors.line}` ring. Sheets use `{elevation.sheet}`. Covers use `{elevation.cover}`, whose inset band draws the spine. Dark mode deepens the same shadows rather than adding glows.

## Shapes

Buttons, footer groups, search fields and notifications are pills. Tool buttons have 10px corners, dialogs and the rail `{rounded.large}`, sheets `{rounded.sheet}`. Covers are notebooks: 8px at the spine, 16px at the open edge.

## Components

- **Primary button**: ink pill, white text, 36–38px tall. One per view.
- **Secondary button**: white pill, 1px `{colors.line}` border.
- **Active tool**: highlighter stroke behind the icon.
- **Rail tooltip**: the only tooltip of a rail button (no native `title`). It appears after 350 ms under the pointer and at once on keyboard focus, with the shortcut as a keycap.
- **Tool settings**: a white card beside the rail (`{rounded.large}`, the rail's ring and shadow). The stroke preview sits on white paper in both themes, since sheets are white.
- **Pen presets**: one row per preset — the pen tip (a dot as wide as the stroke, a slanted chisel for highlighters), its name and its number key. One tap applies it; on a phone the row shrinks to 40px pen tips.
- **Current place in the sidebar**: ink-blue tint, ink-blue icon, label at 650.
- **Sidebar section title**: 12px muted label; its `+` adds an item to the section (a project).
- **Recents**: once a project holds several books, the library opens on the four books edited last, across projects: small cover, name, project and time ago. One click resumes the book.
- **Command palette**: with nothing typed it opens on where you were — the other books, latest first with their time ago, then the five commands run last, then every command, each group under a 12px title. Typing searches commands, books and sheets together and drops the titles.
- **Quiet actions**: rename and delete on a cover appear when the cover is pointed at or focused; a device with a touch screen always shows them.
- **Dates**: time ago ("3 hours ago", "yesterday") for a month, then a plain date.
- **Book**: coloured cover, white last sheet on it (a second sheet peeks out when the book has several), name in Figtree 700 below. Hover lifts and tilts the cover by 0.6°; reduced motion keeps it still.
- **Toast**: ink rounded rectangle, 13px text, its action in highlighter yellow. Hovering the action runs the highlighter over it: ink text on yellow.

## Do's and Don'ts

### Do

- Keep sheets white and let the content carry the colour.
- Use the highlighter for state, ink blue for action, covers for identity — one meaning per colour.
- Check contrast at WCAG AA in both themes (`npm run test:e2e` runs axe-core in light and dark).
- Respect `prefers-reduced-motion` for every movement.

### Don't

- Don't put text on a cover colour, or ink-blue text on the highlighter.
- Don't introduce gradients other than the highlighter edges and the Seyès lines.
- Don't use the highlighter for errors or warnings; errors use `{colors.danger}`.
- Don't load fonts from a CDN: Drawit works offline, and the single-file version embeds them.

Inspired by the playful-but-precise vocabulary of whiteboard and launcher tools in the awesome-design-md collection (sticky-note tints, pill actions, keycaps); colours, fonts and motifs are Drawit's own.
