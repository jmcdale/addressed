# Addressed

Turn a list of addresses into print-ready PDFs of envelopes and labels, right in your browser. Your addresses never leave your device.

In progress: so far it imports a mailing list, lets you fix, search and skip recipients or start partway down, and prints it on envelopes, in a font, size, alignment and ink color you choose. You can also load your own font. See the [product brief](docs/brief.md) for what's planned and [future features](docs/future-features.md) for what comes later.

## Run it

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
- `src/preview/` and `src/pdf/` only draw that result, so they can't disagree.
- `src/fonts/` reads each font file once, for measuring, previewing and embedding alike. A font is only downloaded once it's chosen. The files are exactly as published, because their licenses restrict changed versions. Fonts the user loads are checked first and kept in IndexedDB. `fontkitFor()` explains why `.otf` fonts need a second font library.
- `src/storage/` remembers things on the device. Each feature declares a section of the stored record in its own file, and uses it through `useRemembered()`. Data kept anywhere else must be added to `clearMyData()`.

## License

[MIT](LICENSE). Bundled fonts keep their own licenses, found beside each font in `src/fonts/` and, for those only used in tests, `test-fonts/`.
