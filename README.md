# Addressed

Beautifully addressed envelopes and labels, in minutes. Bring your mailing list, see exactly how everything will look, and download one PDF that's ready to print.

**Your addresses never leave your device.** There's no account, no server and no tracking, and it works offline after your first visit.

![The Addressed workspace: a mailing list on the left, a large preview of an A7 envelope addressed in blue script, format and style settings on the right, and a Download PDF button below](docs/images/envelope.jpg)

- **Bring any list:** paste from a spreadsheet, open a CSV file, or paste addresses as they are. Fix, search or skip anyone.
- **Print on what you have:** A7, A6, A2 and #10 envelopes, your own size, or Avery 5160/8160 labels, including sheets that are partly used.
- **Make it yours:** eight fonts or your own, with your choice of size, alignment and ink color, and an optional return address.
- **Get it right the first time:** it warns about missing details, likely duplicates and text that won't fit. One test print shows which way to load your printer.
- **Pick up where you left off:** after a paper jam, start again from any name. Your list and settings are still there next year.

Labels work the same way. Click the first unused label, and printing starts there:

![The same mailing list on a sheet of Avery 5160 labels, with the first row left blank because those labels are already used](docs/images/labels.jpg)

The names and addresses in these pictures are invented. To see them for yourself, choose **Try it with sample addresses** when the app opens.

## A note from the author

This project started years ago as a small script I wrote by hand to generate an envelope PDF from our own list of addresses. Most things were hardcoded, but it worked great for us. I always thought it could be useful to other people, but I never took the time to turn it into something they could actually use.

In 2026, I decided to just throw AI at it and see what came out. So while the idea began as a homegrown solution just for me, this version was written by AI, and I'm sharing it with anyone who wants it. Enjoy!

## Run it yourself

You need Node 22 or later.

```sh
npm install
npm run dev
```

Then open the address it prints, which ends in `/addressed/`.

## Test and build

| Command | What it does |
|---|---|
| `npm run typecheck` | Checks types |
| `npm test` | Runs the layout, import and real-PDF tests |
| `npm run build` | Builds the static site into `dist/`, to be served under `/addressed/` |
| `npm run preview` | Serves the last build |
| `npm run e2e` | Builds the app and tests it in Chromium. Run `npx playwright install chromium` once first |

Set `PORT` to choose the port for `dev`, `preview` or `e2e`, such as `PORT=4320 npm run e2e`. The browser tests never reuse a running server, so give each checkout its own port.

To look at a real PDF, run `PDF_OUT=sample.pdf npm test`.

## How it fits together

- `src/core/` decides what is printed where. `layout()` is a pure function that returns pages of positioned text, in points from the bottom left.
- `src/import/` turns pasted text or a file into recipients. `importList()` is a pure function that also reports what it detected, and takes the user's corrections.
- `src/preview/` and `src/pdf/` only draw the result of `layout()`, so they can't disagree.
- `src/fonts/` reads each font file once, for measuring, previewing and embedding alike. A font is only downloaded once it's chosen. The files are exactly as published, because their licenses restrict changed versions. Fonts the user loads are checked first and kept in IndexedDB. `fontkitFor()` explains why `.otf` fonts need a second font library.
- `vite-plugin-pwa` stores the whole app on the device for use offline. `useNewVersion()` starts that after the first view, and offers new versions.
- `src/storage/` remembers things on the device. Each feature declares a section of the stored record in its own file, and uses it through `useRemembered()`. Data kept anywhere else must be added to `clearMyData()`.

The decisions behind it are in the [product brief](docs/brief.md), and ideas for later in [future features](docs/future-features.md).

## License

[MIT](LICENSE). Bundled fonts keep their own licenses, found beside each font in `src/fonts/` and, for those only used in tests, `test-fonts/`.
