# Builds Estimate_Detail_Layout.json for the Zoho Creator Canvas builder (Report > Design > Detail View > Import JSON).
# Same structure as a layout exported from Creator; field slots are placeholders ("zc_field") mapped after import.
import json, os

slots = []          # mapping guide: (no, field, where)

def pos(x, y, w, h, fixed=False, depth=1):
    p = {"start_x": x, "depth": depth, "end_x": x + w, "start_y": y, "width": w, "height": h}
    return p

def section(x, y, w, h, style, children, fixed=False):
    p = pos(x, y, w, h)
    if not fixed: p.update(min_left=x, min_top=12)
    v = {"style": {"default": style}, "position": p, "class": "zc-lsection"}
    if fixed: v["fixed"] = True
    return {"ui": {"value": v}, "children": children, "theme": "Custom Layout", "type": "component"}

def text(x, y, w, h, value, style):
    return {"ui": {"autoheight": False, "value": {"style": {"default": style}, "fixed": True, "position": pos(x, y, w, h), "class": "", "value": value}},
            "children": [], "theme": "Static Text", "type": "component"}

def icon(x, y, size, name, color):
    return {"ui": {"value": {"icon": name, "style": {"default": {"color": color, "font_size": str(size) + "px"}}, "fixed": True,
                             "position": pos(x, y, size, size), "class": "zc-ta-center"}}, "children": [], "theme": "Static Icon", "type": "component"}

def field(x, y, w, h, field_name, where, value_style, label_style, holder_style=None, datatype="text"):
    slots.append((len(slots) + 1, field_name, where))
    holder = {"border": "none", "padding": "0", "background_color": "rgba(0,0,0,0)", "flex_direction": "column"}
    if holder_style: holder.update(holder_style)
    return {"ui": {"field": {"style": {"default": value_style}, "class": ""},
                   "holder": {"style": {"default": holder}, "class": ""},
                   "label": {"style": {"default": label_style}, "class": ""},
                   "value": {"style": {"default": {}}, "fixed": True, "position": pos(x, y, w, h), "class": "zcanvas-field"}},
            "datatype": datatype, "children": [], "id": "zc_field", "type": "field"}

def table(x, y, w, names, where, row_h=46, label_pct=42):
    rows = []
    for i, (name, dt) in enumerate(names):
        slots.append((len(slots) + 1, name, where))
        rows.append({"ui": {"value": {"style": {}, "position": pos(0, i * row_h, w, row_h), "class": "zcanvas-row"}},
                     "children": [{"ui": {
                         "field": {"style": {"default": {"border": "none", "border_bottom": "1px solid rgb(241, 243, 247)", "font_weight": "600", "color": "rgb(30, 41, 59)",
                                                          "background_color": "rgba(0,0,0,0)", "font_size": "14px", "padding_top": "13px", "padding_bottom": "12px", "padding_right": "16px"}},
                                   "class": "zc-ta-right"},
                         "holder": {"style": {}, "class": ""},
                         "label": {"style": {"default": {"font_weight": "500", "border": "none", "border_bottom": "1px solid rgb(241, 243, 247)", "padding_left": "18px",
                                                          "color": "rgb(100, 116, 139)", "background_color": "rgba(0,0,0,0)", "font_size": "13px",
                                                          "padding_top": "13px", "padding_bottom": "12px"}}, "class": "zc-ta-left"},
                         "value": {"style": {"default": {}}, "position": pos(0, 0, w, row_h), "class": "zcanvas-field"}},
                         "datatype": dt, "children": [], "id": "zc_field", "type": "field"}],
                     "type": "row"})
    return {"ui": {"value": {"layoutstyle": {"field": {"width": "100%"}, "row": {"height": str(row_h) + "px"}, "inner": [{"percent": label_pct}]},
                             "style": {"default": {"border": "none"}}, "position": pos(x, y, w, row_h * len(names)), "class": "zclayout-table"}},
            "children": rows, "theme": "Table Layout", "type": "component"}

def related(x, y, w, h, name, where):
    slots.append((len(slots) + 1, name + " (related list)", where))
    return {"ui": {"value": {"style": {"default": {"border": "0px solid rgb(0, 0, 0)", "padding": "0px", "box_shadow": "0px 0px 0px 0px rgb(0, 0, 0)"}},
                             "position": pos(x, y, w, h), "class": "zc-list-component", "related_list": True, "editorclass": "zcanvas-loading-component"}},
            "children": [{"ui": {"context": {"table-label-selector": {}, "table-value-selector": {}, "title-selector": {}},
                                 "value": {"style": {}, "position": pos(0, 0, w, h)}},
                          "children": [], "theme": "Table Layout", "id": "zc_relatedList", "type": "relatedlist", "theme_type": "Summary"}],
            "theme": "Custom Layout", "type": "component", "related_list": True}

def tabs(x, y, w, h, tab_list):
    tab_h = h - 70
    kids = []
    for i, (name, ic, children) in enumerate(tab_list):
        kids.append({"ui": {"value": {"name": name, "icon": ic, "style": {}, "position": dict(pos(15, 15 + i * tab_h, w - 32, tab_h), order=i), "class": "zc-tab-section"}},
                     "children": children, "theme": "Custom Layout", "type": "component"})
    return {"ui": {"value": {"layoutstyle": {"container": {"default": {"border": "1px solid rgb(232, 235, 243)", "border_radius": "14px", "background_color": "rgb(255, 255, 255)",
                                                                       "box_shadow": "0px 8px 24px -18px rgba(30, 41, 90, 0.35)"}},
                                             "editor": {"default": {"padding": "15px"}},
                                             "active": {"font_weight": "700", "color": "rgb(58, 79, 201)"}},
                             "style": {"default": {}}, "position": pos(x, y, w, h)}},
            "children": kids, "theme": "Tab Layout", "type": "component"}

# ---------- palette ----------
INK, MUTED = "rgb(30, 41, 59)", "rgb(100, 116, 139)"
CARD = {"border": "1px solid rgb(232, 235, 243)", "border_radius": "14px", "background_color": "rgb(255, 255, 255)",
        "box_shadow": "0px 8px 24px -18px rgba(30, 41, 90, 0.35)"}
WHITE_LABEL = {"font_weight": "500", "color": "rgba(255, 255, 255, 0.78)", "background_color": "rgba(0,0,0,0)", "font_size": "12px", "padding_left": "0px", "padding_bottom": "4px"}
TITLE = {"font_weight": "700", "color": INK, "font_size": "15px", "padding": "0"}

W = 864
children = []
y = 16

# 1. Hero
hero_h = 170
children.append(section(16, y, 832, hero_h, {"border": "none", "border_radius": "18px",
    "background_image": "linear-gradient(120deg, rgb(43, 58, 158) 0%, rgb(58, 79, 201) 45%, rgb(123, 79, 214) 100%)",
    "background_color": "rgb(58, 79, 201)", "box_shadow": "0px 18px 36px -20px rgba(43, 58, 158, 0.75)"}, [
    text(28, 20, 300, 18, "QUOTATION", {"font_weight": "700", "color": "rgba(255, 255, 255, 0.72)", "font_size": "12px", "padding": "0"}),
    field(28, 42, 500, 64, "Deal Name (Deals)", "Header - big title",
          {"font_weight": "800", "color": "rgb(255, 255, 255)", "background_color": "rgba(0,0,0,0)", "font_size": "26px", "white-space": "nowrap", "overflow": "hidden", "text-overflow": "ellipsis"},
          WHITE_LABEL),
    field(28, 112, 500, 46, "Contact Name (Contacts)", "Header - under the title",
          {"font_weight": "600", "color": "rgba(255, 255, 255, 0.95)", "background_color": "rgba(0,0,0,0)", "font_size": "15px"}, WHITE_LABEL),
    field(572, 22, 232, 58, "Project Reference", "Header - right pill 1",
          {"font_weight": "700", "color": "rgb(255, 255, 255)", "background_color": "rgba(0,0,0,0)", "font_size": "16px"}, WHITE_LABEL,
          {"background_color": "rgba(255, 255, 255, 0.16)", "border_radius": "12px", "padding": "6px 14px"}),
    field(572, 92, 232, 58, "Date", "Header - right pill 2",
          {"font_weight": "700", "color": "rgb(255, 255, 255)", "background_color": "rgba(0,0,0,0)", "font_size": "16px"}, WHITE_LABEL,
          {"background_color": "rgba(255, 255, 255, 0.16)", "border_radius": "12px", "padding": "6px 14px"}, datatype="creator-date"),
]))
y += hero_h + 16

# 2. Money cards (gradient)
kpis = [("Total Cost", "rgb(92, 109, 140)", "rgb(148, 166, 196)", "zc-li-solid files-archive-3d-content"),
        ("Sub Total", "rgb(11, 139, 163)", "rgb(44, 199, 219)", "zc-li-solid business-goal-65"),
        ("Total", "rgb(58, 79, 201)", "rgb(91, 124, 250)", "zc-li-solid business-goal-65"),
        ("Gross Margin", "rgb(19, 154, 87)", "rgb(63, 209, 138)", "zc-li-solid business-goal-65")]
kw, kh = 196, 104
for i, (name, deep, light, ic) in enumerate(kpis):
    children.append(section(16 + i * (kw + 16), y, kw, kh, {"border": "none", "border_radius": "16px",
        "background_image": "linear-gradient(135deg, " + light + " 0%, " + deep + " 100%)", "background_color": deep,
        "box_shadow": "0px 14px 26px -18px " + deep.replace("rgb", "rgba").replace(")", ", 0.9)")}, [
        icon(kw - 34, 16, 18, ic, "rgba(255, 255, 255, 0.85)"),
        field(16, 16, kw - 56, 74, name, "Money card " + str(i + 1),
              {"font_weight": "800", "color": "rgb(255, 255, 255)", "background_color": "rgba(0,0,0,0)", "font_size": "21px", "white-space": "nowrap", "overflow": "hidden", "text-overflow": "ellipsis"},
              {"font_weight": "600", "color": "rgba(255, 255, 255, 0.86)", "background_color": "rgba(0,0,0,0)", "font_size": "12px", "padding_left": "0px", "padding_bottom": "6px"}),
    ]))
y += kh + 14

# 3. Info chips (soft tinted)
chips = [("Country", "rgb(239, 244, 255)", "rgb(47, 111, 224)"), ("Currency", "rgb(236, 250, 252)", "rgb(11, 139, 163)"),
         ("Version", "rgb(243, 240, 253)", "rgb(123, 79, 214)"), ("Account Name (Accounts)", "rgb(238, 249, 242)", "rgb(19, 154, 87)")]
cw, chh = 196, 70
for i, (name, bg, ink) in enumerate(chips):
    children.append(section(16 + i * (cw + 16), y, cw, chh, {"border": "1px solid rgba(15, 23, 42, 0.06)", "border_radius": "14px", "background_color": bg}, [
        section(0, 12, 4, chh - 24, {"border": "none", "background_color": ink, "border_radius": "0px 4px 4px 0px"}, [], fixed=True),
        field(16, 10, cw - 28, 52, name, "Info chip " + str(i + 1),
              {"font_weight": "700", "color": ink, "background_color": "rgba(0,0,0,0)", "font_size": "16px", "white-space": "nowrap", "overflow": "hidden", "text-overflow": "ellipsis"},
              {"font_weight": "600", "color": MUTED, "background_color": "rgba(0,0,0,0)", "font_size": "12px", "padding_left": "0px", "padding_bottom": "4px"}),
    ]))
y += chh + 18

# 4. Two info cards
rows_a = [("Deal Owner", "text"), ("Status", "text"), ("Quote No", "text"), ("Customer Name", "text"), ("Deal Stage", "text"), ("Latest version", "text")]
rows_b = [("Version No", "text"), ("Country Name", "text"), ("Country Code", "text"), ("Quote No - Books", "text"), ("Books Quote ID", "text"), ("Added Time / any extra field", "text")]
ch = 64 + 46 * 6 + 14
for col, (title, ic, rows, accent) in enumerate([("Client & Deal", "zc-li-solid users-single-05", rows_a, "rgb(47, 111, 224)"),
                                                ("Quote Details", "zc-li-solid files-archive-3d-content", rows_b, "rgb(123, 79, 214)")]):
    children.append(section(16 + col * 424, y, 408, ch, CARD, [
        section(0, 0, 408, 4, {"border": "none", "background_color": accent, "border_radius": "14px 14px 0px 0px"}, [], fixed=True),
        icon(22, 26, 16, ic, accent),
        text(48, 22, 320, 24, title, TITLE),
        table(6, 58, 396, rows, title),
    ]))
y += ch + 18

# 4. Costing tabs
th = 470
children.append(text(18, y, 400, 24, "Costing & Payment", {"font_weight": "700", "color": INK, "font_size": "16px", "padding": "0"}))
y += 30
children.append(tabs(16, y, 832, th, [
    ("Cost Line Items", "zc-li-solid business-goal-65", [related(1, 1, 794, 400, "Costing Line", "Tab 1 - Cost Line Items")]),
    ("Price Summary", "zc-li-solid files-archive-3d-content", [related(1, 1, 794, 400, "Price Summary", "Tab 2 - Price Summary")]),
    ("Payment Milestones", "zc-li-solid travel-white-house", [related(1, 1, 794, 400, "Payment Milestone", "Tab 3 - Payment Milestones")]),
]))
y += th + 22

# 5. Scope tabs
sh = 320
scope_fields = [("Audio Visual", "Audio Visual Scope"), ("Software License", "Software License Scope"), ("Digital Signature", "Digital Signature Scope"),
                ("Maintenance Contract", "Maintainence Contract Scope"), ("Terms & Conditions", "Terms and Conditions")]
children.append(text(18, y, 400, 24, "Scope of Work", {"font_weight": "700", "color": INK, "font_size": "16px", "padding": "0"}))
y += 30
children.append(tabs(16, y, 832, sh, [
    (label, "zc-li-solid travel-temple-02", [field(8, 8, 778, sh - 100, fname, "Scope tab - " + label,
        {"font_weight": "400", "color": "rgb(51, 65, 85)", "background_color": "rgba(0,0,0,0)", "font_size": "14px"},
        {"font_weight": "600", "color": MUTED, "background_color": "rgba(0,0,0,0)", "font_size": "12px", "padding_left": "0px", "padding_bottom": "8px"},
        datatype="text-area")])
    for label, fname in scope_fields]))
y += sh + 22

# 6. Quote History
hh = 280
children.append(section(16, y, 832, hh, CARD, [
    section(0, 0, 832, 4, {"border": "none", "background_color": "rgb(217, 154, 30)", "border_radius": "14px 14px 0px 0px"}, []),
    icon(22, 26, 16, "zc-li-solid users-2-contacts-44", "rgb(217, 154, 30)"),
    text(48, 22, 400, 24, "Quote History", TITLE),
    field(22, 60, 788, hh - 80, "History Notes", "Quote History card",
          {"font_weight": "400", "color": "rgb(51, 65, 85)", "background_color": "rgb(255, 250, 238)", "font_size": "13px", "padding": "12px", "border_radius": "10px"},
          {"font_weight": "600", "color": MUTED, "background_color": "rgba(0,0,0,0)", "font_size": "12px", "padding_left": "0px", "padding_bottom": "8px"},
          datatype="text-area"),
]))
y += hh + 24

layout = {"ui": {"value": {"style": {"default": {"background_color": "rgb(246, 247, 251)"}},
                           "position": {"start_x": 0, "depth": 1, "end_x": W + 20, "start_y": 0, "width": W, "height": y}}},
          "children": children, "name": "Estimate - Premium Detail View"}

out = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(out, "Estimate_Detail_Layout.json"), "w") as f:
    json.dump(layout, f, indent=2)
with open(os.path.join(out, "FIELD_MAPPING.md"), "w") as f:
    f.write("# Estimate detail view - field mapping\n\nAfter **Import JSON**, click each empty field slot in the canvas and pick the Estimate field below.\n"
            "Slots are listed top to bottom, left to right.\n\n| # | Where on the layout | Estimate field |\n|---|---|---|\n")
    for no, name, where in slots:
        f.write("| " + str(no) + " | " + where + " | `" + name + "` |\n")
print("height", y, "slots", len(slots))
