# Guide

What each tool of Drawit does, and how to install it. To try it first, see the [README](../README.md).

## Work with a book

The bar on the left lists your books; the open book lists its sheets. Choose **New sheet** there to add one, and point at a sheet to drag it by its handle, or to open its menu: rename, duplicate, move up or down, delete. Press the name of the book or of the sheet at the top to rename it; a book can also take an emoji.

Six tools sit at the bottom. The dot next to them shows the ink in use and opens its settings. The **+** button has everything else.

The first time, **Try with an exercise** on the home page opens an exercise that is already started. The command palette (**Ctrl+K**) has it too.

Use **Import a file** on the home page, or **PDF, exercise or image** in the **+** menu, to open a PDF, an image, or a saved `.drawit.json` book. You can choose or drop several files at once: images join the open sheet, each PDF adds sheets, and Drawit names any file it could not add. A PDF with several pages opens a page picker: type a range such as `3-5, 8`, or click pages (Shift-click selects a run). You can import up to 30 pages at a time from a PDF of any length under 50 MB. Each page becomes a sheet, and Drawit opens the first one.

## Write maths and choose paper

Press **/** on a sheet to open the **+** menu at the pointer: a file, a table, an equation, a curve, a solid, code, a clip from a PDF, a link, a note, a checkbox, a hidden answer, a stamp, a signature, a ruler, a new sheet from a template, or a paper. Type to filter, then press Enter.

The templates are an exercise sheet, course notes, a study sheet and a week. Their lines are locked, so they stay in place while you write.

A bar appears next to what is selected: color, duplicate, forward, backward, move and align, lock, delete. Several objects align together, and a single one aligns with the sheet. A locked object no longer moves, changes or erases; select it and choose **Unlock**.

**Hide an answer** covers a part of the sheet. With the Select tool, a tap shows the answer and another hides it again. **Hide all answers** and **Show all answers**, in the same menu, act on the whole sheet. Exports show the sheet as it is, hidden answers included.

The settings of the **Text** tool choose the font of your texts: **Standard**, the font of the device, or **Luciole**, designed for people with low vision. The choice applies to the selected texts and tables, and Drawit remembers it for the next ones. PDF and SVG exports carry Luciole, so it shows on any device. A text with a letter that Luciole lacks, such as γ or ω, borrows it from the standard font and becomes an image in the PDF.

Type **@** in a text to link to another sheet of the book or to another book. Select the text to open its links from the bar.

**Ctrl+M** opens the equation editor. Type LaTeX such as `\frac{a}{b}` or use the symbol buttons; the preview updates as you type, and Enter inserts the equation. Double-click an equation to edit it. Equations stay vector paths when you export the book as a PDF.

**Shift+T** inserts a table. Point to a cell and press **C**, or double-click it with the Select tool to type on the sheet. Text wraps and shrinks to fit the cell. **Enter** saves, **Shift+Enter** adds a line, **Escape** cancels, and **Tab** or **Shift+Tab** saves and moves between cells.

**Solid or surface** (in the **/** menu or the command palette) draws a cube, rectangular box, square pyramid, triangular prism, tetrahedron, cylinder, cone or sphere with its hidden edges dashed, in cavalier perspective or in a free view you turn by dragging. Polyhedra can name their vertices (ABCDEFGH for a cube). It also draws surfaces such as `z = sin(x) * cos(y)`. Double-click a figure to change it; figures stay vector paths in PDF exports.

**Function curve** (same menus) draws `y = f(x)` with graduated axes, for example `x^2`, `1/x` or `sin(x)`. Choose the bounds of both axes; the line breaks at asymptotes and where the function is undefined.

**Code** inserts a listing with colors, for Python, C and C++, Java, JavaScript and TypeScript, OCaml, SQL, shell, HTML, French pseudocode or plain text, up to 6000 characters. Double-click it to change it. It stays text in PDF exports, in Courier.

**Ruler**, **Set square** and **Compass**, in the **+** menu, lie on the sheet without being part of it. A pencil or highlighter stroke that starts by their edge follows it. Drag an instrument to move it and use its round handle to turn it, or to open the compass. You can also click a handle, then click where it goes, or use the arrow keys, faster with **Shift**. The ruler and the set square turn around their red dot. You can also type the angle, the length or the radius, then choose **Draw**. The long side of a sheet stands for the 29.7 cm of an A4 page, like the papers.

**Read aloud**, in the same menu, reads what is selected. With nothing selected, it reads the statement of the sheet, an imported exercise or a PDF page, or else its texts from top to bottom, without the hidden answers. Drawit only uses the voices installed on the device, in French or in English, because the others send the text to a server.

Each free sheet can use plain, lined, squared (5 mm), Seyès, graph (mm) or dotted paper. Choose it from the **+** menu or in the command palette. Paper appears in previews and every export.

## Work without dragging

Nothing but freehand drawing needs a drag:

- **Shapes**: with a rectangle or an ellipse, a click adds one of a common size. With a line or an arrow, click both ends.
- **Selection**: the arrow keys move it by 1 px, or 10 with **Shift**. **Move and align**, in its bar, has buttons to move, turn and resize it. To select several objects, choose **One by one** in the settings of the Select tool, then click each of them.
- **View**: with the **Hand**, a click brings that point to the middle. Without a selection, the arrow keys move the view.
- **Guides**: add them by number in **Alignment settings**, once the rulers are shown. The arrow keys move the one that has the focus.

- **Objects**: press **Tab** from the sheet, or run **Show the objects of the sheet**, to list them from top to bottom. The arrow keys go through the list, **Enter** selects, **Shift+Enter** adds to the selection or takes away, and **Tab** goes on to the actions of the object.

A screen reader finds the same list next to the sheet, with the text of its PDF page: exercises with their statement, equations in LaTeX, tables with their cells, notes and boxes. Strokes drawn close together count as one drawing. What is behind a hidden answer is not read out.

**Tab** goes from one control to the next, the sheet included. Right after a click on the sheet, it hides the controls instead; press it again to bring them back.

## Import one exercise

When a PDF has exercise headings, such as `Exercice 1`, `Problème 2`, `Question 3` or numbered titles like `2. Entiers signés`, the picker opens on **Exercises**. Choose one or more exercises, then where to place each one:

- **Answer below** adds a portrait sheet with the statement at the top.
- **Answer beside** adds a landscape sheet with the statement on the left.
- **This sheet** inserts the statement as an image on the current sheet.

Drawit crops each statement to its content, leaves out running headers, footers and page numbers, and joins an exercise that continues on the next page. In `/clip`, **Exercises on this page** selects the area of an exercise for you. Drawit looks for headings in the first 80 pages while the picker is open. Without any heading, Drawit looks for a list `1.`, `2.`, `3.` whose numbers share the same left edge.

When a statement is cut too short or takes in too much, press the crop button at the end of its line, or **Tab** then **Enter** from its box. Drag the edges and corners of the blue frame: the larger view beside it shows what is kept. With the keyboard, **Tab** goes from edge to edge, the arrow keys move one by 0.5 % of the page and **Shift** + arrow by 5 %. **Adjust crop** takes the same measures as numbers. An exercise on several pages has one frame per page. **Restore the frame** goes back to what Drawit found. The selection in `/clip` has the same handles.

When it finds no exercise, Drawit says so and imports the pages. Choose **Select an area** in that message, then drag a rectangle around the exercise, or click two opposite corners: it goes on a sheet of its own.

For a scanned PDF without text, **Read the text (OCR)** recognizes the first 20 pages on this device and then lists their exercises. It reads printed French and English, not handwriting. Text recognition is not available in the single-file `Drawit.html`.

The home page shows your books. To sort them, choose **New project**: projects appear in the bar on the left once you have two. Selecting a project with one book opens that book directly.

Drawit is in French when your browser prefers French, and in English otherwise. Change it in **Settings → Language**.

**Settings → Interface size** makes the menus, the buttons and their texts larger, at 125 % or 150 %. The sheet keeps its own zoom, so what you write stays the same. In a browser on a computer, **Ctrl** and **+** enlarges everything, the sheet included. **Settings → Wider text spacing** spreads out the letters, words and lines of the interface, for an easier reading. What you write on the sheet does not move.

Drawit follows the high contrast of Windows (**Settings → Accessibility → Contrast themes**): menus, buttons and texts take the colours of your theme. The sheet stays white and your ink keeps its colours, on screen as in the exports.

Open the command palette with **Ctrl+K** (⌘K on Mac) to find tools, books, sheets, or exports. Before you type, it lists your other books, latest first, then the commands you ran last: **Ctrl+K** then **Enter** returns to the previous book. It also finds the words of every book: texts, notes, tables, equations, imported exercises and PDF pages, with or without their accents. A result opens its sheet at the right place. Press **?** for the current shortcuts. **Settings** controls the language, theme, interface size, text spacing, left-handed mode, drawing timing, keyboard shortcuts, and local storage permission. Clearing browser data deletes the local library, including books in persistent storage.

**Settings → Backup folder** protects against that, in Chrome, Edge and the desktop app. Drawit writes one `.drawit.json` file per book, a few seconds after each change, and says when it cannot. A renamed book renames its file, a deleted book leaves its copy, and a file Drawit did not make is never replaced. To get the books back, import the files, all at once if you like. Projects, favorites and the trash are not part of the copies. Chrome may ask for access to the folder again after a restart; choose **Allow on every visit** to be asked only once. A folder synced by a cloud service also gives you a copy elsewhere.

On a phone, a tablet or a computer that can share files, the **Export** menu offers **Download** or **Share**. A file the device refuses to share is downloaded instead.

The star of a book keeps it at the top of the sidebar. A deleted book stays in the **Trash** for 30 days. In a book with a PDF, imported exercises or typed titles such as `Exercise 1`, the **Contents** tab of the sidebar lists the exercises, opens each one and counts those that are done. An exercise is done when every checkbox under its title is ticked. Its circle in the list ticks them, or adds a ticked box next to the title.

Use **X** for checkboxes, **D** for stamps, **N** for notes, **Shift+S** for signatures, and **F** for solids and surfaces. The **…** menu has the zoom, the grid, alignment, the size of new sheets and the presentation. **G** toggles the grid, **+** and **−** zoom, and **Shift+←** / **Shift+→** adjust the eraser size.

Use `/clip` in the command palette to insert a region from a PDF sheet in the current book. Drawit renders the region again from the original PDF, so small text stays sharp. Select the clip and choose **Open clip source** to return to that region.

## Install Drawit

Each package gives Drawit a shortcut:

- **Windows**: `Drawit.Setup.<version>.exe` adds Drawit to the Start menu and the desktop. If Windows shows a blue warning, choose **More info**, then **Run anyway**.
- **macOS**, on a Mac with an Apple chip: open the `.dmg` and drag Drawit into Applications. The first time, macOS blocks it because Apple has not checked it: go to **System Settings → Privacy & Security** and choose **Open Anyway**.
- **Debian, Ubuntu**: `sudo apt install ./drawit_<version>_amd64.deb` adds Drawit to the applications menu.
- **Other Linux**: make the AppImage executable and move it to `~/Applications`, then add a launcher in `~/.local/share/applications/drawit.desktop` with `Exec=` pointing to it, `Icon=drawit` and `StartupWMClass=drawit`. AppImageLauncher or Gear Lever do this for you.
- **Browser**: once Drawit is served over HTTPS, Chrome and Edge offer **Install Drawit**; on a phone or tablet, use **Add to Home Screen**.

The desktop app keeps its own library, separate from the browser's. To move a book from one to the other, choose **Export → Editable Drawit book**, then import the file.
