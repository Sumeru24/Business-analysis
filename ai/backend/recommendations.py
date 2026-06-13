"""Recommendation engine.

Three recommendation streams:

* ``product_recommendations`` - products to promote.  Combines a momentum
  score (recent growth) with collaborative filtering and association rules.
* ``customer_recommendations`` - customers to target.  Uses RFM tiers to pick
  candidates for reactivation, upsell, and loyalty rewards.
* ``inventory_recommendations`` - inventory actions derived from product
  velocity, recent growth, and concentration risk.

For association-rule mining we attempt ``mlxtend.apriori`` first, and fall
back to a simple co-occurrence calculation so the app keeps working without
optional dependencies.
"""
from collections import Counter, defaultdict
import pandas as pd
import numpy as np

from analysis import get_columns, top_products, _find_column


def _customer_product_matrix(df, cust_col, prod_col, value_col=None):
    if not cust_col or not prod_col:
        return None
    work = df[[cust_col, prod_col]].dropna().copy()
    if work.empty:
        return None
    if value_col and value_col in df.columns:
        work[value_col] = pd.to_numeric(df[value_col], errors="coerce")
        matrix = (
            work.assign(v=work[value_col] if value_col in work.columns else 1)
                .pivot_table(index=cust_col, columns=prod_col, values="v", aggfunc="sum", fill_value=0)
        )
    else:
        matrix = (
            work.assign(v=1)
                .pivot_table(index=cust_col, columns=prod_col, values="v", aggfunc="sum", fill_value=0)
        )
    return matrix


def _apriori_rules(baskets, min_support=0.02, min_confidence=0.3):
    """Association-rule mining.

    Tries ``mlxtend`` first.  Falls back to a hand-rolled Apriori-style
    pair-mining when mlxtend is not installed.
    """
    try:
        from mlxtend.preprocessing import TransactionEncoder
        from mlxtend.frequent_patterns import apriori, association_rules  # type: ignore

        te = TransactionEncoder()
        te_ary = te.fit(baskets).transform(baskets)
        df_oh = pd.DataFrame(te_ary, columns=te.columns_)
        freq = apriori(df_oh, min_support=min_support, use_colnames=True)
        if freq.empty:
            return []
        rules = association_rules(freq, metric="confidence", min_threshold=min_confidence)
        rules = rules.sort_values("lift", ascending=False)
        out = []
        for _, row in rules.head(20).iterrows():
            ant = tuple(sorted(row["antecedents"]))
            con = tuple(sorted(row["consequents"]))
            if not ant or not con:
                continue
            out.append({
                "antecedent": list(ant),
                "consequent": list(con),
                "support":    round(float(row["support"]), 4),
                "confidence": round(float(row["confidence"]), 4),
                "lift":       round(float(row["lift"]), 4),
            })
        return out
    except Exception:
        return _fallback_pair_rules(baskets, min_support=min_support, min_confidence=min_confidence)


def _fallback_pair_rules(baskets, min_support=0.02, min_confidence=0.3):
    n = len(baskets)
    if n == 0:
        return []
    pair_count = Counter()
    item_count = Counter()
    for basket in baskets:
        unique = sorted(set(basket))
        for it in unique:
            item_count[it] += 1
        for i in range(len(unique)):
            for j in range(i + 1, len(unique)):
                pair_count[(unique[i], unique[j])] += 1

    rules = []
    for (a, b), c in pair_count.items():
        support = c / n
        if support < min_support:
            continue
        conf_ab = c / item_count[a]
        conf_ba = c / item_count[b]
        if conf_ab >= min_confidence:
            rules.append({
                "antecedent": [a], "consequent": [b],
                "support": round(support, 4),
                "confidence": round(conf_ab, 4),
                "lift": round(conf_ab / (item_count[b] / n), 4),
            })
        if conf_ba >= min_confidence:
            rules.append({
                "antecedent": [b], "consequent": [a],
                "support": round(support, 4),
                "confidence": round(conf_ba, 4),
                "lift": round(conf_ba / (item_count[a] / n), 4),
            })
    rules.sort(key=lambda r: r["lift"], reverse=True)
    return rules[:20]


def _recent_growth(df, dim_col, value_col, periods_back=1):
    cols = get_columns(df)
    if not dim_col or not value_col or not cols["date"]:
        return {}
    s_col = cols["date"]
    work = df[[dim_col, value_col, s_col]].dropna().copy()
    if work.empty:
        return {}
    work[s_col] = pd.to_datetime(work[s_col], errors="coerce")
    work = work.dropna()
    work["period"] = work[s_col].dt.to_period("M")
    periods = sorted(work["period"].unique())
    if len(periods) < periods_back + 2:
        return {}
    last = periods[-1]
    prev = periods[-(periods_back + 1)]
    cur = work[work["period"] == last].groupby(dim_col)[value_col].sum()
    prv = work[work["period"] == prev].groupby(dim_col)[value_col].sum()
    growth = {}
    for k in cur.index:
        a, b = float(cur.get(k, 0.0)), float(prv.get(k, 0.0))
        if b > 0:
            growth[k] = (a - b) / b * 100.0
        elif a > 0:
            growth[k] = 100.0
    return growth


def _collab_recommend(matrix, product_name, n=5):
    """Item-based collaborative filtering via cosine similarity."""
    if matrix is None or matrix.empty or product_name not in matrix.columns:
        return []
    target = matrix[product_name].values.astype(float)
    scores = []
    for col in matrix.columns:
        if col == product_name:
            continue
        v = matrix[col].values.astype(float)
        denom = (np.linalg.norm(target) * np.linalg.norm(v))
        if denom == 0:
            continue
        sim = float(np.dot(target, v) / denom)
        scores.append((col, sim))
    scores.sort(key=lambda x: x[1], reverse=True)
    return [{"product": p, "score": round(float(s), 4)} for p, s in scores[:n]]


def product_recommendations(df, n=5):
    cols = get_columns(df)
    prod_col = cols["product"]
    cust_col = cols["customer"]
    rev_col  = cols["revenue"]
    qty_col  = cols["quantity"]

    if not prod_col:
        return {
            "available": False,
            "note": "Need a 'product' column to compute recommendations.",
            "columns_detected": cols,
        }

    growth = _recent_growth(df, prod_col, rev_col or qty_col, periods_back=1)
    growth_qty = _recent_growth(df, prod_col, qty_col, periods_back=1) if qty_col else {}
    product_value = (
        df.groupby(prod_col)[rev_col].sum().sort_values(ascending=False)
        if rev_col else
        df.groupby(prod_col).size().sort_values(ascending=False)
    )
    product_qty = (
        df.groupby(prod_col)[qty_col].sum().sort_values(ascending=False) if qty_col else None
    )

    recs = []
    for prod, val in product_value.items():
        score = 0.0
        g = growth.get(prod, 0.0)
        gq = growth_qty.get(prod, 0.0)
        score = float(g) * 0.6 + float(gq) * 0.4
        if g > 5 or gq > 5:
            recs.append({
                "product": str(prod),
                "revenue": round(float(val), 2),
                "growth_pct": round(float(g), 2),
                "growth_qty_pct": round(float(gq), 2),
                "score": round(float(score), 2),
                "reason": "Strong MoM growth in revenue and/or units",
            })
    recs.sort(key=lambda x: x["score"], reverse=True)
    promote = recs[:n]

    low_growth = sorted(
        [
            {
                "product": str(p),
                "growth_pct": round(float(growth.get(p, 0.0)), 2),
                "revenue": round(float(product_value.get(p, 0.0)), 2),
                "action": "Refresh positioning, run promo, or discontinue",
            }
            for p in product_value.index
            if growth.get(p, 0.0) < -10
        ],
        key=lambda x: x["growth_pct"]
    )[:n]

    matrix = _customer_product_matrix(df, cust_col, prod_col, rev_col or qty_col)
    if matrix is not None and len(matrix.columns) > 0:
        top_prod = promote[0]["product"] if promote else str(product_value.index[0])
        cf = _collab_recommend(matrix, top_prod, n=5)
    else:
        cf = []

    baskets = []
    if cust_col and prod_col:
        for _, sub in df.groupby(cust_col):
            items = sub[prod_col].dropna().astype(str).unique().tolist()
            if len(items) >= 2:
                baskets.append(items)

    rules = _apriori_rules(baskets, min_support=0.02, min_confidence=0.3) if baskets else []
    rules = rules[:15]

    return {
        "available": True,
        "columns_detected": cols,
        "promote": promote,
        "decline": low_growth,
        "collaborative_filtering": {"seed_product": promote[0]["product"] if promote else None, "similar": cf},
        "association_rules": rules,
    }


def customer_recommendations(df, n=10):
    from segmentation import rfm_segments
    cols = get_columns(df)
    cust_col = cols["customer"]
    rev_col  = cols["revenue"]
    date_col = cols["date"]
    prod_col = cols["product"]

    if not cust_col or not rev_col:
        return {"available": False, "note": "Need customer + revenue columns.", "columns_detected": cols}

    rfm = rfm_segments(df)
    if not rfm.get("available"):
        return {"available": False, "note": rfm.get("note"), "columns_detected": cols}

    customer_to_segment = {}
    for seg_name, customers in rfm.get("customers_per_segment", {}).items():
        for c in customers:
            customer_to_segment[c["customer"]] = seg_name

    reactivate = []
    upsell = []
    reward  = []
    for seg_name, customers in rfm["customers_per_segment"].items():
        for c in customers:
            entry = {
                "customer":   c["customer"],
                "segment":    seg_name,
                "monetary":   c["monetary"],
                "frequency":  c["frequency"],
                "recency_days": c.get("recency_days"),
                "r_score": c.get("r_score"),
                "f_score": c.get("f_score"),
                "m_score": c.get("m_score"),
            }
            if seg_name in ("At Risk", "Hibernating", "Others") and len(reactivate) < n:
                entry["action"] = "Win-back: send 15% off + personalized email"
                reactivate.append(entry)
            elif seg_name in ("Potential Loyalists", "Loyal") and len(upsell) < n:
                entry["action"] = "Upsell: recommend premium product / bundle"
                upsell.append(entry)
            elif seg_name in ("Champions", "VIP") and len(reward) < n:
                entry["action"] = "Reward: enroll in loyalty / early-access program"
                reward.append(entry)

    return {
        "available": True,
        "columns_detected": cols,
        "reactivate": reactivate[:n],
        "upsell":     upsell[:n],
        "reward":     reward[:n],
        "summary": {
            "reactivate_count": len(reactivate),
            "upsell_count":     len(upsell),
            "reward_count":     len(reward),
        },
    }


def inventory_recommendations(df, n=5):
    cols = get_columns(df)
    prod_col = cols["product"]
    rev_col  = cols["revenue"]
    qty_col  = cols["quantity"]
    cat_col  = cols["category"]
    reg_col  = cols["region"]

    if not prod_col or not (rev_col or qty_col):
        return {"available": False, "note": "Need product and revenue/quantity columns.", "columns_detected": cols}

    value_col = rev_col or qty_col
    growth = _recent_growth(df, prod_col, value_col, periods_back=1)
    total_value = df.groupby(prod_col)[value_col].sum()
    share = (total_value / total_value.sum() * 100.0).round(2)

    actions = []
    for prod in total_value.index:
        g = growth.get(prod, 0.0)
        s = float(share.get(prod, 0.0))
        if g > 15:
            actions.append({
                "product": str(prod),
                "growth_pct": round(float(g), 2),
                "revenue": round(float(total_value.get(prod, 0.0)), 2),
                "share_pct": s,
                "action": "RESTOCK - demand is accelerating",
                "priority": "high",
            })
        elif g < -20:
            actions.append({
                "product": str(prod),
                "growth_pct": round(float(g), 2),
                "revenue": round(float(total_value.get(prod, 0.0)), 2),
                "share_pct": s,
                "action": "REDUCE - clear slow-moving inventory",
                "priority": "high",
            })
    actions.sort(key=lambda a: abs(a["growth_pct"]), reverse=True)

    overstock = []
    for prod in total_value.index:
        s = float(share.get(prod, 0.0))
        if s > 20:
            overstock.append({
                "product": str(prod),
                "share_pct": s,
                "revenue": round(float(total_value.get(prod, 0.0)), 2),
                "action": "DIVERSIFY - single SKU is >20% of revenue, reduce concentration risk",
                "priority": "medium",
            })
    overstock.sort(key=lambda x: x["share_pct"], reverse=True)

    return {
        "available": True,
        "columns_detected": cols,
        "actions": actions[:n * 2],
        "concentration_risk": overstock[:n],
    }
