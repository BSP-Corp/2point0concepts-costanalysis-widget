# Cost Analysis Widget — 2Point0 Concepts (Zoho Creator)

A Zoho Creator widget (React 18 + Vite, packed with `zet`) for the **2Point0concepts** app. It opens from an Estimate (or from a Project) and shows the full cost analysis of a CRM deal: cost and selling price, margins, payment terms, proposals and versions, work packages, logistics and the Master Statement of Work.

---

## Features

| Area | What it does | Status |
|---|---|---|
| **Header** | Deal owner, **cost analysis picker** (switch deal without reloading the page), **quote version picker**, History, View deal in CRM, Back to project, display currency (USD / AED / SAR) | Live |
| **CRM deal progress** | Deal stage bar read from the CRM Deals Stage picklist | Live |
| **Summary & Payment Terms** | Cost / price / profit / margin per category, tax, margin guidance, payment milestones, proposals (quote PDF, BOQ, status) | Live |
| **Work Packages** | Editable line sheet per work package (SKU cascade, vendor, markup, totals), add / rename / remove packages, versioning (Update Changes / Duplicate) | Live |
| **Work Packages → Scope of Work** | Per-package scope screen: documents, room, discipline, type of space, included / excluded, acceptance criteria, functionality, live document preview | In development (preview, nothing saved) |
| **Cable Schedule** | — | In development |
| **Logistics** | Shipments (freight, duty, clearance, insurance), local transport trips (vehicle rates), allocation of logistics cost per work package | In development (saves to Creator) |
| **Terms & Conditions** | Edit the quote's Terms and Conditions with a live quotation preview | In development (saves with Update Changes) |
| **Master SOW** | Master Statement of Work built from the quote, **Export PDF / Export Word** | In development (export works) |

Screens that are not finished show an **"In development"** banner at the top.

---

## Quick start

```bash
npm install
```

```bash
npm run pack
```

Upload `dist/cost-analysis-widget.zip` in Zoho Creator → Settings → Widgets → Cost Analysis → Edit, then reload the page with Cmd/Ctrl + Shift + R.

### Data source switch

`src/config/constants.js`

```js
export const DATA_SOURCE = 'creator';   // 'creator' = live Zoho Creator data · 'static' = local sample data
```

- **Always build and pack with `'creator'`.**
- `'static'` is only for local testing: set it, run `npx vite build`, then `npm run demo` (http://localhost:4610). Switch back to `'creator'` and run `npm run pack` right after.
- In `'creator'` builds the sample data is tree-shaken out, so no sample values ship in the widget.

### Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Build `src/` → `app/` |
| `npm run pack` | Clean, build, `zet pack`, verify → `dist/cost-analysis-widget.zip` |
| `npm run demo` | Serve `app/` locally on port 4610 |

---

## How data is read and saved

| Path | Used for |
|---|---|
| **Custom APIs** (`src/api/source.js` → `invokeCustomApi`) | Cost analysis bundle, work packages, deal stages, SKU / vendor options, save version, BOQ sync |
| **Creator Widget SDK v2** (`src/api/records.js` → `ZOHO.CREATOR.DATA`) | Header cost analysis list (`Estimate_Report`), Logistics (`All_Shipments`, `All_Local_Transport_Trips`, `All_Logistics_Allocations`, `All_Vehicle_Rates`), Scope forms |

The Deluge functions behind the Custom APIs are in [`docs/creator/`](docs/creator/), and the response contract is in [`docs/FUNCTIONS_2Point0concepts.md`](docs/FUNCTIONS_2Point0concepts.md).

### Creator setup

Follow [`docs/creator/Cost-Widget-Creator-Changes.pdf`](docs/creator/Cost-Widget-Creator-Changes.pdf) step by step:

1. Activity Stream subform (from the Project widget v1.17.0 document).
2. Report permissions for widget users (`Estimate_Report` View, Logistics and Scope reports View/Add/Edit/Delete).
3. `Vehicle_Rate` records.
4. Upload the widget zip.
5. Test checklist.

---

## Project structure

```
cost-analysis-widget/
├── plugin-manifest.json       zet project root (config: [])
├── vite.config.js             src/ → app/ (one classic script, relative paths)
├── serve-app.js               local server for app/ (npm run demo)
├── scripts/                   clean-pack.mjs, verify-pack.mjs
├── public/js/core.js          widget kit core (Creator SDK helpers)
├── app/                       built widget (what zet packs)
├── dist/                      cost-analysis-widget.zip (upload this to Creator)
├── docs/
│   ├── FUNCTIONS_2Point0concepts.md   Custom API contract and field mapping
│   └── creator/                       Deluge functions, DS for the new forms, Creator change guide (PDF)
└── src/
    ├── main.jsx · App.jsx · widget.html
    ├── config/constants.js    DATA_SOURCE, API names, categories, margin bands
    ├── api/
    │   ├── source.js          Custom API access (cached per session)
    │   └── records.js         Direct report CRUD (Logistics, Scope, header list)
    ├── data/                  Static sample data (local testing only)
    ├── lib/                   calc, money / FX, versions, quote PDF, SOW export (PDF / Word), BOQ CSV, history
    ├── styles/app.css
    └── components/
        ├── layout/            CaHeader (header + tabs), Toast
        ├── deal/              Deal stage progress
        ├── summary/           CostSummary, MarginGuidance
        ├── panels/            MilestonesPanel, ScopeEditor, BOQ
        ├── proposals/         Proposals, quote download, status
        ├── version/           VersionBar, History drawer, Duplicate / Approved modals
        ├── workpackages/      WorkPackagesView, LineGrid, SKU / vendor pickers, ScopeDev (Scope of Work preview)
        ├── logistics/         LogisticsView
        ├── documents/         TermsView, MasterSowView
        └── common/            DevNotice, PopSelect, Icon, AutoText
```

---

## Development notes

- **Do not add full Product scans** to `get_sku_options`, and leave the SKU cascade filters unchanged when adding features.
- **New screens** that are not finished must show `<DevNotice />` ("In development").
- **Layout:** the widget uses the full available width; wide tables scroll horizontally inside their own card.
- **Fonts and colours:** Lato, 11–12px UI text, accent gradient `#5b6ee8 → #3940a6` (ops-app-ux design).
