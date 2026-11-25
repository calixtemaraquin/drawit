# Design notes

## Interface

The Library lists books directly until a second project exists. Book covers show the last edited sheet. Older books use their active sheet until they record an edit. A project cover uses its most recently modified book. Previews use the sheet thumbnail renderer, including the PDF background. The empty Library and studio read their five shortcut hints from the current key bindings.

The Library groups navigation and projects in a desktop sidebar. The mobile header retains the command palette and Settings, with a breadcrumb inside projects. The studio and Library share a slate palette, blue accents, and system-ui at 400, 600 and 700. The brand mark is a folded D. Buttons use Lucide line icons at 18 or 20 px. The desktop tool rail becomes a bottom bar at 700 px. Drawing tools stay in reach while related tools share a menu.

## Sheet and viewport

Fabric owns the drawing objects and viewport transform. New free sheets default to 1600 × 1000 on desktop and 1000 × 1600 on mobile. The sheet panel also offers A4. The initial mobile view fits the width with a minimum zoom of 50%. Free sheets use a continuous white workspace. Grid lines, guides, search results and the presentation pointer also live outside the artwork. Replay and exports render from the sheet data.

React contexts separate tools, selection, sheets, books, history, exports and the viewport. A viewport change updates the canvas and zoom readout without refreshing the tool rail. Undo stores object operations per sheet.

## Files and storage

IndexedDB stores the library index, books and background Blobs. An editable book embeds the files it references, including original PDFs. The service worker caches the application files. Settings reads usage and persistence from the browser.

PDF.js renders page backgrounds and extracts text on demand. PDF export copies each available original page and maps annotations back through its page transform. Paths and supported text stay vector. Objects with unsupported glyphs or effects can use a transparent image. Free sheets and older PDF sheets without an original use the flattened PDF export.

## Interface comparisons

Each image shows the same view before and after the finishing pass. The Library contains two books with different drawings.

| View    | Desktop, light                      | Desktop, dark                      | 390 px, light                      | 390 px, dark                      |
| ------- | ----------------------------------- | ---------------------------------- | ---------------------------------- | --------------------------------- |
| Library | [Compare](ui/home-1280-light.png)   | [Compare](ui/home-1280-dark.png)   | [Compare](ui/home-390-light.png)   | [Compare](ui/home-390-dark.png)   |
| Studio  | [Compare](ui/studio-1280-light.png) | [Compare](ui/studio-1280-dark.png) | [Compare](ui/studio-390-light.png) | [Compare](ui/studio-390-dark.png) |
