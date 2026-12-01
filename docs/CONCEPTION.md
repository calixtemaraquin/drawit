# Design notes

## Interface

The Library lists books directly until a second project exists. Book covers show the last edited sheet. Older books use their active sheet until they record an edit. A project cover uses its most recently modified book. Previews use the sheet thumbnail renderer, including the PDF background. The empty Library and studio read their five shortcut hints from the current key bindings.

The Library sidebar holds Search (the command palette), Library and Settings, then a tree of projects. Each project expands to its books, so any book opens in one click. The mobile header keeps Search and Settings, with a breadcrumb inside projects. In the studio, the header reads Drawit › project › book when the library has several projects.

The interface follows the « Trousse » direction described in [DESIGN.md](../DESIGN.md): a student's pencil case. Ink blue `#1d2bd8` marks actions (primary buttons, focus, links), highlighter yellow `#f7f03c` marks the current tool, an ink-blue tint the current place in the sidebar, and every book is a school notebook in one of seven cover colours, picked from its id, with its last edited sheet clipped on the cover and a second sheet peeking out when the book has several. The library heading sits on Seyès lines with a red margin; the studio is a dotted mat (`#eceef5`) where white sheets, the tool rail and the footer pills float. The dark theme, « Ardoise », uses slate (`#10121a`, `#181b27`), chalk text and `#9ba7ff` for actions. Shadows appear only on floating layers, sheets and covers.

Figtree Variable sets the interface and Bricolage Grotesque Variable the headings. Both ship with the app, so they also work offline and in `Drawit.html`. The brand mark is a folded D. Buttons use Lucide line icons at 18 or 20 px. The desktop tool rail becomes a bottom bar at 700 px. Drawing tools stay in reach while related tools share a menu.

## Equations and paper

Equations load MathJax on first use. TeX becomes SVG with one path per glyph, which Fabric groups into vector paths. The group keeps its TeX source and size, so a double-click reopens the editor. A sheet that contains an equation uses the vector PDF export. The preview is an image, so links in TeX cannot run.

Paper is a property of free sheets, not an object. `src/paper.ts` turns it into vector strokes, with the long side of a sheet standing for 297 mm. The canvas draws them as the sheet background, so previews, PNG, SVG and PDF exports include the paper without storing it in the drawing.

## Solids, surfaces and text recognition

`src/solids.ts` builds each solid as vertices and faces. An edge is hidden when no face next to it faces the viewer, which gives the textbook dashes in cavalier perspective (45°, ratio 0.5) and in a free orthographic view. Cylinders and cones use 72 facets and draw only their outline generators. Vertex names sit in the widest free angle between edges. Surfaces `z = f(x, y)` are drawn back to front with shaded cells; `src/mathExpression.ts` parses the formula without evaluating code. The inserted group stores its settings, so a double-click reopens the dialog.

Text recognition uses tesseract.js with the French LSTM model, loaded only when someone reads a scan. The worker, the 3.8 MB engine and the model are served by Drawit itself and stay out of the offline precache. Recognized lines feed the same exercise detection as PDF text.

## Language

The interface follows the browser language: French when the first preferred language is French, English otherwise. **Settings → Language** overrides it and reloads the app after saving. The code passes English text to `t()` from `src/i18n.ts`, and `src/locales/fr.ts` maps it to French. A unit test checks that every text has a translation with the same placeholders, and that French uses no-break spaces before double punctuation. Default names such as `Sheet 1` and `Untitled book` follow the language in use when they are created.

## Sheet and viewport

Fabric owns the drawing objects and viewport transform. New free sheets default to 1600 × 1000 on desktop and 1000 × 1600 on mobile. The sheet panel also offers A4. On desktop, a sheet first opens close up, at actual size from its top; zooming out or **Reset view** (0) shows the whole sheet. The initial mobile view fits the width with a minimum zoom of 50%. Each sheet then keeps its own view. Free sheets use a continuous white workspace. Grid lines, guides, search results and the presentation pointer also live outside the artwork. Replay and exports render from the sheet data.

React contexts separate tools, selection, sheets, books, history, exports and the viewport. A viewport change updates the canvas and zoom readout without refreshing the tool rail. Undo stores object operations per sheet.

## Files and storage

IndexedDB stores the library index, books and background Blobs. An editable book embeds the files it references, including original PDFs. The service worker caches the application files. Settings reads usage and persistence from the browser.

PDF.js renders page backgrounds and extracts text on demand. PDF export copies each available original page and maps annotations back through its page transform. Paths and supported text stay vector. Objects with unsupported glyphs or effects can use a transparent image. Free sheets and older PDF sheets without an original use the flattened PDF export.

## Interface captures

The library holds three books: a course PDF with a pencil stroke and a highlight, handwritten notes, and an empty book.

| View    | Desktop, light                   | Desktop, dark                   | 390 px, light                   | 390 px, dark                   |
| ------- | -------------------------------- | ------------------------------- | ------------------------------- | ------------------------------ |
| Library | [Open](ui/home-1280-light.png)   | [Open](ui/home-1280-dark.png)   | [Open](ui/home-390-light.png)   | [Open](ui/home-390-dark.png)   |
| Studio  | [Open](ui/studio-1280-light.png) | [Open](ui/studio-1280-dark.png) | [Open](ui/studio-390-light.png) | [Open](ui/studio-390-dark.png) |

The [exercise picker in French](ui/import-exercises-fr.png) shows a generated worksheet with three exercises, one of them on two pages.
