# Drawit design notes

## Interface

The Library uses a project sidebar and a shelf of book covers. The editor uses a tool rail on desktop and a bottom tool bar on screens up to 700 px wide. Tool settings open on demand.

The editor uses white paper (`#ffffff`), a warm work area (`#f1eee7`), dark ink (`#26324b`), and green controls (`#365547`). The Library uses warm paper (`#f6f3ed`) and dark green controls (`#314d3e`). Controls use Avenir Next, Segoe UI, or the system sans serif. Georgia is used for Library headings, the empty editor heading, and parts of the sample sheet.

## Sheets and storage

A new free sheet uses a fixed landscape size (1600 × 1000) or A4 portrait (595 × 842). The selected size applies to new sheets during the session. Saved dimensions are stored with each sheet. Loading a legacy book normalizes free-sheet sizes, including deleted sheets, without scaling artwork. PDF sheets retain their original dimensions. Free-sheet exports include artwork beyond the sheet edges.

IndexedDB stores the project and book index, book contents, and recoverable deleted sheets. The same book normalization handles older IndexedDB entries and imported `.drawit.json` files. Book and sheet titles and drawing content are preserved.

## Tools and files

Fabric renders the canvas. Pencil previews use grouped pointer samples and update at most once per animation frame. The highlighter keeps its own color in local browser preferences. The partial eraser stores masks in object coordinates. Undo and redo keep up to 60 object operations per sheet. Only affected objects are restored. Ctrl+Z also restores a sheet immediately after deletion.

PDF.js and pdf-lib run locally. Each imported PDF page is rasterized as a locked sheet background. PDF export flattens artwork and annotations into images. Editable book files retain separate drawing objects.
