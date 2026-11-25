# Drawit

Drawit is a local drawing and annotation app built with React, TypeScript, Fabric.js, and Vite. The Library organizes your work into projects, books, and sheets.

## Run Drawit

Use Node.js 20.19+ or 22.12+ and npm.

```sh
npm install
npm run dev
```

Run the project checks and build:

```sh
npm test
npx tsc -b
npm run format:check
npm run build
```

The build produces a web app in `dist/` and a standalone `dist/Drawit.html`. Open the standalone file directly in a browser. The drawing tools and PDF engine are bundled for offline use.

## Library and drawing

Choose **New project**, then **New book**. Select a cover to open its book. Use **Project books** in the editor to return to the book list. You can rename projects, books, and sheets, delete books after confirmation, and delete empty projects.

Use **Sheets** to switch or rename sheets and pick a size for new sheets. The default is 1600 × 1000. A4 portrait uses 595 × 842. A sheet keeps its assigned size when you reopen it. Older free sheets use the landscape format unless they already match A4. Drawings keep their coordinates, and PDF sheets keep their original dimensions.

**Show tool settings** opens controls for the active tool. On phones, the tools sit in a bottom bar and the settings open above it. The highlighter starts at yellow, uses 30% opacity, and remembers its own color on this device. The pencil uses stylus pressure when available and offers adjustable smoothing. **Shape assist** can straighten pencil lines and rectangles. Select a table and choose **Edit cells** to enter values.

Pinch with two fingers to zoom or move both fingers together to pan. A second finger cancels any unfinished drawing gesture. Once Drawit detects a pen, fingers can still pan and zoom together. Use the pen tip to draw and hold its eraser button to erase temporarily.

The eraser applies changes when you release it. In **Eraser mode**, **Partial** softens the cut edges and keeps masks attached when objects move or resize. **Whole stroke** removes any touched object. One undo restores all changes from that gesture. The background of a PDF sheet stays locked.

## Import and export

- **Import** accepts PDFs (up to 30 MB and 30 pages), images (up to 15 MB), and `.drawit.json` books (up to 100 MB). Unlock password-protected PDFs before importing.
- Each PDF page becomes a sheet with a locked image background. The original PDF is kept once per file and is included in editable book exports. Images imported separately become movable objects on the current sheet. Drawit files open as new books in the current project.
- On PDF sheets, use **Text select** (S) to select and copy text. The highlighter’s **Snap to text** option marks whole lines. Use Ctrl+F to find text across the book.
- **Sheet replay and video**, in Export, plays the current sheet and records it locally at 720p or 1080p. Playback speed also applies to the video. Turn off **Record drawing timing** in Settings to create untimed objects. These appear at the end of a replay.
- **Export** downloads a book as a PDF, the current sheet as a PNG, or an editable `.drawit.json` book. PDF export copies original pages when available and adds annotations on top. Older PDF sheets and free sheets export as images. Free-sheet exports expand when needed to include artwork beyond the sheet edges.

Press **P** to present the book. Switch between the laser (**Q**) and temporary ink (**N**). Use the arrow keys, Page Up/Down, or a horizontal swipe to turn sheets. With ink selected, start a swipe at either screen edge. The controls in the lower left change the ink lifetime or exit the presentation. Escape returns to editing.

## Shortcuts

| Action                                    | Shortcut              |
| ----------------------------------------- | --------------------- |
| Pencil / Eraser / Highlighter             | B / E / M             |
| Select / Pan                              | V / H                 |
| Rectangle / Ellipse / Text                | R / O / T             |
| Resize eraser                             | [ / ]                 |
| Undo / Redo                               | Ctrl Z / Ctrl Shift Z |
| New sheet                                 | Ctrl Enter            |
| Previous / Next sheet                     | Alt ↑ / Alt ↓         |
| Delete sheet                              | Ctrl Shift Backspace  |
| Restore the sheet just deleted            | Ctrl Z                |
| Pan / Zoom                                | Space + drag / Scroll |
| Reset view / Toggle tools from the canvas | 0 / Tab               |
| Duplicate selection / Download book       | Ctrl D / Ctrl S       |
| Help                                      | ?                     |

On Mac, use ⌘ in place of Ctrl. Double-click text to edit it.

## Local storage

Projects, books, sheets, PDF backgrounds, and recoverable deleted sheets are saved in IndexedDB for this browser and app address. Undo history keeps up to 60 steps per sheet during the current session. Clearing browser data removes the local library. Export an editable book to keep a separate copy.

See [Design notes](docs/CONCEPTION.md) for implementation details.

Run the browser tests with `npx playwright install chromium firefox webkit` and `npm run test:e2e`.
