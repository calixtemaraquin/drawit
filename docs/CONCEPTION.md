# Drawit design notes

## Interface

The Library uses a project sidebar and a shelf of book covers. The editor uses a tool rail on desktop and a bottom tool bar on screens up to 700 px wide. Tool settings open on demand.

The editor uses white paper (`#ffffff`), a warm work area (`#f1eee7`), dark ink (`#26324b`), and green controls (`#365547`). The Library uses warm paper (`#f6f3ed`) and dark green controls (`#314d3e`). Controls use Avenir Next, Segoe UI, or the system sans serif. Georgia is used for Library headings, the empty editor heading, and parts of the sample sheet.

## Sheets and storage

A new free sheet uses a fixed landscape size (1600 × 1000) or A4 portrait (595 × 842). The selected size applies to new sheets during the session. Saved dimensions are stored with each sheet. Loading a legacy book normalizes free-sheet sizes, including deleted sheets, without scaling artwork. PDF sheets retain their original dimensions. Free-sheet exports include artwork beyond the sheet edges.

IndexedDB stores the project and book index, book contents, and recoverable deleted sheets. The same book normalization handles older IndexedDB entries and imported `.drawit.json` files. Book and sheet titles and drawing content are preserved.

## Tools and files

Fabric renders the canvas. Pencil previews use grouped pointer samples and update at most once per animation frame. The highlighter keeps its own color in local browser preferences. The partial eraser stores feathered paths in object coordinates. Whole stroke mode checks the visible ink before removing an object. Two-finger Pointer Events update the viewport around the midpoint and cancel the active drawing gesture. After the first pen event, touch input is reserved for two-finger navigation. Undo and redo keep up to 60 object operations per sheet. Only affected objects are restored. Ctrl+Z also restores a sheet immediately after deletion.

PDF.js and pdf-lib run locally. Each imported PDF page is rasterized as a locked sheet background. PDF export flattens artwork and annotations into images. Editable book files retain separate drawing objects.

## Rendering benchmark

Firefox, 1280 × 900 viewport, 500 visible synthetic pencil strokes of 72 pointer samples each. Frame time is the median of 80 calls to Fabric's renderer after warm-up. Undo time is the median of 20 Ctrl+Z actions through the first completed frame with the stroke removed. The save size is the UTF-8 JSON size of the single IndexedDB book record.

| Metric | Before stroke caching | After stroke caching |
| ------ | --------------------: | -------------------: |
| Frame  |                 39 ms |                19 ms |
| Undo   |               76.5 ms |              48.5 ms |
| Save   |       5,712,520 bytes |      5,712,520 bytes |

## PDF export verification

Pixel comparisons render the export at one pixel per displayed PDF unit and downsample Drawit's usual sheet render to the same size. A pixel counts as different when an RGB channel differs by more than 32. At most 1.8% may differ to allow for JPEG, font and antialiasing differences. The red annotation must also have at least 91% overlap by Dice score so a placement error cannot hide in the mostly white page.
