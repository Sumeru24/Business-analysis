import math
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA

from analysis import get_columns


SEGMENT_DEFS = [
    {
        "name": "Champions",
        "description": "Recent, frequent, high-spend customers. Reward and retain.",
        "r_min": 4, "f_min": 4, "m_min": 4,
    },
    {
        "name": "Loyal",
        "description": "Consistent buyers with steady spend. Upsell opportunities.",
        "r_min": 3, "f_min": 3, "m_min": 3,
    },
    {
        "name": "Potential Loyalists",
        "description": "Recent customers with moderate spend. Nurture into loyalty.",
        "r_min": 4, "f_min": None, "m_min": 2,
    },
    {
        "name": "At Risk",
        "description": "Used to buy frequently but haven't purchased recently.",
        "r_min": None, "f_min": 3, "m_min": 3,
        "r_max": 2,
    },
    {
        "name": "Hibernating",
        "description": "Low recency, frequency, and monetary. Reactivation candidates.",
        "r_min": None, "f_min": None, "m_min": None,
        "r_max": 2, "f_max": 2,
    },
    {
        "name": "New Customers",
        "description": "Very recent first-time buyers. Onboarding focus.",
        "r_min": 4, "f_min": 1, "m_min": None,
        "f_max": 1,
    },
]


def _classify_segment(r, f, m):
    for seg in SEGMENT_DEFS:
        r_ok = (seg.get("r_min") is None or r >= seg["r_min"]) and \
               (seg.get("r_max") is None or r <= seg["r_max"])
        f_ok = (seg.get("f_min") is None or f >= seg["f_min"]) and \
               (seg.get("f_max") is None or f <= seg["f_max"])
        m_ok = (seg.get("m_min") is None or m >= seg["m_min"]) and \
               (seg.get("m_max") is None or m <= seg["m_max"])
        if r_ok and f_ok and m_ok:
            return seg["name"]
    return "Others"


def _safe_qcut(series, q=5, reverse=False):
    s = series.dropna()
    if s.empty:
        return pd.Series(index=series.index, dtype=float)
    uniq = s.nunique()
    if uniq < 2:
        out = pd.Series(3.0, index=s.index)
    elif uniq < q:
        out = pd.qcut(s.rank(method="first"), q, labels=False, duplicates="drop") + 1
    else:
        out = pd.qcut(s, q, labels=False, duplicates="drop") + 1
    out = out.astype(float)
    if reverse:
        out = (q + 1) - out
    return out.reindex(series.index)


def _build_customer_frame(df):
    cols = get_columns(df)
    cust_col = cols["customer"]
    rev_col  = cols["revenue"]
    date_col = cols["date"]
    qty_col  = cols["quantity"]
    prod_col = cols["product"]

    if not cust_col or not rev_col:
        return None, cols

    work = df.copy()
    work[rev_col] = pd.to_numeric(work[rev_col], errors="coerce")
    if qty_col:
        work[qty_col] = pd.to_numeric(work[qty_col], errors="coerce")
    if date_col:
        work[date_col] = pd.to_datetime(work[date_col], errors="coerce")

    agg = {rev_col: ["sum", "mean", "std", "count"]}
    if qty_col:
        agg[qty_col] = "sum"
    if prod_col:
        agg[prod_col] = pd.Series.nunique
    if date_col:
        agg[date_col] = "max"

    grouped = work.groupby(cust_col).agg(agg)
    grouped.columns = ["_".join([c for c in col if c]).strip("_") for col in grouped.columns]
    grouped = grouped.rename(columns={
        f"{rev_col}_sum": "monetary",
        f"{rev_col}_mean": "avg_order_value",
        f"{rev_col}_std": "spend_std",
        f"{rev_col}_count": "frequency",
    })
    if qty_col and f"{qty_col}_sum" in grouped.columns:
        grouped = grouped.rename(columns={f"{qty_col}_sum": "units"})
    if prod_col and f"{prod_col}_nunique" in grouped.columns:
        grouped = grouped.rename(columns={f"{prod_col}_nunique": "unique_products"})
    if date_col and f"{date_col}_max" in grouped.columns:
        grouped = grouped.rename(columns={f"{date_col}_max": "last_purchase"})

    grouped["spend_std"] = grouped["spend_std"].fillna(0.0)
    if "unique_products" not in grouped.columns:
        grouped["unique_products"] = 0
    if "units" not in grouped.columns:
        grouped["units"] = 0.0

    has_recency = "last_purchase" in grouped.columns and grouped["last_purchase"].notna().any()
    if has_recency:
        ref = grouped["last_purchase"].max()
        grouped["recency_days"] = (ref - grouped["last_purchase"]).dt.days
    else:
        grouped["recency_days"] = np.nan

    grouped = grouped.reset_index().rename(columns={cust_col: "customer"})
    return grouped, cols


def rfm_segments(df):
    cust_df, cols = _build_customer_frame(df)
    if cust_df is None or cust_df.empty:
        return {
            "available": False,
            "note": "Need customer + revenue columns to compute RFM segments.",
            "columns_detected": cols,
        }

    cust_df["r_score"] = _safe_qcut(cust_df["recency_days"], q=5, reverse=True) if cust_df["recency_days"].notna().any() else np.nan
    cust_df["f_score"] = _safe_qcut(cust_df["frequency"], q=5)
    cust_df["m_score"] = _safe_qcut(cust_df["monetary"], q=5)
    cust_df["rfm_score"] = (cust_df[["r_score", "f_score", "m_score"]]).sum(axis=1, min_count=3)

    cust_df["segment"] = cust_df.apply(
        lambda row: _classify_segment(
            row.get("r_score") or 0,
            row.get("f_score") or 0,
            row.get("m_score") or 0,
        ), axis=1
    )

    total_revenue = float(cust_df["monetary"].sum())
    total_customers = int(len(cust_df))

    segment_rows = []
    for seg in SEGMENT_DEFS:
        sub = cust_df[cust_df["segment"] == seg["name"]]
        count = int(len(sub))
        revenue = float(sub["monetary"].sum()) if count else 0.0
        segment_rows.append({
            "name": seg["name"],
            "description": seg["description"],
            "count": count,
            "revenue": round(revenue, 2),
            "pct_customers": round(count / total_customers * 100.0, 2) if total_customers else 0.0,
            "pct_revenue": round(revenue / total_revenue * 100.0, 2) if total_revenue else 0.0,
            "avg_recency_days": round(float(sub["recency_days"].mean()), 1) if count and sub["recency_days"].notna().any() else None,
            "avg_frequency": round(float(sub["frequency"].mean()), 2) if count else 0.0,
            "avg_monetary": round(float(sub["monetary"].mean()), 2) if count else 0.0,
        })

    others = cust_df[~cust_df["segment"].isin([s["name"] for s in SEGMENT_DEFS])]
    if len(others):
        revenue = float(others["monetary"].sum())
        segment_rows.append({
            "name": "Others",
            "description": "Customers not matching a standard RFM profile.",
            "count": int(len(others)),
            "revenue": round(revenue, 2),
            "pct_customers": round(len(others) / total_customers * 100.0, 2),
            "pct_revenue": round(revenue / total_revenue * 100.0, 2) if total_revenue else 0.0,
            "avg_recency_days": round(float(others["recency_days"].mean()), 1) if others["recency_days"].notna().any() else None,
            "avg_frequency": round(float(others["frequency"].mean()), 2),
            "avg_monetary": round(float(others["monetary"].mean()), 2),
        })

    customers_per_segment = {}
    for seg_name in cust_df["segment"].unique():
        sub = cust_df[cust_df["segment"] == seg_name].sort_values("monetary", ascending=False)
        customers_per_segment[seg_name] = [
            {
                "customer": str(row["customer"]),
                "recency_days": None if pd.isna(row["recency_days"]) else int(row["recency_days"]),
                "frequency": int(row["frequency"]),
                "monetary": round(float(row["monetary"]), 2),
                "r_score": None if pd.isna(row["r_score"]) else int(row["r_score"]),
                "f_score": None if pd.isna(row["f_score"]) else int(row["f_score"]),
                "m_score": None if pd.isna(row["m_score"]) else int(row["m_score"]),
            }
            for _, row in sub.iterrows()
        ]

    has_recency = cust_df["recency_days"].notna().any()
    summary = {
        "available": True,
        "columns_detected": cols,
        "total_customers": total_customers,
        "total_revenue": round(total_revenue, 2),
        "avg_monetary_per_customer": round(float(cust_df["monetary"].mean()), 2),
        "avg_frequency": round(float(cust_df["frequency"].mean()), 2),
        "avg_recency_days": round(float(cust_df["recency_days"].mean()), 1) if has_recency else None,
        "has_recency": bool(has_recency),
        "segments": segment_rows,
        "customers_per_segment": customers_per_segment,
    }
    return summary


def list_segment_customers(rfm_result, segment_name):
    if not rfm_result.get("available"):
        return {"available": False, "customers": [], "note": rfm_result.get("note", "No RFM data")}
    customers = rfm_result.get("customers_per_segment", {}).get(segment_name, [])
    return {
        "available": True,
        "segment": segment_name,
        "count": len(customers),
        "customers": customers,
    }


def _feature_matrix(cust_df):
    feats = cust_df[["recency_days", "frequency", "monetary", "avg_order_value"]].copy()
    if "unique_products" in cust_df.columns:
        feats["unique_products"] = cust_df["unique_products"]
    if "units" in cust_df.columns:
        feats["units"] = cust_df["units"]
    feats = feats.fillna(feats.median(numeric_only=True))
    return feats


def behavioral_clusters(df, k=4):
    cust_df, cols = _build_customer_frame(df)
    if cust_df is None or cust_df.empty:
        return {
            "available": False,
            "note": "Need customer + revenue columns to compute clusters.",
            "columns_detected": cols,
        }

    k = max(2, min(int(k), 8))
    n = len(cust_df)
    if n < k * 2:
        k = max(2, n // 2)

    feats = _feature_matrix(cust_df)
    if feats.shape[0] < 2:
        return {
            "available": False,
            "note": "Not enough customers for clustering.",
            "columns_detected": cols,
        }

    scaler = StandardScaler()
    X = scaler.fit_transform(feats.values)
    model = KMeans(n_clusters=k, n_init=10, random_state=42)
    labels = model.fit_predict(X)

    pca = PCA(n_components=2, random_state=42)
    coords = pca.fit_transform(X)

    cust_df = cust_df.copy()
    cust_df["cluster"] = labels
    cust_df["x"] = coords[:, 0]
    cust_df["y"] = coords[:, 1]

    cluster_rows = []
    for cid in range(model.n_clusters):
        sub = cust_df[cust_df["cluster"] == cid]
        centroid = {
            feat: round(float(model.cluster_centers_[cid][i]), 3)
            for i, feat in enumerate(feats.columns)
        }
        cluster_rows.append({
            "id": int(cid),
            "name": f"Cluster {cid + 1}",
            "count": int(len(sub)),
            "pct_customers": round(len(sub) / len(cust_df) * 100.0, 2),
            "total_revenue": round(float(sub["monetary"].sum()), 2),
            "avg_monetary": round(float(sub["monetary"].mean()), 2),
            "avg_frequency": round(float(sub["frequency"].mean()), 2),
            "avg_recency_days": round(float(sub["recency_days"].mean()), 1) if sub["recency_days"].notna().any() else None,
            "centroid_zscores": centroid,
        })

    points = [
        {
            "customer": str(row["customer"]),
            "x": round(float(row["x"]), 3),
            "y": round(float(row["y"]), 3),
            "cluster": int(row["cluster"]),
            "monetary": round(float(row["monetary"]), 2),
            "frequency": int(row["frequency"]),
        }
        for _, row in cust_df.iterrows()
    ]

    silhouette = None
    try:
        from sklearn.metrics import silhouette_score
        if len(set(labels)) > 1 and len(labels) > 2:
            silhouette = round(float(silhouette_score(X, labels)), 3)
    except Exception:
        pass

    explained = pca.explained_variance_ratio_
    return {
        "available": True,
        "columns_detected": cols,
        "k": int(model.n_clusters),
        "model": "KMeans",
        "feature_names": list(feats.columns),
        "feature_means": {f: round(float(feats[f].mean()), 2) for f in feats.columns},
        "feature_std": {f: round(float(feats[f].std()), 2) for f in feats.columns},
        "pca_explained_variance": [round(float(v), 3) for v in explained],
        "silhouette_score": silhouette,
        "clusters": cluster_rows,
        "points": points,
    }
