# Creator functions used by the Cost Analysis widget

One file per function. Paste each into Creator (Workflow → Functions, namespace **Widget**), then re-save its Custom API.
Every Custom API: OAuth2, user scope **All users**, one STRING parameter.

| File | Function | Custom API (link name) | Method · param | Widget uses it for |
|---|---|---|---|---|
| `Widget.get_cost_analysis.dg` | `map Widget.get_cost_analysis(string quo_data)` | `Widget_Get_Cost_analysis` | GET · `quo_data` | Whole screen: user, deal, pipeline stage, **categories (Category form)**, versions of the Deal, category totals, quotes, quote statuses, milestones, scopes, BOQ check |
| `Widget.get_work_packages.dg` | `map Widget.get_work_packages(string quo_data)` | `Widget_Get_Work_packages` | GET · `quo_data` | Work packages and cost lines of one version, with lookup `ids` for edit / save |
| `Widget.get_sku_options.dg` | `map Widget.get_sku_options(string quo_data)` | `Widget_Get_Option_SKU_Included_ALL` | GET · `quo_data` | Category → Type → Brand → Model → SKU dropdowns |
| `Widget.deal_stage.dg` | `map Widget.deal_stage(string quo_data)` | `Widget_Deal_Stage` | POST · `quo_data` | `list` CRM stages · `update` deal stage · `deals` Deal search for Duplicate |
| `Widget.createupdateestimate.dg` | `map Widget.createupdateestimate(string response)` | `Widget_Create_Update_Quote` | POST · `response` | Update Changes (`update` / `create` next version of the Deal) and Duplicate (`duplicate`) |

Also used, unchanged: `string Creator.AutoGenerateNo(string formName)` (new Quote No for Duplicate).

`Workflow.On_Create_Success_Estimate.dg` is the script of the existing form workflow *On Create Success - Estimate* (versions by Deal; default milestones only when none; Latest_version cleared only within the same Deal). It applies to Estimates added from the form; widget saves number versions in `createupdateestimate`.

## Not required — delete
| In Creator | Why |
|---|---|
| `Widget.QuotationDetails` and its Custom API (`GetEstimate`) | Replaced by `Widget.get_cost_analysis`; nothing calls it |
| Any `Estimate.QuotationDetails`, `Estimate.WorkPackageDetails`, `Estimate.CategoryTotals`, `Estimate.BoqIssues`, `Estimate.CurrencyOf`, `Estimate.FxRates`, `Estimate.FxRefresh`, `Widget.open_cost_analysis` (older drafts in `docs/FUNCTIONS_2Point0concepts.md`) | Not used by the widget; the five functions above are self-contained |

## Dynamic values (nothing hard-coded)
- **Categories**: `Category` records in creation order → `costing.categories` `[{id, name}]`; totals carry `categoryId`. The widget shows every category in that order (colours by position) and any other category found after them.
- **Versions**: all Estimates of the same **Deal** (`Version_No`, `Version`, `Latest_version`); label = `Quote_No - Version` (the `Versions` lookup display format).
- **Quote statuses**: `Status` records with Module *Quotation*.
- **Pipeline stages, Deals**: read live from CRM (`Widget.deal_stage`).
- **SKU filters**: `Product` records (`Widget.get_sku_options`).

## Estimate history (`Estimate.History_Notes`, Multi Line)
- Written only by `Widget.createupdateestimate` (the single create/update flow):
  - `update` → a new entry is added at the top of the same Estimate's `History_Notes`;
  - `create` (new version) / `duplicate` → the new Estimate starts with its own entry ("New Version (from V.1)" / "Created (duplicate of …)").
- Who / when are set by the function (`Users.Name` of `zoho.loginuserid`, `zoho.currenttime`); the change lines come from the widget payload `estimate.history[].text` (field · line: old → new, lines added/removed, total price).
- Stored text (newest first):
  ```
  [07-Oct-2026 15:42:10] V.2 · New Version (from V.1) · Sara Haddad
  • Quantity · Framery One Compact: 3 → 4
  • Total price: SAR 61,560.00 → SAR 64,080.00
  ```
- `Widget.get_cost_analysis` returns each version's notes as `versions[].history`; the widget's **History** button (top bar) shows all versions of the Deal as one timeline in a right-side drawer.

## Default payment milestones (40 / 20 / 20 / 20)
- `Payment_Milestone` on Estimate is a grid linked to the **Payment_Milestone form**, so rows are added with `insert into Payment_Milestone [Estimate = <ID> …]`. Adding them with `input.Payment_Milestone.insert(...)` in **On Success** does not store anything (the record is already saved) — that is why the defaults never appeared.
- Form-created Estimates: `Workflow.On_Create_Success_Estimate.dg` (adds the 4 defaults when the Estimate has none).
- Widget-created Estimates (new version / duplicate): `Widget.createupdateestimate` copies the quote's milestones, or adds the same defaults when there are none.
- Existing Estimates without milestones: run `Backfill.Default_Milestones.dg` once (paste as a function, execute, then delete it).

## Scope of work (editable in the widget)
The Scope panel shows one tab per Estimate scope field (Audio Visual, Software License, Digital Signature, Maintenance Contract, Terms and Conditions). Existing text is shown and editable; empty fields start blank. Saving uses **Update Changes** → `Widget.createupdateestimate` with action `update` (same quote, no new version) and the payload `estimate.scope` map; each changed field is added to `History_Notes`.

## Quotation Status (Version history dropdown)
- **Values:** the records of the Creator **Status** form whose **Modules** contains *Quotation* (same filter as the Estimate `Status` field: `Status[Modules.contains("Quotation")]`). To rename them, edit those Status records in Creator — no code change.
- **Read:** `Widget.get_cost_analysis.dg` → `quoteStatuses` loop (`for each statusRec in Status[Modules.contains("Quotation")] sort by Index_field`) → `costing.quoteStatuses`.
- **Shown:** `src/components/proposals/VersionHistory.jsx` (`statusOptions`, the `<select>`). Static preview sample only: `src/data/staticCostAnalysis.js` → `quoteStatuses`.
- **Saved:** `Widget.createupdateestimate` action `status` (`{"estimate":{"action":"status","estimate_id":"<version ID>","status":"<Status_Name>"}}`) → sets `Estimate.Status` to the matching Quotation status record and adds a `History_Notes` line ("Quote status: old → new").

## Widget.sync_boq (new) — BOQ create / update / delete
- Standalone Deluge function (namespace **Widget**), argument `estimate_id` (string). No Custom API needed: it is called by
  `Widget.createupdateestimate` after every **update**, **create (new version)** and **duplicate** (`thisapp.Widget.sync_boq(...)`).
- Rebuilds the BOQ of ONE Estimate from its Costing_Lineitem records, grouped exactly like the widget's consolidated BOQ:
  Category + Vendor + Brand + SKU + Model + UOM + Extended Warranty (+ description when there is no SKU and no model).
- BOQ records are found through the hidden lookups **BOQ.Estimate** (multi-select) and **BOQ.Costing_Lineitem** (multi-select).
  - same Estimate + same item → existing record updated (Quantity = sum, Costing_Lineitem = all its lines, Work_Package = package names)
  - same item with a different category / vendor / model / warranty → its own record (created once, then updated)
  - item no longer on the Estimate → only that BOQ record is deleted; other categories and other Estimates are never touched
  - a duplicate record for the same Estimate + item → the extra one is deleted
- Returns `{status, estimate_id, created, updated, deleted}`; the save function adds it to its reply as `boq`.
