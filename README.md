# Expense Tracker

A personal expense tracker that installs from Chrome like an app, works offline, and keeps its data in
your own OneDrive as one JSON file per year (`OneDrive › Apps › Expense Tracker › expenses-2027.json`).
Single user, GBP by default, All Time from 1 January 2027.

Version 1.0.0 — first version, built from the plan and the design canvas mockups.

---

## Try it locally

You need Node 20 or newer. There are no runtime dependencies; TypeScript is the only dev dependency.

```bash
npm install          # TypeScript only
npm run build        # compiles src/ → dist/js and copies public/ → dist/
npm run serve        # http://localhost:5173
```

Without a Microsoft app ID the app runs in **local-only mode**: everything works and is kept in the
browser (IndexedDB) on that device, with a note on Settings saying OneDrive isn't set up yet.

**To look around with data:** on the welcome screen choose *Explore with sample data*. The samples
are dated 2027, so before 2027 the app shows itself as if today were 18 March 2027 (a banner on
Settings says so, with *Use today* to switch back). Remove them in one go from Settings › Sample data.
You can also pin any date with `?today=2027-06-10` on the URL.

## Tests

```bash
npm test               # build, then 36 tests including every phase gate
npm run check:export   # export the example year to Excel, recalculate it in LibreOffice, check for errors
node tests/ui/smoke.mjs  # browser walkthrough with screenshots (needs Playwright + Chromium, and npm run serve)
node tests/ui/layout.mjs # every screen fits phone widths 320–412px, menu bar flush at the bottom
```

| Phase | Gate | How it's checked | Result |
|---|---|---|---|
| 0 — Sign-in and sync core | Offline edits on two devices both survive the merge | `phase0-merge-sync`: two devices offline, both add, sync; edit vs delete; same result whichever copy is local | Pass |
| 1 — Entries, working copy, autosave, offline | A week of real use with no lost or duplicated entries | `phase1-week-simulation`: 7 simulated days, phone + laptop, 105–138 adds, edits and deletes per run, random offline spells and app restarts, plus a third device saving in between (forcing 412 → merge → retry). Every copy and the OneDrive file must hold exactly the expected entries | Pass (4 runs). Still worth a real week before trusting it with your only records |
| 2 — Dashboard, projections, currencies | Totals and projections match a hand-worked month | `phase2-projections`: March 2027 worked by hand in the file header (month-end £1,270.97, year-end £13,315.97) | Pass |
| 3 — Recurring and rollover | Rollover run twice creates exactly one file | `phase3-rollover`: run twice on one device and once each on two devices | Pass |
| 4 — All Time, exports, Pages | All Time totals add up; exported workbook opens with no errors | `phase4-alltime-export` (two years worked by hand; years, months and categories all sum to the same total; CSV and Excel carry the same figures) and `check:export` (275 formulas recalculated in LibreOffice, 0 errors, Dashboard totals £24,000 / £10,520 match the app) | Pass |

## Set up OneDrive (one-off, about 10 minutes)

1. Go to <https://entra.microsoft.com> › **App registrations** › **New registration**.
   - Name: `Expense Tracker`
   - Supported account types: **Personal Microsoft accounts only**
   - Redirect URI: platform **Single-page application (SPA)**, URI = where the app lives, e.g.
     `https://YOUR-USERNAME.github.io/expense-tracker/` (add `http://localhost:5173/` too for local testing).
2. **API permissions** › Add › Microsoft Graph › Delegated › `Files.ReadWrite.AppFolder` and `offline_access`.
   No admin consent is needed. The app can only see its own folder, never the rest of your OneDrive.
3. Copy the **Application (client) ID**.
4. Either put it in `public/config.json` (`{"clientId": "…", "redirectUri": ""}`) for local use, or —
   for GitHub Pages — add it as a repository **variable** named `ENTRA_CLIENT_ID` (Settings › Secrets and
   variables › Actions › Variables). The deploy workflow writes it into `config.json`. The ID isn't a
   secret; anyone who opens the app can see it.
5. Open the app, Settings › OneDrive › **Sign in**. On first sign-in the app uploads whatever you've
   entered locally.

## Put it on GitHub Pages

1. Create a repository (e.g. `expense-tracker`) and push this folder to `main`.
2. Settings › Pages › Source: **GitHub Actions**.
3. Add the `ENTRA_CLIENT_ID` variable (above).
4. Push. `.github/workflows/deploy.yml` builds, runs every test, checks the Excel export in
   LibreOffice, and only then publishes `dist/`.
5. Open the Pages URL in Chrome on your phone › menu › **Install app** (or *Add to Home screen*).
   Long-press the icon for the *Add expense* and *Add income* shortcuts.

## How it's put together

```
src/core/     pure logic, no browser APIs — schema, money, dates, merge, model (Ledger),
              projections, warnings, savings, chart data, rollover, All Time, CSV, currency,
              daily (calendar, pace, streaks), stamps
src/data/     Repo (IndexedDB working copy) and actions (every change goes through here)
src/sync/     Auth (OAuth 2 PKCE, refresh tokens), Drive (Graph app folder), SyncEngine
src/export/   minimal ZIP reader/writer and the Excel exporter (fills the v2 template)
src/ui/       h() DOM helper, theme, App shell, charts, screens/, art (jar, gauge), plant (All Time),
              celebrate (the animation after saving an entry; artwork in celebrate-art.ts), pace (the
              gauge's since-yesterday badge), visitors (the little animals)
public/       index.html, styles, service worker, manifest, icons, fonts, Excel template
tests/        node:test suites per phase + ui/smoke.mjs
```

- **Data:** amounts are stored in pence (minor units). Foreign amounts keep an `original` block (amount,
  currency, rate, date, source). Deletes are tombstones so they sync. Every record has `updatedAt`;
  merging keeps the newer one, deterministically on a tie.
- **Sync:** saves use `If-Match` with the file's eTag. If OneDrive says the file changed (412), the app
  downloads it, merges, and tries again (up to 3 times). New files use `conflictBehavior=fail`, so two
  devices rolling over at once still make one file. A copy of the original is kept before a file is
  upgraded to a newer format; files written by a newer version open read-only.
- **Backups:** weekly copies in `backups/`, the last 8 kept; restore from Settings › Backups.
- **Exchange rates:** Frankfurter (ECB data), fetched when you save a foreign amount and cached. Offline,
  the entry is saved and converted when you're back online. You can type your own rate.
- **After saving:** a new expense plays an animation picked from its category (receipt, bill on a plate, punched
  ticket, shopping bag or stamped bill), a new income one from its type (pay packet, piggy bank or coins into the
  jar), each in a random variant, then a summary with Undo.
- **Pace badge:** on the budget gauge, a small animation shows whether spending sped up or slowed down since
  yesterday; which of the four animations it uses changes every day.
- **Little visitors:** tiny animals (cute normally, spooky in alarm mode) wander across now and then. Appearance ›
  Little visitors sets how often: Rarely (5–10 min), Sometimes (2–4 min, default), Often (about once a minute) or
  Lots (20–40 s). Each has its own gait and extras (squeaks, tweets, a waving cat, a ribbit, a bouncing hedgehog ball);
  tapping one makes it leap away in a puff of dust.
  Visitors on a card's edge (snail, ladybird, sparrow, crow) scroll with that card and leave when the screen changes;
  flyers (and the spider and roach) scroll with the page and may carry on to the next screen; ground walkers stay
  on the bottom bar and may carry on too.
- **Updates:** the app checks for a new version whenever it's opened or brought back from the background (and every
  half hour), offers "Update now", and otherwise switches over the next time it goes to the background (never while an
  entry is half-typed) or the next time it starts. Settings › App version shows the build on the phone, whether the
  website has a newer one, and an **Update app now** button that reloads every app file fresh (entries and settings are
  kept; needs a connection).
- **Low-savings warning:** when the month-end projection leaves less than a chosen share of the month's income
  (5–25%, 10% by default; switch and level in Settings), the jar card shows a trembling coin stack with a warning
  sign, the jar marks where the water is heading, and a line says what will be left.
- **Alarm mode:** when spending is above the month's income (received or still due), every page turns red:
  a strip at the top linking to Home, red data colours, a red dot on Home. The dashboard shows the same cards
  either way; only the look changes (the jar cracks and drains).
- **Excel export:** fills `public/template/expenditure-tracker-v2.xlsx` (Dashboard, Transactions,
  Recurring, Budget) and sets it to recalculate on open.

## Changes from the plan, and why

- **No Vite, Preact, MSAL, Zod, JSZip or idb.** The build machine had no access to npm, so the app is
  plain TypeScript compiled to ES modules with small hand-written equivalents (a DOM helper, a PKCE
  sign-in, a validator, a ZIP reader/writer, an IndexedDB wrapper). It has zero runtime dependencies,
  which also means nothing to keep updated. Swapping in the libraries later is possible but not needed.
- **Fonts:** *Rounded* uses Poppins and *Classic* uses Lora (Nunito and Source Serif 4 weren't available
  to bundle). Inter is used for *Modern*. All are bundled, so they work offline.
- **"Rent received"** is the income category name, so it doesn't clash with the *Rent* expense.

## To do in the next big update

- **Cloud sync: switch from OneDrive to Google Drive** when wanted (free, no card; `drive.file` scope, OAuth
  consent screen set to *In production* so sign-ins don't expire weekly). Until then the app runs offline only.

## Android gesture bar colour

The build writes one manifest per accent preset and look (`manifest-<accent>-light.webmanifest`,
`…-dark-warm/neutral/cool`), each with `theme_color` set to that look's menu-bar colour, and the app points the
page at the matching one (`manifest-pick.js` does it before Chrome reads the page; a custom accent uses the
nearest preset). Android only re-reads the manifest when it refreshes an installed app, which Chrome does about
once a day when the app is opened, so a colour change can take a day to reach the gesture bar. Reinstalling the
app from Chrome applies it straight away.

## Known limitations in this version

- Changing the primary currency re-converts the current year only; the "from next year" option in the
  plan isn't built yet.
- Excel shows the regular amount for recurring payments; single-month changes ("just this month",
  skips) are listed in the export notes but not reflected in the workbook.
- Excel's Dashboard counts recurring payments for every month of the year (that's how the v2 template
  works), so for the current year its totals include payments the app still shows as *due*.
- The template has 20 budget rows: with more categories, the smallest are combined into *Other*.
- Sign-in has been built against Microsoft's documented flow but couldn't be tried against a real
  account from the build machine — the first sign-in is the thing to check after setup.
