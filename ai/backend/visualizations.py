"""Data prep for advanced visualizations.

All chart payloads are computed here as JSON-friendly dictionaries.
The React UI then renders them with custom SVG components.
"""
import numpy as np
import pandas as pd

from analysis import get_columns


# ----- Geographic centroids for common regions ----------------------
# Used to bubble-plot revenue on a stylized world map.
REGION_COORDS = {
    # US regions
    "north":      {"lat": 45.0,  "lng": -93.0,  "country": "US"},
    "south":      {"lat": 32.0,  "lng": -86.0,  "country": "US"},
    "east":       {"lat": 41.0,  "lng": -75.0,  "country": "US"},
    "west":       {"lat": 37.0,  "lng": -120.0, "country": "US"},
    "central":    {"lat": 40.0,  "lng": -98.0,  "country": "US"},
    "northeast":  {"lat": 42.0,  "lng": -73.0,  "country": "US"},
    "southeast":  {"lat": 33.0,  "lng": -83.0,  "country": "US"},
    "midwest":    {"lat": 41.5,  "lng": -90.0,  "country": "US"},
    "southwest":  {"lat": 33.5,  "lng": -105.0, "country": "US"},
    "northwest":  {"lat": 47.0,  "lng": -120.0, "country": "US"},
    # Countries
    "usa":        {"lat": 39.0,  "lng": -98.0,  "country": "US"},
    "united states": {"lat": 39.0, "lng": -98.0, "country": "US"},
    "canada":     {"lat": 56.0,  "lng": -106.0, "country": "CA"},
    "mexico":     {"lat": 23.0,  "lng": -102.0, "country": "MX"},
    "uk":         {"lat": 55.0,  "lng": -3.0,   "country": "GB"},
    "united kingdom": {"lat": 55.0, "lng": -3.0, "country": "GB"},
    "germany":    {"lat": 51.0,  "lng": 9.0,    "country": "DE"},
    "france":     {"lat": 46.0,  "lng": 2.0,    "country": "FR"},
    "spain":      {"lat": 40.0,  "lng": -3.0,   "country": "ES"},
    "italy":      {"lat": 42.5,  "lng": 12.5,   "country": "IT"},
    "india":      {"lat": 22.0,  "lng": 79.0,   "country": "IN"},
    "china":      {"lat": 35.0,  "lng": 104.0,  "country": "CN"},
    "japan":      {"lat": 36.0,  "lng": 138.0,  "country": "JP"},
    "australia":  {"lat": -25.0, "lng": 133.0,  "country": "AU"},
    "brazil":     {"lat": -14.0, "lng": -51.0,  "country": "BR"},
}


def heatmap_data(df):
    """Correlation matrix of numeric columns (used for the heatmap)."""
    num = df.select_dtypes(include=[np.number])
    if num.shape[1] < 2:
        return {"available": False, "note": "Need at least 2 numeric columns for a heatmap."}
    corr = num.corr().round(3)
    cols = list(corr.columns)
    matrix = corr.values.tolist()
    return {
        "available": True,
        "title": "Numeric Feature Correlation",
        "columns": cols,
        "matrix": matrix,
    }


def treemap_data(df, max_depth=2):
    """Hierarchical revenue tree: category -> product -> sub (if any)."""
    cols = get_columns(df)
    cat_col  = cols["category"]
    prod_col = cols["product"]
    rev_col  = cols["revenue"] or cols["quantity"]
    if not prod_col or not rev_col:
        return {"available": False, "note": "Need product + revenue/quantity columns."}

    def to_node(name, value, children):
        return {"name": str(name), "value": round(float(value), 2), "children": children}

    children = []
    if cat_col:
        grouped = df.groupby([cat_col, prod_col])[rev_col].sum().reset_index()
        for cat, sub in grouped.groupby(cat_col):
            sub_children = [
                {"name": str(r[prod_col]), "value": round(float(r[rev_col]), 2), "children": []}
                for _, r in sub.iterrows()
            ]
            cat_total = float(sub[rev_col].sum())
            children.append(to_node(cat, cat_total, sub_children))
        children.sort(key=lambda c: c["value"], reverse=True)
    else:
        for prod, val in df.groupby(prod_col)[rev_col].sum().sort_values(ascending=False).head(40).items():
            children.append({"name": str(prod), "value": round(float(val), 2), "children": []})

    return {
        "available": True,
        "name": "Revenue",
        "children": children,
    }


def sankey_data(df, top_n=6):
    """Region -> Category -> Product flow (top categories + products only)."""
    cols = get_columns(df)
    reg_col  = cols["region"]
    cat_col  = cols["category"]
    prod_col = cols["product"]
    rev_col  = cols["revenue"] or cols["quantity"]
    if not (reg_col and cat_col and prod_col and rev_col):
        return {"available": False, "note": "Need region + category + product + revenue columns."}

    work = df[[reg_col, cat_col, prod_col, rev_col]].dropna()
    if work.empty:
        return {"available": False, "note": "No data for Sankey."}

    top_cats = work.groupby(cat_col)[rev_col].sum().nlargest(top_n).index.tolist()
    top_prods = (
        work[work[cat_col].isin(top_cats)]
        .groupby(prod_col)[rev_col].sum()
        .nlargest(top_n)
        .index.tolist()
    )
    work = work[work[cat_col].isin(top_cats) & work[prod_col].isin(top_prods)]

    nodes = []
    node_index = {}

    def add_node(name):
        if name not in node_index:
            node_index[name] = len(nodes)
            nodes.append({"name": str(name)})
        return node_index[name]

    links_map = {}
    for _, r in work.iterrows():
        reg = str(r[reg_col])
        cat = str(r[cat_col])
        prod = str(r[prod_col])
        v = float(r[rev_col])
        if v <= 0:
            continue
        a = add_node(f"📍 {reg}")
        b = add_node(f"📦 {cat}")
        c = add_node(prod)
        links_map[(a, b)] = links_map.get((a, b), 0) + v
        links_map[(b, c)] = links_map.get((b, c), 0) + v

    links = [
        {"source": s, "target": t, "value": round(v, 2)}
        for (s, t), v in sorted(links_map.items(), key=lambda kv: kv[1], reverse=True)[:60]
    ]
    return {"available": True, "nodes": nodes, "links": links}


def geographic_data(df):
    """Region -> revenue / orders -> plot on a stylized world map."""
    cols = get_columns(df)
    reg_col  = cols["region"]
    rev_col  = cols["revenue"]
    qty_col  = cols["quantity"]
    cust_col = cols["customer"]
    if not reg_col:
        return {"available": False, "note": "Need a region/country column for the map."}

    grouped = df.groupby(reg_col).agg(
        revenue=(rev_col, "sum") if rev_col else (reg_col, "size"),
        orders =(reg_col, "size"),
        customers=(cust_col, "nunique") if cust_col else (reg_col, "size"),
    ).reset_index()
    if not rev_col:
        grouped = grouped.rename(columns={"revenue": "orders"})
        grouped["revenue"] = grouped["orders"] * 0.0

    points = []
    for _, row in grouped.iterrows():
        key = str(row[reg_col]).strip().lower()
        coord = REGION_COORDS.get(key)
        if not coord:
            continue
        points.append({
            "region":    str(row[reg_col]),
            "lat":       coord["lat"],
            "lng":       coord["lng"],
            "country":   coord["country"],
            "revenue":   round(float(row["revenue"]), 2),
            "orders":    int(row["orders"]),
            "customers": int(row["customers"]),
        })

    if not points:
        return {
            "available": False,
            "note": "No region names matched the geographic lookup. Recognized: " +
                    ", ".join(sorted(REGION_COORDS.keys())),
        }
    max_rev = max(p["revenue"] for p in points) or 1.0
    for p in points:
        p["intensity"] = round(p["revenue"] / max_rev, 4)
    return {
        "available": True,
        "points": points,
        "max_revenue": round(max_rev, 2),
    }


def funnel_data(df):
    """Synthetic conversion funnel.

    Computes a Customer / Repeat-Customer / High-Value / Champion funnel
    using RFM tiers.
    """
    from segmentation import rfm_segments
    cols = get_columns(df)
    if not cols["customer"] or not cols["revenue"]:
        return {"available": False, "note": "Need customer + revenue columns."}

    rfm = rfm_segments(df)
    if not rfm.get("available"):
        return {"available": False, "note": rfm.get("note", "RFM unavailable.")}

    total = rfm["total_customers"]
    if not total:
        return {"available": False, "note": "No customers."}

    by_name = {s["name"]: s["count"] for s in rfm["segments"]}

    def pct(n):
        return round((n / total) * 100.0, 1) if total else 0.0

    buyers     = total
    active     = by_name.get("Loyal", 0) + by_name.get("Champions", 0) + by_name.get("Potential Loyalists", 0) + by_name.get("New Customers", 0)
    repeat     = active
    high_value = by_name.get("Champions", 0) + by_name.get("Loyal", 0)
    champions  = by_name.get("Champions", 0)

    steps = [
        {"name": "All Customers",        "value": int(buyers),     "pct": pct(buyers)},
        {"name": "Active / Engaged",     "value": int(active),     "pct": pct(active)},
        {"name": "Repeat Buyers",        "value": int(repeat),     "pct": pct(repeat)},
        {"name": "High-Value",           "value": int(high_value), "pct": pct(high_value)},
        {"name": "Champions",            "value": int(champions),  "pct": pct(champions)},
    ]
    return {"available": True, "steps": steps}


def waterfall_data(df):
    """Revenue bridge: period-over-period delta decomposed by category."""
    cols = get_columns(df)
    rev_col  = cols["revenue"]
    cat_col  = cols["category"]
    date_col = cols["date"]
    if not (rev_col and date_col):
        return {"available": False, "note": "Need date + revenue columns."}

    work = df[[date_col, rev_col] + ([cat_col] if cat_col else [])].dropna()
    if work.empty:
        return {"available": False, "note": "No data for waterfall."}
    work[date_col] = pd.to_datetime(work[date_col], errors="coerce")
    work = work.dropna()
    if work.empty:
        return {"available": False, "note": "No valid dates."}

    work["period"] = work[date_col].dt.to_period("M")
    months = sorted(work["period"].unique())
    if len(months) < 2:
        return {"available": False, "note": "Need at least 2 months for a waterfall."}

    last, prev = months[-1], months[-2]
    last_df = work[work["period"] == last]
    prev_df = work[work["period"] == prev]

    last_total = float(last_df[rev_col].sum())
    prev_total = float(prev_df[rev_col].sum())

    items = [
        {"name": str(prev), "type": "total", "value": round(prev_total, 2)},
    ]
    if cat_col:
        prev_cats = prev_df.groupby(cat_col)[rev_col].sum()
        last_cats = last_df.groupby(cat_col)[rev_col].sum()
        all_cats = sorted(set(prev_cats.index) | set(last_cats.index))
        for cat in all_cats:
            a = float(last_cats.get(cat, 0.0))
            b = float(prev_cats.get(cat, 0.0))
            delta = a - b
            if abs(delta) < 0.01:
                continue
            items.append({
                "name": str(cat),
                "type": "delta",
                "value": round(delta, 2),
                "direction": "up" if delta > 0 else "down",
            })
    else:
        items.append({
            "name": "Δ Total",
            "type": "delta",
            "value": round(last_total - prev_total, 2),
            "direction": "up" if last_total > prev_total else "down",
        })

    items.append({"name": str(last), "type": "total", "value": round(last_total, 2)})
    return {
        "available": True,
        "title": f"Revenue bridge: {prev} → {last}",
        "items": items,
    }
