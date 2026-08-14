# Atilier Essence Manager

A polished, local-first workspace for **perfume-decanting businesses** — inventory,
sales, profit analytics, expenses and supplier management in one place. Purely
black & white, built around a luxury-perfume aesthetic.

## The deliverable

**`index.html`** is the complete application in a single downloadable file. Open
it in any modern browser — no server, no install. All data is stored in your
browser's `localStorage`, so it survives refreshes and restarts.

> The app ships with realistic demo data so you can explore the full workflow
> (record a sale → watch inventory deduct → watch profit update). Clear it any
> time from **Settings → Danger zone → Reset demo / Clear all data**.

## Features

- **Dashboard** — revenue, net profit, expenses, sales, inventory value, avg
  profit/sale, overall margin; profit graph with range + metric switching;
  revenue → product costs → gross profit → expenses → net profit bridge;
  recent sales; best sellers (revenue / profit / units); stock alerts.
- **Inventory** — add perfume bottles with remaining **ml ↔ %** that stay in
  sync, cost-per-ml auto-calculated, visual bottle-level indicators, healthy /
  running-low / almost-empty thresholds (configurable in Settings).
- **Purchases & restocks** — a dedicated ledger for every bottle you buy.
  Record multi-bottle batches (size, quantity, price, supplier, remaining at
  receipt); each purchase adds to the perfume's inventory automatically and
  refines its true **weighted-average cost per ml**. Perfume profiles show a
  full batch history.
- **Sales** — record decants with fully automatic calculation
  (revenue = price × qty, perfume cost from ml used, total cost, profit, margin),
  live calculation preview, insufficient-stock guard, automatic inventory
  deduction, searchable/sortable/filterable/paginated ledger, detail view,
  edit & delete with exact inventory restoration.
- **Perfume profile** — per-bottle stats (sold ml, decants, revenue, profit,
  avg sale price, margin), full sales history, and traceable inventory history
  (purchased → sold → adjusted).
- **Analytics** — revenue, profit, margin, inventory and sales analytics with a
  selectable date range. Every figure is computed from stored records.
- **Suppliers** — CRUD, contact/platform/categories/ratings, linked bottles,
  spending stats, average ratings.
- **Expenses** — categorized expenses (bottles, packaging, shipping, ads, …)
  that flow into net profit.
- **Settings** — stock thresholds, dark mode, JSON backup/import, CSV exports
  (sales, inventory, expenses, suppliers), reset demo, clear all data.
- **Global search** (`⌘K` / `Ctrl+K`), toast notifications, validation,
  confirmation dialogs, empty states, fully responsive.

## Project structure

```
index.html          ← THE APP. Single self-contained file (HTML + CSS + JS)
styles.css          ← design system source (monochrome)
app.js              ← application logic source
template-head.html  ← HTML shell used by the build
build.js            ← inlines styles.css + app.js into index.html
tests/              ← jsdom end-to-end workflow tests
```

`index.html` is generated from the three source files, so you can edit
`styles.css` / `app.js` and rebuild:

```bash
node build.js
```

## Running the tests

The tests load the built `index.html` in jsdom and exercise the complete
business workflow — seed data, add perfume, ml↔% sync, record sale with the
spec's exact example (Rs 3,000/100ml → 5ml decant → Rs 150 perfume cost →
Rs 50 profit → 12.5% margin), inventory deduction, insufficient-stock guard,
edit/delete with restoration, suppliers, expenses, settings, search, exports.

```bash
npm i jsdom          # once (dev-only)
node tests/workflow.test.js
node tests/pages.test.js
```

## Currency

Pakistani Rupees (Rs) throughout, formatted with thousands separators
(e.g. `Rs 125,000`).

## Going to a real backend later

All state lives in one plain object (`perfumes`, `purchases`, `sales`,
`suppliers`, `expenses`, `adjustments`, `settings`) persisted via
`localStorage` under
`atilier-essence-manager.v1`. Every mutation goes through `saveData()`, and all
dashboard figures derive from the records — nothing is hard-coded — so swapping
localStorage for an API is a matter of replacing `loadData` / `saveData`.
