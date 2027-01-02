# Drawit

Drawit is a free app for working through exercises. Import one from a PDF, answer it on the same sheet, then export the result. It works offline, in the browser or on the desktop, without an account.

I started it because Paint was not practical enough for my exercises.

**[Try Drawit in your browser](https://calixtemaraquin.github.io/drawit/)** · [See what it does](https://calixtemaraquin.github.io/drawit/en/) · [Download for Windows, macOS or Linux](https://github.com/calixtemaraquin/drawit/releases/latest)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/ui/readme.png" />
  <img src="docs/ui/readme.gif" alt="Importing a calculus exercise from a PDF, then answering it with an equation, a curve and a highlighter" />
</picture>

## What it does

- **Import one exercise.** Drawit finds the exercises in a PDF, by their titles or their numbers, and puts the one you choose on a sheet, with room for your answer. It can also read printed scans, in French and in English.
- **Write maths.** Add LaTeX equations, function curves, solids, tables and code. Equations, curves and solids stay sharp in PDF exports.
- **Draw.** Use a pencil, a highlighter, shapes, a ruler, a set square and a compass, on plain, lined, squared or graph paper.
- **Find your work.** Search the words of every book, PDF pages included. A deleted book stays in the trash for 30 days.
- **Keep it private.** Your books stay on your device. In Chrome, Edge and the desktop app, Drawit can also copy them to a folder you choose.

The interface is in English and French. The [guide](docs/GUIDE.md) explains every tool.

## Install it

The browser version needs no installation. Once the page has loaded, it works offline, and Chrome and Edge can add it to your apps with **Install Drawit**.

There is also a desktop app, still a preview. The [latest release](https://github.com/calixtemaraquin/drawit/releases/latest) has a package for each system:

- **Windows**: the `.exe` file. If Windows shows a blue warning, choose **More info**, then **Run anyway**.
- **macOS**, on a Mac with an Apple chip: the `.dmg` file. The first time, go to **System Settings → Privacy & Security** and choose **Open Anyway**.
- **Linux**: the `.deb` file for Debian and Ubuntu, the `.AppImage` file for the others.

Windows and macOS show these warnings because the packages do not carry a paid certificate. The [guide](docs/GUIDE.md#install-drawit) has the details.

## Run it locally

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. `npm run build` writes the web app to `dist/`, along with `dist/Drawit.html`, a single file you can open directly. To install the web app offline, serve `dist/` over HTTPS or localhost.

`npm run app` builds the desktop app and opens it in its own window. `npm run app:build` packages it for your system in `release/`. The **App** workflow on GitHub builds the Linux, Windows and macOS packages on a `v*` tag or on demand.

## Check a change

```sh
npm test
npm run lint
npm run format:check
npm run build
node scripts/check-bundle.mjs
npx playwright install chromium firefox webkit
npm run test:e2e
npm run test:desktop
```

The presentation page is in `fr/` and `en/`, with its style in `site/`. Its pictures are taken in Drawit itself, which also builds the example books in `public/examples/`: after a change that shows, run `npm run captures`.

## How it is built

Drawit is written in TypeScript with React. Fabric.js handles the drawing, PDF.js reads PDFs, pdf-lib writes them, MathJax renders equations, tesseract.js reads scans and Electron runs the desktop app. The [design notes](docs/CONCEPTION.md) explain the main choices.

## License

Drawit is under the [MIT license](LICENSE). Each build lists the licenses of its libraries in `licenses.md`, and `Drawit.html` carries the same list at its end. The [Luciole](https://www.luciole-vision.com) typeface, by Laurent Bourcellier and Jonathan Perez, is under [CC BY 4.0](src/fonts/LICENSE.md). The French text recognition data comes from [tessdata](https://github.com/naptha/tessdata).
