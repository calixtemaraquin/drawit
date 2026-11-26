# Drawit

Drawit is a local drawing and PDF annotation app. Your browser saves each book on this device. Use **Export → Editable Drawit book** to keep a backup or move it to another browser.

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. For a release build, run `npm run build`. Serve `dist/` over HTTPS or localhost to install the offline web app. To use a single file, open `dist/Drawit.html` directly.

## Work with a book

Choose **New sheet** to draw or **Import a file** to open a PDF, an image, or a saved `.drawit.json` book. A PDF with several pages opens a page picker: type a range such as `3-5, 8`, or click pages (Shift-click selects a run). You can import up to 30 pages at a time from a PDF of any length under 50 MB. Each page becomes a sheet, and Drawit opens the first one. Use **Sheets** in the editor to name, duplicate, or reorder them.

The Library shows your books. To organize them into projects, open **Organize library** and create another project. Selecting a project with one book opens that book directly.

Open the command palette with **Ctrl+K** (⌘K on Mac) to find tools, sheets, or exports. Press **?** for the current shortcuts. **Settings** controls the theme, drawing timing, keyboard shortcuts, and local storage permission. Clearing browser data deletes the local library, including books in persistent storage.

Use `/clip` in the command palette to insert a region from a PDF sheet in the current book. Drawit renders the region again from the original PDF, so small text stays sharp. Select the clip and choose **Open clip source** to return to that region.

## Check a change

```sh
npm test
npx tsc -b
npm run lint
npm run format:check
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

See the [design notes and interface comparisons](docs/CONCEPTION.md).
