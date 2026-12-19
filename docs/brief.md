# Addressed: product brief

This is the input for `/to-spec`. Every decision below is settled with the owner.

## Problem

Printing addresses on a year's Christmas cards, announcements or invitations should take minutes. Today the owner does it by pasting a spreadsheet into Kotlin source, choosing the output by commenting code in and out, and running it from an IDE. Nobody else can use that, and mistakes only show up on paper.

## Solution

A free, public, self-contained web app. Bring a list of addresses, see exactly how each envelope or label will look, and download a print-ready PDF. Addresses never leave the device. It must be very simple to use, very well designed and good looking.

The owner uses it every year, and first-time visitors must succeed without help.

## Product

**One workspace:** list on the left, large live preview on the right, format and style controls beside it, one **Download PDF** button. With an empty list, show a welcoming import screen with "Try it with sample addresses".

**Import**
- Paste from a spreadsheet, drop or choose a CSV/TSV file, or paste blank-line-separated address blocks.
- Detect delimiter, header row and columns automatically, and let the user correct the mapping. Support name, address, optional second address line, city, state, zip, or ready-made lines.
- The spreadsheet is the master. Importing again replaces the list after confirmation, keeping style and return address. "Export CSV" lets inline fixes go back to the sheet.

**List**
- Edit inline, search, and use a checkbox to skip a recipient. Show the count to be printed.
- **Start from here:** an action on every row, for picking up after a jam or running out of envelopes. Everyone above that row is left out, without changing their skip checkboxes, and individual skips still apply below it. Show it clearly in the list and beside the download, such as "Starting from The Example Family, 23 of 60", with one click to go back to everyone. Importing a new list clears it. The PDF always follows list order, even while searching, so the last good envelope shows where to resume.
- Warn on missing fields, likely duplicates, unsupported characters, and text that won't fit. Warnings explain the fix and link to the row. They never crash the app or silently drop anyone.

**Formats**

| Format | Size |
|---|---|
| A7 (default) | 7.25 x 5.25 in |
| A6 | 6.5 x 4.75 in |
| A2 | 5.75 x 4.375 in |
| #10 | 9.5 x 4.125 in |
| Custom envelope | width and height in inches, with sensible limits |
| Avery 5160/8160 labels | Letter, 30 per sheet |

- Labels: click the first unused label to start there. Choose recipient labels or a sheet of the return address.
- Envelopes: optional return address, top left, smaller than the recipient's.

**Style**
- Font, size, left or centered alignment, ink color, and Reset. Text shrinks to fit, down to 8pt, then warns.
- Fonts: Poppins (envelope default), Montserrat, Arimo (label default, replacing Helvetica), EB Garamond, Playfair Display, Great Vibes, Dancing Script, Caveat. Users can also load their own `.ttf` or `.otf`, which stays on the device.

**Printing**
- Beside the download: "Print at Actual size / 100%" and the paper size to choose.
- One-page test print, using the first included recipient. It also names the four edges of the page (top, right, bottom, left) and says it is a test, so it can be used to find the loading direction.
- **Loading guide:** answers "which way do I put these in the printer?", which the owner has to work out again every year. Printers differ, so the app learns it from one test print:
  1. Before printing, the user draws an arrow on the side of a blank envelope facing up in the tray, pointing the way it feeds in.
  2. After printing the test, the app asks two questions with pictures: is the arrow on the same side as the printing, and which named edge does the arrow point to?
  3. Same side means load with the address side up; the other side means address side down. The named edge is the one that goes in first.
  4. The app then shows a simple picture and sentence beside the download every time, such as "Address side down, left edge in first".
- The loading guide is optional and never blocks a download. It is remembered per format, works for label sheets too, and can be redone if the printer, tray or print settings change. Say that it only holds for the same printer, tray and settings. Before it is set up, show a short prompt to do so.
- Printer nudge, horizontal and vertical, in an Advanced section. Remembered per format.

**Remembered on the device:** list, skips, start point, return address, style, format, nudges, loading guides and loaded fonts. "Clear my data" removes everything.

**Look: modern stationery**
- Warm paper background, elegant serif headings, clean sans-serif controls, one deep ink-blue accent, soft shadows, and a realistic envelope as the centerpiece.
- Restrained motion that respects reduced-motion settings. Light theme only. No seasonal decoration.
- Desktop first, usable on a phone with stacked panels. Full keyboard use and WCAG AA contrast.

## Technical

- Vite, React, strict TypeScript, and CSS Modules with design tokens. No UI kit and no backend.
- `@cantoo/pdf-lib` (maintained fork; the original has had no update since 2022) with `@pdf-lib/fontkit`, and `papaparse`. The first ticket must prove that a bundled TTF embeds and prints correctly. If that fails, use original `pdf-lib`.
- **Core module:** a pure layout function takes recipients, format, style and nudge, and returns pages of positioned text plus warnings. The preview and the PDF writer both draw that result, so they can't disagree.
- Bundle static font files, not variable ones: the variable Montserrat file defaults to Thin. Verify and include each font's license. Never ship Jacques & Gilles.
- Settings in localStorage and loaded fonts in IndexedDB, both versioned.
- No third-party requests and no analytics. Works offline after the first visit.
- GitHub Actions runs the checks. A Pages workflow is included but skips while the repo is private. The build must work under the `/addressed/` path.

**Layout to preserve** (from the owner's earlier private program; points, origin bottom left)
- A7: Poppins 14pt, 18.5pt leading, first baseline at x 2.25 in, y 2.75 in. Other envelopes place the block at the same proportions of width and height.
- Labels: 3 x 10, each 2.625 x 1 in, 0.125 in column gap. First text origin 0.25 in from the left and 0.75 in from the top. 10pt with 14pt leading.

**Bugs in the earlier program that must not return:** last block lost without a trailing newline, first row always dropped as a header, crash on an empty column, overlong text printed anyway.

## Testing

Test external behavior only, with invented addresses.

1. **Layout function:** positions for every format, the preserved numbers above, shrinking, overflow warnings, start label, nudge, page breaks, starting from a recipient combined with individual skips, and all eight loading guide results (two sides, four edges).
2. **Import:** raw text in, recipients and warnings out, including every old bug.
3. **Real PDFs:** generate, reopen, and check page count, page size, embedded font and text.
4. **One browser run (Playwright):** import, fix a row, skip a row, start from a later row, set up the loading guide, change format, download, reload and find everything still there.

## Out of scope

Everything in [future-features.md](future-features.md). Also: accounts, a server, analytics, dark theme, and printing directly from the browser instead of through a PDF.

## Acceptance by the owner

After the build, the owner imports a real list locally, compares the A7 output with last year's PDF, then prints one test envelope and one plain-paper label sheet held against real labels. Agents can't do this step, so don't block on it.
