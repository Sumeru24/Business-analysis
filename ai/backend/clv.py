"""Customer Lifetime Value and high-value customer detection.

RFM scoring is already computed in :mod:`segmentation`. This module
adds:

* RFM 1-5 scoring per customer (re-exposed for the API).
* CLV prediction using a probabilistic / historical formula:
    ``CLV = AOV * purchase_frequency * expected_lifespan``
  with a Recency adjustment so dormant customers are penalized.
* High-value customer detection: top-decile customers with a
  ``value_tier`` (Platinum / Gold / Silver) and a recommended next-best
  action.
"""
import math
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans

from analysis import get_columns
from segmentation import _build_customer_frame, _safe_qcut


EXPECTED_LIFESPAN_MONTHS = 24
PREDICTION_HORIZON_MONTHS = 12


def _score_frame(df):
    cust_df, cols = _build_customer_frame(df)
    if cust_df is None or cust_df.empty:
        return None, cols

    cust_df["r_score"] = (
        _safe_qcut(cust_df["recency_days"], q=5, reverse=True)
        if cust_df["recency_days"].notna().any() else np.nan
    )
    cust_df["f_score"] = _safe_qcut(cust_df["frequency"], q=5)
    cust_df["m_score"] = _safe_qcut(cust_df["monetary"], q=5)
    cust_df["rfm_score"] = (
        cust_df[["r_score", "f_score", "m_score"]]
        .sum(axis=1, min_count=3)
    )
    return cust_df, cols


def rfm_scores(df, top_n=200):
    cust_df, cols = _score_frame(df)
    if cust_df is None:
        return {"available": False, "note": "Need customer + revenue columns.", "scores": [], "columns_detected": cols}

    rows = cust_df.sort_values("rfm_score", ascending=False).head(top_n)
    scores = []
    for _, r in rows.iterrows():
        f_val = r["f_score"]
        scores.append({
            "customer":     str(r["customer"]),
            "recency_days": None if pd.isna(r["recency_days"]) else int(r["recency_days"]),
            "frequency":    int(r["frequency"]),
            "monetary":     round(float(r["monetary"]), 2),
            "r_score":      None if pd.isna(r["r_score"]) else int(r["r_score"]),
            "f_score":      None if pd.isna(f_val) else int(f_val),
            "m_score":      None if pd.isna(r["m_score"]) else int(r["m_score"]),
            "rfm_score":    None if pd.isna(r["rfm_score"]) else float(r["rfm_score"]),
        })

    return {
        "available": True,
        "columns_detected": cols,
        "total_customers": int(len(cust_df)),
        "scores": scores,
    }


def _value_tier(p):
    if p >= 0.85:
        return "Platinum"
    if p >= 0.60:
        return "Gold"
    if p >= 0.30:
        return "Silver"
    return "Bronze"


def _next_best_action(tier, r_score):
    if tier == "Platinum":
        return "Reward: enroll in VIP / early-access program"
    if tier == "Gold":
        return "Upsell: send premium bundle offer"
    if tier == "Silver":
        return "Nurture: 2nd-purchase incentive"
    if r_score is not None and r_score <= 2:
        return "Reactivation: 15% off + personal email"
    return "Engage: weekly newsletter + personalized picks"


def clv_predictions(df, top_n=50):
    cust_df, cols = _score_frame(df)
    if cust_df is None:
        return {"available": False, "note": "Need customer + revenue columns.", "customers": [], "columns_detected": cols}

    cust_df["aov"] = (cust_df["monetary"] / cust_df["frequency"].replace(0, np.nan)).fillna(cust_df["monetary"])
    cust_df["orders_per_month"] = np.where(
        cust_df["recency_days"].notna(),
        cust_df["frequency"] / max(1.0, (cust_df["recency_days"].median() / 30.0)),
        cust_df["frequency"] / 12.0,
    )
    cust_df["orders_per_month"] = cust_df["orders_per_month"].clip(lower=0.05)

    cust_df["clv_historical"] = cust_df["monetary"]

    recency_factor = 1.0
    if cust_df["recency_days"].notna().any():
        rec = cust_df["recency_days"].fillna(cust_df["recency_days"].median())
        recency_factor = (1.0 - (rec / (rec.max() + 1.0))).clip(lower=0.05, upper=1.0)

    cust_df["clv_predicted"] = (
        cust_df["aov"]
        * cust_df["orders_per_month"]
        * PREDICTION_HORIZON_MONTHS
        * recency_factor
    ).round(2)

    cust_df["clv_total"] = (cust_df["clv_historical"] + cust_df["clv_predicted"]).round(2)

    rank = cust_df["clv_total"].rank(pct=True)
    cust_df["value_percentile"] = rank.round(4)
    cust_df["value_tier"] = cust_df["value_percentile"].apply(_value_tier)
    cust_df["next_best_action"] = [
        _next_best_action(t, int(r) if pd.notna(r) else None)
        for t, r in zip(cust_df["value_tier"], cust_df["r_score"])
    ]

    high_value = cust_df[cust_df["value_tier"].isin(["Platinum", "Gold"])] \
        .sort_values("clv_total", ascending=False) \
        .head(top_n)

    customers = [
        {
            "customer":          str(r["customer"]),
            "monetary":          round(float(r["monetary"]), 2),
            "frequency":         int(r["frequency"]),
            "aov":               round(float(r["aov"]), 2),
            "orders_per_month":  round(float(r["orders_per_month"]), 3),
            "recency_days":      None if pd.isna(r["recency_days"]) else int(r["recency_days"]),
            "clv_historical":    round(float(r["clv_historical"]), 2),
            "clv_predicted":     round(float(r["clv_predicted"]), 2),
            "clv_total":         round(float(r["clv_total"]), 2),
            "value_percentile":  round(float(r["value_percentile"]), 4),
            "value_tier":        str(r["value_tier"]),
            "r_score":           None if pd.isna(r["r_score"]) else int(r["r_score"]),
            "f_score":           None if pd.isna(r["f_score"]) else int(r["f_score"]),
            "m_score":           None if pd.isna(r["m_score"]) else int(r["m_score"]),
            "next_best_action":  str(r["next_best_action"]),
        }
        for _, r in high_value.iterrows()
    ]

    tier_counts = cust_df["value_tier"].value_counts().to_dict()
    avg_clv = round(float(cust_df["clv_total"].mean()), 2)
    median_clv = round(float(cust_df["clv_total"].median()), 2)
    top_clv = round(float(cust_df["clv_total"].max()), 2)
    portfolio_clv = round(float(cust_df["clv_total"].sum()), 2)

    return {
        "available": True,
        "columns_detected": cols,
        "summary": {
            "total_customers": int(len(cust_df)),
            "portfolio_clv": portfolio_clv,
            "avg_clv": avg_clv,
            "median_clv": median_clv,
            "top_clv": top_clv,
            "tier_distribution": {k: int(v) for k, v in tier_counts.items()},
            "prediction_horizon_months": PREDICTION_HORIZON_MONTHS,
        },
        "high_value_customers": customers,
    }


def clv_segments(df, k=4):
    cust_df, cols = _score_frame(df)
    if cust_df is None:
        return {"available": False, "note": "Need customer + revenue columns.", "columns_detected": cols}

    feats = cust_df[["recency_days", "frequency", "monetary", "avg_order_value"]].copy()
    if "unique_products" in cust_df.columns:
        feats["unique_products"] = cust_df["unique_products"]
    feats = feats.fillna(feats.median(numeric_only=True))
    if len(feats) < max(4, k * 2):
        return {"available": False, "note": "Not enough customers.", "columns_detected": cols}

    X = StandardScaler().fit_transform(feats.values)
    k = max(2, min(int(k), 6))
    model = KMeans(n_clusters=k, n_init=10, random_state=42)
    labels = model.fit_predict(X)

    cust_df = cust_df.copy()
    cust_df["segment"] = labels

    rank = cust_df.groupby("segment")["monetary"].transform("mean").rank(pct=True)
    cust_df["value_tier"] = rank.apply(_value_tier)

    out = []
    for seg in range(model.n_clusters):
        sub = cust_df[cust_df["segment"] == seg]
        out.append({
            "segment": int(seg),
            "count": int(len(sub)),
            "avg_monetary": round(float(sub["monetary"].mean()), 2),
            "avg_frequency": round(float(sub["frequency"].mean()), 2),
            "avg_recency_days": None if sub["recency_days"].isna().all() else round(float(sub["recency_days"].mean()), 1),
            "tier": str(sub["value_tier"].mode().iloc[0]) if not sub["value_tier"].mode().empty else "Silver",
        })
    return {
        "available": True,
        "columns_detected": cols,
        "k": k,
        "segments": out,
    }
