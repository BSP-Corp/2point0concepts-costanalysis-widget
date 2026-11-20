# Cost Analysis widget — Zoho Creator functions to fetch the data

v0.1 is static (`src/data/staticCostAnalysis.js`). Those two objects **are** the response contracts below: going live means creating the two Custom APIs, then setting `DATA_SOURCE = 'creator'` in `src/config/constants.js`. No component changes.

## 1. Root cause: what MVP1 Creator does not hold yet

The client screen needs data the MVP1 app (`build_ds.py`) does not store. These must exist before the functions can return real values:

| Screen element | MVP1 today | Needed |
|---|---|---|
| Summary by 6 categories (2point0 Services, Hardware, Software, Outsourced Services, Logistics, Internal Services) | Lines only have `Line_Type` (Hardware / Service); `Hardware.Category` is the 3-level classification lookup | Dropdown `Summary_Category` (6 values) on `Hardware`, snapshotted on `SF_Estimate_Line.Summary_Category` when the item is picked |
| Entity SAUDI, currency SAR | Single entity, AED only | `Estimate.Entity` (UAE / SAUDI) and `Estimate.Currency` (lookup `Currency`) |
| Deal owner, account, site, CRM stage | `Estimate.Salesperson`, `Customer`, `CRM_Deal_ID`, no stage | `Estimate.CRM_Stage` + `Estimate.Site`, refreshed from CRM (see F3) |
| Payment milestones | none | Subform `SF_Payment_Milestone` on `Estimate_Version`: `Milestone_No`, `Percentage`, `Terms` |
| Scope of work | per work package only (`Scope_Description`) | `Estimate_Version.Scope_Of_Work` (multi line) |
| AMC / Software selections | none | Subform `SF_Service_Selection` on `Estimate_Version`: `Kind` (AMC / Software), `Item` (→ Hardware), `Provider`, `Coverage`, `License_Model`, `Annual_Value`, `Duration_Months` |
| Quotes (QT-26091-V1, status, total, dates, file) | none | Form `Quotation`: `Quote_No`, `Estimate`, `Estimate_Version`, `Status` (Draft / Issued / Accepted / Rejected), `Total`, `Generated_On`, `Sent_On`, `Status_Updated_On`, `Quote_File` |
| Line vendor / brand / model / SKU / UoM / warranty | via `Item` (→ Hardware) | nothing new: read through `ln.Item` |

**Margin definition to confirm (H1):** the client screen uses margin = profit ÷ price before discount, bands 30 / 40 / 50 %. MVP1 stores `Margin_Pct` on the net after discount. Pick one rule before going live.

## 2. Performance design

- **One Custom API call for the first paint** (F1): header, summary, readiness, milestones, scope, AMC, software, proposals. Category totals are aggregated in Deluge, so lines are not sent for the summary.
- **Work packages load lazily** (F2): only when the Work Packages tab or the BOQ panel opens. Cached per version for the session.
- **No CRM call on load**: the stage is read from the cached `Estimate.CRM_Stage` (F3 keeps it fresh).
- Deluge iterates subform rows (`wp.Lines`) instead of querying lines again: one query per work package list, none per line.
- Widget side: 54 kB gzip bundle, no chart or UI library, no web font, CSS-only bars, memoised components, no polling, no timers on the data path.

## 3. Functions

All Custom API functions take **one `string payload`** (JSON) and return `{status, code, message, …}`. Custom API: POST, All users, rights checked inside the function. IDs travel as strings and are converted with `.toLong()` where used. **Re-save the Custom API after any change to its function.**

| # | Function | Custom API | Called | Payload | Returns |
|---|---|---|---|---|---|
| F1 | `string Widget.get_cost_analysis(string payload)` | `cost_analysis_bundle` | page load | `{"estimate_id":"…","version_id":"…"}` (version optional → latest) | `BUNDLE` contract |
| F2 | `string Widget.get_work_packages(string payload)` | `cost_analysis_wps` | Work Packages tab / BOQ panel | `{"version_id":"…"}` | `WORK_PACKAGES` contract |
| F3 | `void Core.sync_crm_stage(int estimate_id)` | — (workflow / schedule) | CRM deal stage change (CRM workflow → Creator) or daily schedule | — | writes `Estimate.CRM_Stage` |
| H1 | `map Core.cw_context(int estimate_id)` | — | inside F1 | — | user (User_Master by `zoho.loginuserid`), entity, currency, `isDealOwner` |
| H2 | `map Core.cw_category_totals(int version_id)` | — | inside F1, once per version | — | `{category: {cost, price}}` |
| H3 | `map Core.cw_readiness(int version_id)` | — | inside F1 | — | `{boq, milestones, scope, boqIssues}` |
| H4 | `list Core.cw_quotes(int estimate_id)` | — | inside F1 | — | quotes, newest first |

Later (not in the static widget): `Widget.generate_quote`, `Widget.mark_quote_sent`, `Widget.set_quote_status`, `Widget.approve_quote` — each dry-run → confirm → fix.

### Response contract F1 (`BUNDLE`)

```json
{
  "status": "success",
  "context": { "user": {"name":"", "email":""}, "entity": "SAUDI", "currency": "SAR", "isDealOwner": false },
  "deal": { "id":"", "crmDealId":"", "title":"", "owner":"", "accountName":"", "site":"", "stage":"Quote Request" },
  "costing": {
    "id":"", "name":"", "currentVersionId":"",
    "versions": [ { "id":"", "version":1, "name":"", "isCurrent":true, "createdAt":"ISO-8601",
                    "categoryTotals": [ {"category":"Hardware","cost":2520,"price":7560} ] } ],
    "readiness": { "boq": false, "milestones": true, "scope": true },
    "boqIssues": [ {"lineId":"", "label":"", "missing":["Brand","Model"]} ],
    "paymentTerms": [ {"id":"", "milestone":1, "percentage":70, "terms":""} ],
    "scopeOfWork": "",
    "amcSelections": [ {"id":"", "title":"", "provider":"", "coverage":"", "annualValue":0, "durationMonths":12} ],
    "softwareSelections": [ {"id":"", "product":"", "vendor":"", "licenseModel":"", "annualCost":0, "durationMonths":12} ],
    "quotes": [ {"id":"", "quoteNumber":"", "version":1, "versionId":"", "status":"Accepted",
                 "createdAt":"ISO-8601", "statusUpdatedAt":"ISO-8601", "total":0, "sentAt":"", "fileUrl":""} ]
  }
}
```

Numbers are numbers (not strings), rounded to 2 dp. Dates are ISO-8601 **with offset** so the browser shows them in the user's local time.

### Response contract F2 (`WORK_PACKAGES`)

```json
{
  "status": "success", "versionId": "",
  "workPackages": [ {"id":"", "code":"AV01", "name":""} ],
  "lines": [ {"id":"", "workPackageId":"", "category":"Hardware", "type":"", "vendor":"", "brand":"", "model":"",
              "sku":"", "description":"", "uom":"", "warranty":"", "extendedWarranty":"",
              "quantity":3, "unitCost":840, "markup":200, "unitPrice":2520} ]
}
```

### Error codes (stable, shown by the widget)

`INVALID` (bad payload) · `NOT_FOUND` (estimate / version) · `FORBIDDEN` (no User_Master record) · `EXCEPTION`.

## 4. Deluge skeletons (to adapt once the fields of §1 exist)

Rules: no typed declarations, no `while`, one terminal `return`, empty lookup `== null`, signature with lower-case types.

```deluge
string Widget.get_cost_analysis(string payload)
{
	// Payload: {"estimate_id":"<ID>","version_id":"<ID, optional>"}
	response = Map();
	stop = false;
	try
	{
		p = ifnull(payload,"{}").toString().toMap();
		est_str = ifnull(p.get("estimate_id"),"").toString();
		ver_str = ifnull(p.get("version_id"),"").toString();
		if(est_str == "" && ver_str == "")
		{
			response.put("status","error");
			response.put("code","INVALID");
			response.put("message","estimate_id or version_id is required");
			stop = true;
		}
		if(!stop)
		{
			// Resolve the version first, then its estimate
			if(ver_str != "")
			{
				ver = Estimate_Version[ID == ver_str.toLong()];
			}
			else
			{
				ver = Estimate_Version[Estimate == est_str.toLong() && Is_Latest == true];
			}
			if(ver.count() == 0)
			{
				response.put("status","error");
				response.put("code","NOT_FOUND");
				response.put("message","Cost analysis not found");
				stop = true;
			}
		}
		if(!stop)
		{
			est = Estimate[ID == ver.Estimate];
			response.put("status","success");
			response.put("context",thisapp.Core.cw_context(est.ID));
			deal = Map();
			deal.put("id",ifnull(est.PR_Number,est.Estimate_No));
			deal.put("crmDealId",ifnull(est.CRM_Deal_ID,""));
			deal.put("title",ifnull(est.Deal_Name,est.Estimate_Title));
			owner_name = "";
			if(est.Salesperson != null)
			{
				sp = User_Master[ID == est.Salesperson];
				owner_name = sp.Full_Name;
			}
			deal.put("owner",owner_name);
			cust = Customer[ID == est.Customer];
			deal.put("accountName",cust.Customer_Name);
			deal.put("site",ifnull(est.Site,""));            // new field
			deal.put("stage",ifnull(est.CRM_Stage,""));      // new field, kept fresh by Core.sync_crm_stage
			response.put("deal",deal);

			costing = Map();
			costing.put("id",est.ID.toString());
			costing.put("name",est.Estimate_Title);
			costing.put("currentVersionId",ver.ID.toString());
			versions = List();
			for each  v in Estimate_Version[Estimate == est.ID] sort by Version_No desc
			{
				vm = Map();
				vm.put("id",v.ID.toString());
				vm.put("version",v.Version_No);
				vm.put("name",ifnull(v.Version_Label,""));
				vm.put("isCurrent",v.Is_Latest);
				vm.put("createdAt",v.Added_Time.toString("yyyy-MM-dd'T'HH:mm:ssXXX"));   // verify the offset pattern on first run
				vm.put("categoryTotals",thisapp.Core.cw_category_totals(v.ID).get("rows"));
				versions.add(vm);
			}
			costing.put("versions",versions);
			rd = thisapp.Core.cw_readiness(ver.ID);
			costing.put("readiness",rd.get("readiness"));
			costing.put("boqIssues",rd.get("boqIssues"));
			// paymentTerms, scopeOfWork, amcSelections, softwareSelections: read from the new subforms on ver (§1)
			costing.put("quotes",thisapp.Core.cw_quotes(est.ID));
			response.put("costing",costing);
		}
	}
	catch (e)
	{
		response.put("status","error");
		response.put("code","EXCEPTION");
		response.put("message",e.toString());
	}
	return response.toString();
}
```

```deluge
map Core.cw_category_totals(int version_id)
{
	// Σ qty × unit cost and Σ qty × unit sell per Summary_Category, one pass over the subform rows
	acc = Map();
	for each  wp in Work_Package[Estimate_Version == version_id]
	{
		for each  ln in wp.Lines
		{
			cat = ifnull(ln.Summary_Category,"Hardware");    // new field (§1)
			if(!acc.containKey(cat))
			{
				acc.put(cat,{"cost":0.0,"price":0.0});
			}
			t = acc.get(cat);
			t.put("cost",t.get("cost") + ifnull(ln.Total_Cost,0.0));
			t.put("price",t.get("price") + ifnull(ln.Total_Sell,0.0));
		}
	}
	rows = List();
	for each  k in acc.keys()
	{
		r = Map();
		r.put("category",k);
		r.put("cost",acc.get(k).get("cost").round(2));
		r.put("price",acc.get(k).get("price").round(2));
		rows.add(r);
	}
	out = Map();
	out.put("rows",rows);
	return out;
}
```

`Widget.get_work_packages` follows the same shape: one `for each wp in Work_Package[Estimate_Version == vid] sort by WP_Seq`, then `for each ln in wp.Lines`, reading vendor / brand / model / SKU / UoM / warranty through `itm = Hardware[ID == ln.Item]` (cache items in a Map keyed by ID to avoid repeated reads of the same item).

## 5. Creator setup checklist

1. Create the fields and forms of §1 (or add them to `build_ds.py` while in generator mode, then rebuild and re-import).
2. Paste F1, F2 and H1–H4 with their signatures; create Custom APIs `cost_analysis_bundle` and `cost_analysis_wps` (POST, All users).
3. Page `Cost_Analysis` with the widget; open it as `#Page:Cost_Analysis?estimate_id=<ID>` (or `version_id`).
4. Set `DATA_SOURCE = 'creator'`, `npm run pack`, re-upload the zip.
