---
version: 2
name: Drawit « Page blanche »
description: "A blank page and what you need to write on it. White, very light greys and black buttons; highlighter yellow (#f7f03c) is the only colour of the interface, and it marks the tool in use. One bar on the left holds the books and their sheets, one dock at the bottom holds six tools, and everything else waits behind the + button. One font, Figtree, ships with the app. The dark theme turns the page around — near-black ground, white buttons — and keeps the same highlighter; sheets stay white."

colors:
  ground: "#ffffff"
  side: "#f7f7f8"
  ink: "#1c1c1f"
  muted: "#62626b"
  line: "#e6e6ea"
  control-line: "#8a8a94"
  surface: "#ffffff"
  surface-raised: "#f4f4f6"
  surface-selected: "#e9e9ed"
  button: "#1c1c1f"
  button-hover: "#3a3a40"
  on-button: "#ffffff"
  highlight: "#f7f03c"
  highlight-hover: "#efe20e"
  on-highlight: "#1c1c1f"
  danger: "#b3261e"
  dark-ground: "#18181b"
  dark-surface: "#1f1f23"
  dark-ink: "#f1f1f4"
  dark-muted: "#a9a9b4"
  dark-line: "#313137"
  dark-surface-selected: "#36363c"
  dark-button: "#f1f1f4"
  dark-on-button: "#1c1c1f"
  dark-danger: "#ff9d94"

typography:
  title:
    fontFamily: "Figtree Variable"
    fontWeight: 800
    letterSpacing: "-0.025em"
    use: "Home title: 34px, 28px on a phone"
  ui:
    fontFamily: "Figtree Variable"
    fontWeight: "400–650"
    use: "Everything else: 13–15px, buttons 14px at 650"
  small:
    fontFamily: "Figtree Variable"
    fontSize: "12px"
    use: "Section titles, save status, shortcuts"

rounded:
  default: 8px
  float: 13px

elevation:
  float: "0 0 0 1px {colors.line}, 0 8px 24px rgb(28 28 31 / 12%)"
---

## Overview

A student opens Drawit to solve an exercise, so the sheet comes first and the interface steps back. The look is that of a blank page: white, a few greys, black for what can be pressed.

One rule keeps it simple: **each thing has one place**. A new feature goes in the sidebar or behind the **+** button, never in one more button on screen.

The tokens live in `src/appearance.css`. Components read them; no component hard-codes a palette colour.

## Colors

- **Black `{colors.button}`** is for the main action of a view and for the **+** of the dock. In the dark theme it becomes white.
- **Highlighter `{colors.highlight}`** marks the tool in use, and nothing else. What is written on it is always `{colors.on-highlight}`, in both themes.
- **Grey `{colors.surface-selected}`** marks a place (the open sheet, the current page), an open menu or a chosen option.
- **Hover** is a veil of 6% ink over the surface below. It is the quietest state and never replaces a selected one.
- **Red `{colors.danger}`** is for deleting and for errors.
- **Paper is white in both themes**, and so is everything shown on it: hints, thumbnails, the stroke preview.
- **Selection handles on the sheet stay blue** (`#526fde`): in black they would pass for part of the drawing. So does the frame of a crop, which lies on paper too. Links in a text are blue and underlined, as a reader expects.

## Typography

Figtree sets everything, at 13 to 15px. Numbers that change in place use tabular figures. Keyboard keys appear next to their action, and never on a touch screen.

On the sheet, a text is in the font of the device or in Luciole, for people with low vision (`src/sheetFont.ts`). An object keeps its font, whatever the choice of the device that opens it.

## Layout

- **Sidebar**, 248px, on every page: search, home, the favorite books, the other books, settings. The open book lists its sheets; when it holds exercises, a second tab lists them and counts those that are done. Projects appear once there are two of them, and the trash once it holds a book. It folds away, and Drawit remembers it. Up to 900px wide it is a drawer that closes once something is picked.
- **Header**, 52px: book / sheet, each renamed by pressing its name, then the save status; on the right, the page count and the zoom, undo and redo, **Export** and **…**.
- **Export menu**: where the device can share files, **Download** or **Share** comes first and applies to every line below.
- **… menu**: the view of the sheet (zoom, grid, alignment, size of new sheets), then presentation, full screen and help.
- **Dock**, bottom centre: select, pencil, highlighter, eraser, shapes, text; the ink in use, which opens its settings; the **+**. It floats over the sheet, and **Reset view** keeps the whole sheet above it.
- **+ menu**: what can be inserted, the other tools, the sheet templates, the papers. A tool taken from it stays in the dock while it is in use. The **/** key opens the same menu at the pointer.
- **Search**, one window for everything: commands, books, sheets and the words written in every book. A found sheet shows the words around the match, then its book and its name in grey.
- **Tool settings**: a card on the right, and the sheet narrows to make room for it.
- **Left-handed mode**: the sidebar moves to the right and the tool settings to the left. Nothing else moves.
- **Interface size**: 100, 125 or 150 %, in the settings. The interface grows with CSS `zoom`; the sheet and what lies on it do not. Every width given here is one of the interface: at 150 %, a screen of 1050px is laid out like one of 700px.
- **Wider text spacing**: the measures of WCAG 1.4.12 on every text of the interface, never on the sheet (`src/app-settings.css`). A text that no longer fits goes to the next line instead of being cut.
- **Phone** (up to 700px): the dock fills the width with 44px targets, the page count and zoom float above it, and the settings become a low card between the two.

## Components

- **Book**: a pale card with its last sheet on it; a second sheet peeks out when the book has several. The sheet brings the colour.
- **Emoji**: a book's icon is the emoji its name starts with, picked under the name field or typed. Without one, a plain page icon.
- **Quiet actions**: rename, delete, reorder appear when a book or a sheet is pointed at or focused. A touch screen always shows them.
- **Dock tooltip**: after 350ms under the pointer, at once on keyboard focus. It is the only tooltip of a dock button.
- **Floating boxes** (dock, menus, cards) have `{rounded.float}` corners and `{elevation.float}`. Nothing else casts a shadow.
- **Selection bar**: 18px under the selection, or above it near the bottom of the screen. It leaves while something moves or is typed, and after a tap that ticks a box or shows an answer. A locked object only offers **Unlock**. Its choices open away from the selection, and it stays in place while its buttons move something.
- **Instrument** (ruler, set square, compass): see-through on the paper, light in both themes, with round handles. Its bar, at the top of the sheet, holds its measures, **Draw** and a way to put it away. A red dot marks the point it turns around.
- **Progress**: a black line and black circles, never green: a done exercise is not a success message.
- **Toast**: black, 13px, its action in white.
- **Notice**: a small card at the top right, for an update, a backup that stopped or the news. It shows one thing at a time, with one action and a way to ignore it, and never covers an open menu.

## Presentation page

`fr/` and `en/`, styled by `site/site.css`, take the colours and the typeface of the app, always in the light theme.

- **The demonstration** is the one thing that stands out: a problem set in Times, as teachers print them, and the exercise picked there, open in Drawit. Its blue frame is that of the import.
- **The gallery** shows the first sheet of three books, each on its own paper, on top of the sheets under it. A click opens the book in Drawit (`../?example=maths-fr`). Each one leaves something to do.
- **Seyès paper** lies under one title only, which sits on its lines. Text to read stays on a plain ground.
- **Every picture of Drawit is a real one**, taken by `npm run captures`, never a drawing of the interface.
- **The two languages** keep the same structure: `tests/showcase.test.mjs` checks it.
- **Say what is missing** as plainly as what works: no signature on Windows, little use on tablets, no trial with a screen reader.

## Do's and Don'ts

### Do

- Keep an empty sheet under twenty visible controls, rows of books and sheets aside: `tests/e2e/layout.spec.mjs` counts them.
- Check WCAG 2.2 AA in both themes: `npm run test:e2e` runs axe-core.
- Give every action a keyboard path and a touch path, without precise dragging: a drag always has its equivalent in clicks (WCAG 2.2).
- Say in words what the canvas shows: an object with a new meaning gets its line in the list of the sheet (`src/sheetItems.ts`), which only shows while the keyboard is in it.
- Give every target at least 24px, and what lies between two targets counts: `tests/e2e/accessibility.spec.mjs` checks the menus and the dialogs.
- Measure the screen in pixels of the interface, whatever its size: in the styles, `var(--vw)`, `var(--dvh)` and `:where([data-under~="700"])` instead of `vw`, `dvh` and a width media query; in the code, `boxOf`, `pointerOf` and `interfaceSize` (`src/mobileLayout.ts`).
- Respect `prefers-reduced-motion` for every movement.
- Under the high contrast of Windows, backgrounds and shadows go away. A state, an edge or a colour that only they show needs its line in `src/contrast.css`; paper and samples of colour keep their own colours.

### Don't

- Don't use the highlighter for a place, a link, an error or a decoration.
- Don't add a colour to tell things apart: use an emoji, a name or a position. Only a listing on the sheet has its own colours (`src/codeHighlight.ts`).
- Don't load fonts from a CDN: Drawit works offline, and the single-file version embeds them.
