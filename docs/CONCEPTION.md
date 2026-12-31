# Design notes

## Interface

The home page lists books directly until a second project exists. A book's card shows its last edited sheet. Older books use their active sheet until they record an edit. A project's card uses its most recently modified book. Previews use the sheet thumbnail renderer, including the PDF background.

The sidebar (`src/Sidebar.tsx`) is the same on every page: Search (the command palette), Home, the books, Settings. The open book lists its sheets, with their order, names and thumbnails. Drawing must stay fluid, so the thumbnail of the open sheet is only redrawn when the pointer comes to the list or another sheet opens. Up to 900 px wide, the sidebar is a drawer.

A favorite book moves to the top of the sidebar and leaves its usual list, so each book has one place. The Contents tab (`src/BookPanel.tsx`, `src/outline.ts`) appears when the book has a PDF page, an exercise picture or a typed title such as `Exercise 1`. It reads the PDFs with the detector of the import and only when it is opened. Progress is not stored: a checkbox belongs to the last title above it on its sheet, and an exercise is done when all its boxes are ticked. An exercise made of numbered questions is not counted, its questions are.

The dock (`src/StudioTools.tsx`) holds six tools, the ink in use and the **+** menu, which has every other tool. The **…** menu (`src/StudioMoreMenu.tsx`) holds the view settings. An empty sheet reads its five shortcut hints from the current key bindings.

The selection bar (`src/SelectionBar.tsx`) follows the box that `useDrawingTools` computes on each selection change. The `locked` property of an object is read in `configure()`, by the eraser and by every command that changes the selection. A hidden answer (`createMask`) is a group of an outline and a cover, and a tap changes the `visible` property of the cover, like the tick of a checkbox.

Templates (`src/templates.ts`) are loaded when one is chosen and write ordinary objects in a new sheet, scaled to its short side. A link is a `link` key in the style of each letter (`src/textLinks.ts`), so it follows the words when the text is edited. It holds the id of a sheet or a book. In a PDF, its words are printed like the others.

A book's emoji is the one its name starts with (`src/bookEmoji.ts`). It is part of the name, so exports, copies and older versions of Drawit keep it.

The interface follows the « Page blanche » direction described in [DESIGN.md](../DESIGN.md): white, light greys, black buttons, and highlighter yellow for the tool in use. Figtree Variable sets all the text. It ships with the app, so it also works offline and in `Drawit.html`. The brand mark is a folded D. Buttons use Lucide line icons at 18 or 20 px.

## Equations and paper

Equations load MathJax on first use. TeX becomes SVG with one path per glyph, which Fabric groups into vector paths. The group keeps its TeX source and size, so a double-click reopens the editor. A sheet that contains an equation uses the vector PDF export. The preview is an image, so links in TeX cannot run.

Paper is a property of free sheets, not an object. `src/paper.ts` turns it into vector strokes, with the long side of a sheet standing for 297 mm. The canvas draws them as the sheet background, so previews, PNG, SVG and PDF exports include the paper without storing it in the drawing.

## Code, instruments and reading aloud

`src/codeHighlight.ts` cuts a listing into comments, strings, numbers, keywords and calls with one regular expression per language. That is enough to read an exercise, and it avoids a library many times larger. The inserted group is a frame and one monospace text whose letters carry their color, and it stores its source and language. The PDF export draws each run of letters in its own color, so any text that only changes color stays text.

The instruments (`src/geometry.ts`, `src/GeometryTools.tsx`) are drawn over the canvas and never saved. While one is open, `InkBrush` asks it for the edge nearest to the start of a stroke, within 12 px on the screen, and then puts every point of the stroke on that edge. Between two points of a circle it adds those of the arc, because a quick hand leaves few of them.

Reading aloud (`src/useSpeech.ts`) uses the speech synthesis of the browser. Voices whose `localService` is false are ignored: they send the text to a server. The language comes from the most common words of the text. On Linux, the desktop app starts Chromium with `enable-speech-dispatcher`, without which it finds no voice.

## Solids, surfaces and text recognition

`src/solids.ts` builds each solid as vertices and faces. An edge is hidden when no face next to it faces the viewer, which gives the textbook dashes in cavalier perspective (45°, ratio 0.5) and in a free orthographic view. Cylinders and cones use 72 facets and draw only their outline generators. Vertex names sit in the widest free angle between edges. Surfaces `z = f(x, y)` are drawn back to front with shaded cells; `src/mathExpression.ts` parses the formula without evaluating code. The inserted group stores its settings, so a double-click reopens the dialog.

`src/exerciseDetection.ts` looks for a keyword such as `Exercise 1`, then for a number that stands out by its size or font, then for a plain list `1.`, `2.`, `3.` whose numbers share a left edge. The list needs three items. It only wins when it holds every heading found before it, so sub-questions and numbered code stay inside their exercise.

A frame moved by hand (`src/ExerciseFrame.tsx`, `src/CropFrame.tsx`) replaces the region of its page, and nothing else: the crop still trims the white around the ink. The words kept with the picture are read again from the lines of the page, so the search and the reading aloud follow the frame. It lasts as long as the import window.

The exercise offered to newcomers (`src/sampleBook.ts`) is a small PDF made on the spot, in the language of the interface. It goes through the same detection and cropping as an imported file.

Text recognition uses tesseract.js with the French LSTM model, which also reads printed English, loaded only when someone reads a scan. The worker, the 3.8 MB engine and the model are served by Drawit itself and stay out of the offline precache. Recognized lines feed the same exercise detection as PDF text.

## Language

The interface follows the browser language: French when the first preferred language is French, English otherwise. **Settings → Language** overrides it and reloads the app after saving. The code passes English text to `t()` from `src/i18n.ts`, and `src/locales/fr.ts` maps it to French. A unit test checks that every text has a translation with the same placeholders, and that French uses no-break spaces before double punctuation. Default names such as `Sheet 1` and `Untitled book` follow the language in use when they are created.

## Sheet and viewport

Fabric owns the drawing objects and viewport transform. New free sheets default to 1600 × 1000 on desktop and 1000 × 1600 on mobile. The **…** menu also offers A4. On desktop, a sheet first opens close up, at actual size from its top; zooming out or **Reset view** (0) shows the whole sheet. The initial mobile view fits the width with a minimum zoom of 50%. Each sheet then keeps its own view. Free sheets use a continuous white workspace. Grid lines, guides, search results and the presentation pointer also live outside the artwork. Replay and exports render from the sheet data.

React contexts separate tools, selection, sheets, books, history, exports and the viewport. A viewport change updates the canvas and zoom readout without refreshing the dock. Undo stores object operations per sheet.

## Files and storage

IndexedDB stores the library index, books and background Blobs. An editable book embeds the files it references, including original PDFs. The service worker caches the application files. Settings reads usage and persistence from the browser.

Deleting a book moves its record from `project:<id>` to `trash:<id>` and lists it under `trash`, in one transaction. An older version of Drawit ignores these keys. Its PDFs and images stay until the book is deleted for good, by hand or at the first start after 30 days.

The search (`src/bookSearch.ts`) reads the saved books one after the other, the last edited first, and shows results as they come. It keeps their texts in memory until a save changes the book. The lines of a PDF are read once and stored next to the file under `<file>#text`; they leave with it. An imported exercise is a picture, so its words are kept in its `statement` property.

The backup folder (`src/backup.ts`) uses the File System Access API, which Firefox and Safari do not have. The `backup` key keeps the folder handle and, for each book, its file name and the revision it holds; a copy starts five seconds after the last change and writes only the books whose revision moved. The name is noted before the file is written, and the browser swaps the file in once it is complete, so a copy cut short loses nothing. The books go out in pieces of about 1 MB: building the text of a book with a 25 MB PDF in one go froze the page for two seconds, and now takes under a tenth of one. The desktop app answers the permission check itself (`electron/main.js`), otherwise Electron forgets the folder at each start.

PDF.js renders page backgrounds and extracts text on demand. PDF export copies each available original page and maps annotations back through its page transform. Paths and supported text stay vector. Objects with unsupported glyphs or effects can use a transparent image. Free sheets and older PDF sheets without an original use the flattened PDF export.

## Interface captures

The library holds three books: an exercise taken from a PDF with pencil strokes and a highlight, handwritten notes, and an empty book.

| View   | Desktop, light                   | Desktop, dark                   | 390 px, light                   | 390 px, dark                   |
| ------ | -------------------------------- | ------------------------------- | ------------------------------- | ------------------------------ |
| Home   | [Open](ui/home-1280-light.png)   | [Open](ui/home-1280-dark.png)   | [Open](ui/home-390-light.png)   | [Open](ui/home-390-dark.png)   |
| Studio | [Open](ui/studio-1280-light.png) | [Open](ui/studio-1280-dark.png) | [Open](ui/studio-390-light.png) | [Open](ui/studio-390-dark.png) |

The [exercise picker in French](ui/import-exercises-fr.png) shows a generated worksheet with three exercises, one of them on two pages.
