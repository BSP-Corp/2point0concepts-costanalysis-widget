> **Current source of truth for the Creator functions: [`creator/README.md`](creator/README.md)** — one `.dg` file per function, aligned with the widget. Older sections below are history.

# Cost Analysis widget: Creator functions (2Point0concepts app)

**Source of truth**
- Deluge code: [`creator/Widget.get_cost_analysis.dg`](creator/Widget.get_cost_analysis.dg), [`creator/Widget.get_work_packages.dg`](creator/Widget.get_work_packages.dg)
- Field-by-field mapping (checked against `2Point0concepts (2).ds`): [`creator/FIELD_MAPPING.md`](creator/FIELD_MAPPING.md)

This file explains the setup, the input, every key of the response, and what the widget does with it. The widget only **reads** data. It never writes to Creator.

---

## 1. Big picture

```
Estimate ──openUrl──▶ #Page:Cost_Analysis_Page?quo_id=<Estimate ID>
                         │  widget reads quo_id with UTIL.getQueryParams()
          ┌──────────────┴───────────────┐
          │ page load                    │ Work Packages tab / BOQ panel (per version)
          ▼                              ▼
 Widget_Get_Cost_analysis        Widget_Get_Work_packages
 Widget.get_cost_analysis        Widget.get_work_packages
 (Estimate, Price_Summary,       (Costing_Lineitem of that version)
  Payment_Milestone, Versions,
  Status, Country, Users, CRM)
```

| Custom API (link name) | Function | Method | Auth | User scope | Param |
|---|---|---|---|---|---|
| `Widget_Get_Cost_analysis` | `map Widget.get_cost_analysis(string quo_data)` | GET | OAuth2 | All users | `quo_data` (STRING) |
| `Widget_Get_Work_packages` | `map Widget.get_work_packages(string quo_data)` | GET | OAuth2 | All users | `quo_data` (STRING) |

Both functions are **self-contained** (no helper functions) and return a **map**. Custom APIs only accept map-returning functions.
Widget side: `src/config/constants.js` → `API` (names, method, param). `publicKey` stays `''` because OAuth2 calls run as the logged-in Creator user.

---

## 2. Input

**One query parameter `quo_data`**, a JSON string. The ID is always sent as **text**, because record IDs are bigger than JavaScript numbers can hold:

```json
{"ID":"4567000000123456"}
```

Both functions also accept `version_id`, `estimate_id` or `quo_id` instead of `ID`, and reply `INVALID` if the value isn't a number.

| Call | ID sent |
|---|---|
| `Widget_Get_Cost_analysis` | the Estimate opened (`quo_id` from the page URL) |
| `Widget_Get_Work_packages` | the Estimate ID of the **selected version** (each version is its own Estimate record). Re-called when the user switches version, cached per version |

### 2.1 Opening the widget (`openUrl` + query param)

Page: `page Cost_Analysis_Page(string quo_id)` → URL `#Page:Cost_Analysis_Page?quo_id=<Estimate ID>`.
Syntax: `openUrl(<url>, <window type>);` with `"same window"`, `"new window"`, `"parent window"` or `"popup window"` (popup takes a 3rd argument such as `"height=700,width=1200"`).

**A. After an Estimate is created:** add this as the last line of the workflow *On Create Success - Estimate*:
```deluge
openUrl("#Page:Cost_Analysis_Page?quo_id=" + input.ID,"same window");
```

**B. A button on each Estimate in the report** (Custom action → function, argument `est_id` = field ID):
```deluge
void Widget.open_cost_analysis(int est_id)
{
	openUrl("#Page:Cost_Analysis_Page?quo_id=" + est_id,"same window");
}
```

Opened without `quo_id`, the widget shows: *"Open this page from an Estimate (page parameter quo_id is missing)."*

---

## 3. Response wrapper (both APIs)

Creator wraps whatever the function returns:

```json
{ "code": 3000, "result": { "status": "success", "...": "..." } }
```

The widget reads `result` (or the body itself if there's no wrapper), then checks `result.status`:
- `"success"` → render.
- `"error"` → red note with `result.message`.
- No `result` (e.g. `{"code":9430,"message":"…"}`) → red note with that message.

| `code` (inside result) | When |
|---|---|
| `INVALID` | no / non-numeric ID |
| `NOT_FOUND` | no Estimate with that ID |
| `EXCEPTION` | any Deluge error (message = the error text) |

---

## 4. `Widget_Get_Cost_analysis` → `result`

Rules: numbers are numbers, text is never `null` (`""`), lists are never `null` (`[]`), dates are ISO with `+04:00` (app zone Asia/Dubai).

### 4.1 `context`: top bar
| Key | Type | Source | Widget |
|---|---|---|---|
| `user.name` / `user.email` | text | `Users.Name` (by `zoho.loginuserid`) / `zoho.loginuserid` | user chip |
| `entity` | text | `SAUDI` or `UAE` (country code SAR/SA/KSA or name contains "saudi") | "Entity: SAUDI" |
| `entityName` | text | `Country.Country_Name`, else `Estimate.Country_Name`, upper case | tooltip on Entity |
| `currency` | text | `SAR` or `AED` (same rule) | "Currency: SAR", all amounts |
| `isDealOwner` | bool | `Estimate.Deal_Owner` == user name | hides "Only X can generate the quote" |
| `fx.base` | text | = `currency` | rates tooltip |
| `fx.asOf` | text | `""` (fixed official pegs, no rate fields yet) | label shows "Rates: Fixed" |
| `fx.stale` | bool | `false` | amber label when true |
| `fx.missing` | list | line currencies with no peg (fallback totals only) | amber label + tooltip |

### 4.2 `deal`: header + stage bar
| Key | Source | Widget |
|---|---|---|
| `id` | `Quote_No`, else `Estimate.ID` | under the deal title |
| `crmDealId` | `Estimate.Deals` | kept for links |
| `title` | CRM `Deal_Name`, else `Project_Reference` | deal title |
| `owner` | `Deal_Owner`, else CRM `Owner.name` | "Deal owner" |
| `accountName` | CRM `Account_Name.name` | under owner |
| `site` | `Project_Reference` | after the ID |
| `stage` | `Deal_Stage`, else CRM `Stage` | stage bar |

**Stage bar matching** (`STAGE_ALIASES` in `constants.js`): exact name → same name ignoring case → CRM alias:

| CRM value | Bar step |
|---|---|
| Qualification | Needs Analysis |
| Id. Decision Makers, Perception Analysis | Value Proposition |
| Proposal/Price Quote | Quote Submitted |
| Negotiation/Review | Contract Negotiation |
| Closed-Lost to Competition | Closed Lost |

Any other value is shown as-is in a grey pill, with no step highlighted. An empty value shows "No stage". Add more aliases in `constants.js` if your CRM has custom stages.

### 4.3 `costing`
| Key | Type | Source | Widget |
|---|---|---|---|
| `id`, `name`, `currentVersionId` | text | `Estimate.ID`, `Project_Reference`, opened ID | header, version chip |
| `versions[]` | list | §4.4 | version history, summary per version |
| `readiness.boq` | bool | no `boqIssues` | BOQ chip Ready / Required |
| `readiness.milestones` | bool | ≥ 1 milestone and Σ % = 100 | Milestones chip |
| `readiness.scope` | bool | any scope (except Terms) has text | Scope chip |
| `boqIssues[]` | list | `{lineId, label, missing[]}`, checks Vendor / Brand / Model / SKU / UoM | BOQ panel |
| `paymentTerms[]` | list | §4.5 | Milestones panel |
| `scopeOfWork` | text (HTML) | the 4 scope fields joined | Scope panel fallback |
| `scopes[]` | list | `{key, title, html}` for av / software / signature / maintenance / terms | Scope, AMC, Software panels |
| `amcSelections[]`, `softwareSelections[]` | list | always `[]` | chips use the scope text instead |
| `quotes[]` | list | §4.6 | version history, quote cell |
| `quoteStatuses[]` | list | *optional*, §6 | status dropdown options |

### 4.4 `versions[]`
Versions = opened Estimate + its `Versions` field + Estimates whose `Versions` contains it, newest first.

| Key | Source |
|---|---|
| `id` | version's `Estimate.ID` |
| `version` | digits of `Version` ("V2" → 2), else position |
| `name` | `Status.Status_Name` |
| `isCurrent` | true for the opened Estimate |
| `createdAt` | `Added_Time` |
| `categoryTotals[]` | `{category, cost, price}` from `Price_Summary` (`Description` → `Category_Name`, `Total_Cost`, `Total_price`); fallback: Costing lines × FX. Only categories with data are sent |

**Widget:** always shows the 6 categories (0 when missing), then any other category sent (e.g. "Uncategorised", in grey), so no amount is dropped. Profit, margin, cost share and the margin band are calculated in the widget.

### 4.5 `paymentTerms[]`
| Key | Source |
|---|---|
| `id`, `milestone` | row ID, position 1, 2, 3… |
| `name` | `MILESTONES` (widget shows "Milestone n" if empty) |
| `percentage` | `Percentage` (70 = 70%) |
| `amount` | `AMOUNT` (widget uses it when > 0, else % × total price) |
| `terms` | `Terms` |

### 4.6 `quotes[]` (versions that have a `Quote_No`)
| Key | Source | Widget |
|---|---|---|
| `id`, `versionId` | version's Estimate ID | row key, select version |
| `quoteNumber` | `Quote_No` | quote button label |
| `version` | as in versions | "V2" |
| `status` | `Status_Name` | status dropdown (read-only) |
| `createdAt` / `statusUpdatedAt` | `Added_Time` / `Modified_Time` | dates |
| `total` | `Estimate.Total`, else Σ category price | total column |
| `sentAt` | `""` (no field) | **Mark sent stays disabled** |
| `fileUrl` | `""` (no field) | **file download stays disabled** |

---

## 5. `Widget_Get_Work_packages` → `result`

| Key | Type | Source (`Costing_Lineitem[Cost_Analysis == ID]`, by `Added_Time`) |
|---|---|---|
| `status`, `versionId` | text | `"success"`, ID received |
| `currency` | text | `SAR` / `AED` | 
| `fxMissing` | list | line currencies with no peg |
| `workPackages[]` | list | `{id: "<ID>_WP_<n>", code: "WP01…", name: Work_Package or "General"}` |
| `lines[].category / type / vendor / brand` | text | `Category.Category_Name`, `Type_form.Type_Name`, `Vendor.Vendor_Name`, `Brand.Brand_Name` |
| `lines[].model / sku / description / uom` | text | `Model`, `SKU.SKU`, `Item_Description`, `Unit_of_Measurement.Unit_Name` |
| `lines[].quantity / markup` | number | `Quantity`, `Mark_Up` (200 = 200%) |
| `lines[].unitCost / unitPrice` | number | `Unit_Cost_AED` / `Unit_Price` × FX |
| `lines[].warranty / extendedWarranty` | text | `""` (BOQ form has no link to Estimate), shown as "—" |

**Widget:** shows "Amounts in SAR" above the cards. It turns amber, listing the currencies, when `fxMissing` isn't empty (those lines are unconverted). Line totals, profit, margin and the statistics are calculated in the widget.

**FX rule (both functions):** rates per 1 USD, fixed official pegs in the code: USD 1, AED 3.6725, SAR 3.75, BHD 0.376, OMR 0.3845, QAR 3.64, KWD 0.307. Line currency = line `Currency`, else the display currency (no conversion).

---

## 6. Optional: quote status list from Creator

The status dropdown shows `costing.quoteStatuses` when sent, plus any status found on the quotes. There's no hard-coded list, so the names always match Creator. To send every Quotation status, add this to `Widget.get_cost_analysis` just before `costing.put("quotes",quotes);`:

```deluge
				quote_statuses = List();
				for each  st_row in Status[Modules.contains("Quotation")] sort by Index_field
				{
					if(ifnull(st_row.Status_Name,"") != "")
					{
						quote_statuses.add(st_row.Status_Name);
					}
				}
				costing.put("quoteStatuses",quote_statuses);
```

---

## 7. Setup checklist

1. Paste `creator/Widget.get_cost_analysis.dg` and `creator/Widget.get_work_packages.dg` as functions in the **Widget** namespace (return type map).
2. Custom APIs (done, per screenshots): `Widget_Get_Cost_analysis` → `get_cost_analysis`, `Widget_Get_Work_packages` → `get_work_packages`, GET, OAuth2, All users, query param `quo_data`. **Re-save each Custom API after every function change.**
3. Test the function from the Deluge editor (Execute) with `{"ID":"<Estimate ID>"}`. It must return `status: success`.
4. Add `openUrl` (§2.1).
5. Widget: `src/config/constants.js` → `DATA_SOURCE = 'creator'`, then `npm run pack`, then upload `dist/cost-analysis-widget.zip` (index `/app/widget.html`).
6. Open an Estimate. The widget loads it.

---

## 8. Verify on the first run

| Point | If wrong |
|---|---|
| `Estimate[Versions == est.ID]` saves and finds the other versions | change to `Estimate[Versions.contains(est.ID)]` |
| Widget SDK sends GET params via `query_params` | **Confirmed:** must be a query *string* (`quo_data=%7B%22ID%22…`). An object is sent as `?[object Object]`. Fixed in `api/source.js` |
| HTTP 401 on the Custom API | the widget now shows Creator's code: 9380 / 9390 = user scope, 9370 = public key, 9470–9490 = user status. The app runs in the **Development** environment: if the code points to nothing above, publish to Production and test from the production URL |
| `Estimate.Deals` holds the CRM deal ID | deal title stays = Project Reference |
| CRM stage names | add aliases in `STAGE_ALIASES` |
| Category names match the 6 widget categories exactly | otherwise they show as extra grey rows |

---

## 9. Not available yet (widget shows a sensible default)

| Widget item | Default | To enable |
|---|---|---|
| Live exchange rates | fixed pegs, "Rates: Fixed" | add rate fields on `Currency` + a daily refresh function |
| Warranty | "—" | lookup `Estimate` (and `Costing_Line`) on the BOQ form |
| Quote sent / quote file | buttons disabled | fields `Sent_On`, `Quote_File` on Estimate → `sentAt`, `fileUrl` |
| AMC / software items | scope text, chip "Scope added" | structured subforms later |
| Generate Quote / Approve / Mark sent | disabled | write APIs later |

---

## 10. Pipeline stage update (`Widget_Deal_Stage`)

Clicking the stage value or the pipeline bar in the widget opens **Update stage**. The options are the live CRM Deals **Stage** picklist; Save writes the CRM deal and `Estimate.Deal_Stage`.

| Setting | Value |
|---|---|
| Function | [`creator/Widget.deal_stage.dg`](creator/Widget.deal_stage.dg) → `map Widget.deal_stage(string quo_data)` |
| Custom API | `Widget_Deal_Stage`, method **POST**, OAuth2, All users, parameter `quo_data` |
| List | `{"ID":"<Estimate ID>","action":"list"}` → `{"status":"success","stages":[…],"current":"…"}` |
| Update | `{"ID":"<Estimate ID>","action":"update","stage":"Proposal/Price Quote"}` → `{"status":"success","stage":"…"}` |
| Connection `crm` | add scope **ZohoCRM.settings.fields.READ** (needed to read the Stage picklist; update uses the existing deals scope) |

The value must be one of the CRM picklist values (checked server-side). Errors: `INVALID`, `NOT_FOUND`, `NO_DEAL` (Estimate has no CRM deal), `CRM_STAGES`, `CRM_UPDATE`, `EXCEPTION`, shown in the modal.

---

## 11. Function contracts for your existing functions (widget ⇄ Creator)

All calls: Custom API, OAuth2, All users, **one parameter `quo_data`** = JSON string. Creator wraps the return as `{"code":3000,"result":{…}}`; the widget reads `result`. Every response has `"status":"success"` or `"status":"error","code":"…","message":"…"`. IDs always as **strings**.
Custom API link names are set in `src/config/constants.js` → `API` (change `name` there if yours differ).

### 11.1 Version control (`Widget_Get_Cost_analysis`, existing `Widget.get_cost_analysis`)

The widget's Version selector lists `costing.versions[]` (this Estimate + its **Versions** multi-select lookup + Estimates whose Versions contain it). Add one key per version so the label is the lookup's own display value (`Quote_No + " - " + Version`):

```deluge
// inside: for each version_rec in Estimate[ID in version_ids] ...
version_label = ifnull(version_rec.Quote_No,"") + " - " + ifnull(version_rec.Version,"");
// in the version map:  "label":version_label,  "version":ifnull(version_rec.Version_No,version_no)
```

```json
"versions": [
  {"id":"4171156000000198008","version":2,"label":"QT-26-0012 - V2","name":"Draft","isCurrent":true,
   "createdAt":"2026-10-06T10:00:00+04:00","categoryTotals":[{"category":"Hardware","cost":2520,"price":7560}]}
]
```
No `label` → the widget shows `V<version>`. Never a record ID.

### 11.2 SKU options (dependent Category → Type → Brand → Model → SKU → Item description)

| | |
|---|---|
| Widget key | `API.skuOptions` (default name `Widget_Get_SKU_Options`, **GET**) |
| Signature | `map Widget.<your_function>(string quo_data)` |
| Input | `{"ID":"<Estimate ID>"}` — use it to pick the Estimate's currency/country |
| Called | once per Estimate, when the first new line item is added; cached |

Return **every Product available for this Estimate** (e.g. `Country1` contains the Estimate's country). The widget builds all dropdowns from these records and filters them in the browser — each list only shows values that still have matching products, and SKU shows only records matching all selected filters. Nothing is hard-coded.

```json
{
  "status": "success",
  "currency": "SAR",
  "items": [
    {
      "id": "4171156000000301001",          // Product.ID (string)
      "sku": "FR-ONE-C",                      // Product.SKU
      "itemName": "Framery One Compact",      // Product.Item_Name
      "category": "Hardware",                 // Product.Category.Category_Name
      "type": "Acoustic Pod",                 // Product.Type_form.Type_Name
      "brand": "Framery",                     // Product.Brand.Brand_Name
      "model": "One Compact",                 // Product.Model
      "description": "Smart soundproof office pod, single person",   // Product.Item_Description
      "uom": "unit",                          // Product.Unit.Unit_Name
      "vendor": "Framery Middle East",        // Product.Vendor.Vendor_Name
      "warranty": "2 Years",                  // Product.Warranty (number of years → text)
      "unitCost": 840.00,                     // Unit_Cost_SAR or Unit_Cost_AED, matching "currency"
      "sellingPrice": 2520.00,                // optional: Selling_Price_SAR / _AED
      "currency": "SAR"                       // optional per item; defaults to the top-level "currency"
    }
  ]
}
```
Required per item: `id`, `sku`, `category`, `type`, `brand`, `model`. Others are optional (empty string when missing).
Picking a SKU fills vendor, category, type, brand, model, description, UoM, warranty and unit cost; unit price = cost × (1 + markup). If `currency` differs from the Estimate's base currency, the cost is converted once to base (official pegs). If the call fails, the row falls back to free-text fields ("Product list unavailable"); details in the console.

### 11.3 Pipeline stage (`Widget_Deal_Stage`, POST)

**Stage options** — preferred: sent with the CRM deal data you already read in `get_cost_analysis`:
```json
"deal": { "stage": "Proposal/Price Quote", "stageOptions": ["Qualification","Needs Analysis","Value Proposition","Id. Decision Makers","Proposal/Price Quote","Negotiation/Review","Closed Won","Closed Lost","Closed Lost to Competition"], "...": "..." }
```
(Values = CRM Deals `Stage` picklist, e.g. from `https://www.zohoapis.com/crm/v2/settings/fields?module=Deals`, field `api_name == "Stage"` → `pick_list_values[].display_value`.) If `stageOptions` is absent, the widget calls the stage API with `action:"list"` and expects `{"status":"success","stages":[…]}`.

**Update** — your existing function, signature `map Widget.<your_function>(string quo_data)`:

| | |
|---|---|
| Method / param | POST, body param `quo_data` |
| Payload | `{"ID":"<Estimate ID>","action":"update","stage":"<selected CRM stage exactly as listed>"}` |
| Do | `zoho.crm.updateRecord("Deals", <Estimate.Deals>, {"Stage": stage}, Map(), "crm")`, then `Estimate.Deal_Stage = stage` |
| Success | `{"status":"success","stage":"Negotiation/Review"}` — the widget shows `stage` immediately (pill + pipeline) |
| Error | `{"status":"error","code":"CRM_UPDATE","message":"…"}` — shown in the popup; nothing changes |

The selected value is passed **verbatim** (the CRM display value the user clicked). Reference implementation: [`creator/Widget.deal_stage.dg`](creator/Widget.deal_stage.dg) — reuse yours if it accepts this payload.

### 11.4 Work-package errors

Any error from `Widget_Get_Work_packages` (e.g. `NOT_FOUND · Estimate not found`) shows: *"Estimate details are currently unavailable. Please contact the administrator."* The code and message are logged with `console.error('[cost-analysis] work packages unavailable', code, error)`.
`NOT_FOUND` means `Estimate[ID == <ID>]` returned nothing for the ID sent — check that the Custom API runs in the same environment (Development/Production) as the page that opened the widget.

---

## 12. Version control — Create / Update Version (`Widget_Create_Update_Quote`)

| | |
|---|---|
| Function | [`creator/Widget.createupdateestimate.dg`](creator/Widget.createupdateestimate.dg) — your function, kept, returns **map** now |
| Custom API | `Widget_Create_Update_Quote`, **POST**, OAuth2, All users, parameter **`response`** (STRING). Re-save the Custom API after saving the function (return type changed void → map) |
| Widget key | `API.saveVersion` in `src/config/constants.js` |

**When the buttons show:** a bar appears at the bottom of the widget as soon as the selected version has unsaved line items (Work Packages → Add line item). It offers **Update Version** (save into the selected version) and **Create Version** (save as the next version). Both lock while saving; a line without SKU/description or with quantity 0 blocks saving with a plain message.

**Payload** (`response` = JSON string):
```json
{"estimate":{
  "action":"create",                      // or "update"
  "estimate_id":"4171156000000198008",    // selected version record (source of create / target of update)
  "changes":1,                            // number of new line items; 0 → NO_CHANGES (nothing created)
  "scope":{"Audio_Visual_Scope":"<p>…</p>","Terms_and_Conditions":"…", "…":"…"},   // only for the opened Estimate; else kept from the record
  "Total_Cost":5420,"Sub_Total":11040,"Total":11040,"Gross_Margin":50.91,
  "Payment_Milestone":[{"id":"4171156000000500001","MILESTONES":"Advance","Percentage":70,"AMOUNT":7728,"Terms":"PO"}],
  "Price_Summary":[{"Description":{"ID":"","name":"Hardware"},"Cost":100,"Total_Cost":5420,"Total_price":11040,"PROFIT":5620,"MARGIN":50.91}],
  "Costing_Line":[{"Work_Package":"Sound Pods","Vendor":{"ID":"","name":"Framery ME"},"Category":{"ID":"…","name":"Hardware"},
     "Type_field":{"ID":"","name":"Meeting Pod"},"Brand":{"ID":"","name":"Framery"},"SKU":{"ID":"4171156000000400003","name":"FR-Q-4"},
     "Model":"Q","Item_Description":"Meeting pod","Unit_of_Measurement":{"ID":"","name":"unit"},"Quantity":1,"Mark_Up":20,
     "Currency":{"ID":"","name":"SAR"},"Unit_Cost_AED":2900,"Unit_Price":3480,"Unit_Profit":580,"Total_Cost":2900,
     "Total_Price":3480,"Total_Profit":580,"Margin":16.67}]
}}
```
Amounts are in the Estimate's **base currency**. Lookups: `ID` when the widget has it (SKU catalogue / work-package `ids`), otherwise resolved by name in the function. Existing lines carry `"id"`.

| | CREATE (`action:"create"`) | UPDATE (`action:"update"`) |
|---|---|---|
| Record | new Estimate via the v2.1 REST call (your code) | the same Estimate record |
| Version | `Version_No` = highest in the family + 1, `Version` = "V" + n, `Versions` = all previous records, `Latest_version` = true (others false) | unchanged |
| Costing lines | all lines (existing + new) copied into the new version | **only new lines inserted** (existing untouched → no duplicates) |
| Price summary | from payload | old rows deleted, recomputed rows inserted |
| Milestones | from payload (amount = % × new total), else copied from source | existing rows updated by `id`, new rows inserted |
| Response | `{"status":"success","action":"create","estimate_id":"<new ID>","version":"V2","version_no":2}` | `{"status":"success","action":"update","estimate_id":"<ID>","version":"V1","version_no":1}` |

Errors: `INVALID`, `NOT_FOUND`, `NO_CHANGES`, `CREATE_FAILED`, `EXCEPTION` → the widget shows only *"The version could not be saved. Please try again or contact the administrator."* (details in the console) and keeps the unsaved lines.

**After success** (also for the pipeline stage update): a toast — *"New version V2 added successfully."* / *"Version V1 updated successfully."* / *"Deal stage updated to …"* — for 3 s, then the widget reloads in the same view (tab, open panel, display currency; after Create the new version is selected).

Optional (better than name matching): add `"ids":{"vendor":"…","category":"…","type":"…","brand":"…","sku":"…","uom":"…","currency":"…"}` to each line of `get_work_packages`, and `"ids":{…}` to each SKU-options item — the widget forwards them as the lookup `ID`s.

---

## 13. Cost line items, SKU cascade, Save Changes / Update / Duplicate Quote (07-Oct-2026)

### 13.1 Cost line items
- Every Creator line has ✎ **Edit** and ✕ **Delete**; an edited line can be ↺ **Reverted**. New lines (**Add Cost Line Item**) are editable at once; several can be added.
- A work package without lines shows *"No costing line items added yet."* with an add button; a version without any line gets one work package (WP01 · General).
- Creator lines are never changed in place: edits are kept as copies until **Save Changes / Update**. Totals, KPIs, summary and PDF always use the edited view.

### 13.2 Category → Type → Brand → Model → SKU (`Widget_Get_Option_SKU_Included_ALL`, GET, param `quo_data`)
Your function [`Widget.get_sku_options`] is used **as is**: `{"category_id","type_id","brand_id","model"}` (IDs or names) → `{selected, categories, types, brands, models, skus}`.
- Dropdown values come only from that response (never hard-coded); each selection is cached, so going back and forth does not call Creator again.
- **Any filter change clears the SKU at once** (and the description/vendor/UoM/warranty/cost it filled); the server's `selected` then decides which other filters stay valid — invalid ones are cleared, the next levels refresh.
- **SKU** is a search box: it shows the first 50 matches and filters by SKU, item name and description as you type (tested with 130 SKUs). Picking fills description, vendor, UoM, warranty (`warranty_years`) and unit cost (`unit_cost_sar` or `unit_cost_aed` by the Estimate currency); price = cost × (1 + markup).

### 13.3 Which action is sent (`Widget_Create_Update_Quote`, POST, param `response`)
| What changed in the selected version | Button | `action` | Result |
|---|---|---|---|
| nothing (or values set back to the original) | — | — | nothing is sent |
| only **first values** (an empty field filled; lines added to a version with no lines) | **Update** | `update` | same record, same version |
| an existing value changed/cleared, a line deleted, or lines added next to existing ones | **Save Changes** | `create` | new record, same Quote No → next version (V.2 → V.3); the new version is opened |
| any time | **Duplicate Quote** | `duplicate` | new Quote: new Quote No, no versions copied; the new Quote is opened |

Payload lines: `create`/`duplicate` = every current line (deleted ones left out, edits applied); `update` = new lines + edited lines (`"id"`, `"edited":true`).
Function: [`creator/Widget.createupdateestimate.dg`](creator/Widget.createupdateestimate.dg) (returns a map; re-save the Custom API).

### 13.4 Required workflow change
[`creator/Workflow.On_Create_Success_Estimate.dg`](creator/Workflow.On_Create_Success_Estimate.dg) — paste into the existing *On Create Success - Estimate* workflow:
1. group versions by **Quote_No** instead of **Deals** (otherwise a duplicated Quote on the same deal joins the original's versions);
2. add the 4 default milestones only when there are **none** (`== 0`; the current `> 0` doubles milestones on every new version).

### 13.5 Errors
Users only see *"Something went wrong. Please contact the administrator."* The console keeps a collapsed group per failed call: function, Custom API, method, action, request, payload, response, error.


---

## 14. Version control by Deal, Duplicate popup, pipeline steps (07-Oct-2026 — supersedes §13.3–13.4)

**Fix for "Error at line 172 … Invalid statement found":** the long function passed comparisons straight into `put(…)` / field assignments and used a REST round-trip. It is replaced by a compact version ([`creator/Widget.createupdateestimate.dg`](creator/Widget.createupdateestimate.dg), ~350 lines, no comments, `insert into` only).

### 14.1 Update Changes (`Widget_Create_Update_Quote`, POST, param `response`)
| Change | `action` | Function does |
|---|---|---|
| first values only (empty → value, lines added to a version with none) | `update` | updates the same Estimate (edited lines by `id`, new lines inserted, Price Summary replaced, milestones by `id`) — no new version |
| an existing value changed / line deleted / lines added next to existing ones | `create` | inserts a new Estimate for the **same Deal** with all current lines, then renumbers **that Deal's** estimates by creation date (`Version_No`, `Version = "V." + n`, `Versions`), newest = `Latest_version` |
| nothing | — | nothing is sent |

Versions are grouped **only by Deal** (never Quote_No). Different Deals never mix; numbering is recomputed from the Deal's history, so it never repeats.

### 14.2 Duplicate
Button **Duplicate** (beside Update Changes) opens a popup: **Deal \*** (searched live in CRM through the existing `Widget_Deal_Stage` API, new action `deals`), **Project reference \***, **Quote date \***. Nothing is sent until all three are valid.
Payload adds `"duplicate":{"deal_id","deal_name","project_reference","date":"dd-MMM-yyyy"}`. The function creates the new Estimate against that Deal (Account, Contact, Owner, Stage read from the CRM deal), a **new Quote No** (`Creator.AutoGenerateNo("Estimate")`), copies lines / scopes / milestones / summary, never the old version links, then numbers the selected Deal's versions. The widget reloads on the new quotation.
Deal search: [`creator/Widget.deal_stage.dg`](creator/Widget.deal_stage.dg) — your function plus `{"ID","action":"deals","search":"…"}` → `{"status":"success","deals":[{"id","name","account","stage"}]}` (25 per call, `starts_with` on Deal name).

### 14.3 Pipeline
Each step is its own button: hover highlights only that step ("✎ Set stage") and never opens anything; click opens the stage popup with that step pre-selected (CRM value with the same name, else the CRM value whose alias is that step, e.g. Contract Negotiation → Negotiation/Review). Steps with no CRM value say so. Colours are one step brighter, same meaning per stage.

### 14.4 Messages
Users: *"Something went wrong. Please contact the administrator."* / *"Unable to create the duplicate quotation. Please contact the administrator."* Console: function, Custom API, action, payload, response, error.

### 14.5 Workflow (recommended)
[`creator/Workflow.On_Create_Success_Estimate.dg`](creator/Workflow.On_Create_Success_Estimate.dg) keeps Deal grouping and fixes two bugs for records added from the form: default milestones only when there are none (`== 0`), and `Latest_version` cleared only within the same Deal (today it clears every Deal's latest flag).
