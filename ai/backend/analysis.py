import os
import pandas as pd
import numpy as np


DATE_CANDIDATES = ["date", "order_date", "orderdate", "timestamp", "created_at", "day", "month"]
REVENUE_CANDIDATES = ["revenue", "sales", "amount", "total", "price", "value"]
QUANTITY_CANDIDATES = ["quantity", "qty", "units", "count"]
CATEGORY_CANDIDATES = ["category", "segment", "type", "group", "department"]
PRODUCT_CANDIDATES = ["product", "item", "sku", "product_name"]
CUSTOMER_CANDIDATES = ["customer", "customer_id", "client", "user_id", "user"]
REGION_CANDIDATES = ["region", "country", "state", "city", "location"]


def _find_column(df, candidates):
    cols_lower = {c.lower(): c for c in df.columns}
    for cand in candidates:
        if cand in cols_lower:
            return cols_lower[cand]
    for c in df.columns:
        cl = c.lower()
        for cand in candidates:
            if cand in cl:
                return c
    return None


def load_dataset(path):
    ext = os.path.splitext(path)[1].lower()
    if ext in [".xlsx", ".xls"]:
        df = pd.read_excel(path)
    else:
        df = pd.read_csv(path)
    df.columns = [str(c).strip() for c in df.columns]
    date_col = _find_column(df, DATE_CANDIDATES)
    if date_col:
        try:
            df[date_col] = pd.to_datetime(df[date_col], errors="coerce")
        except Exception:
            pass
    return df


def summarize_dataset(df):
    summary = {
        "rows": int(len(df)),
        "columns": int(len(df.columns)),
        "missing_values": int(df.isna().sum().sum()),
        "duplicates": int(df.duplicated().sum()),
        "column_types": {c: str(t) for c, t in df.dtypes.items()},
        "numeric_summary": {},
        "preview": df.head(8).fillna("").astype(str).to_dict(orient="records"),
    }
    num_df = df.select_dtypes(include=[np.number])
    if not num_df.empty:
        desc = num_df.describe().round(2)
        summary["numeric_summary"] = {
            col: {stat: (None if pd.isna(v) else float(v)) for stat, v in desc[col].items()}
            for col in desc.columns
        }
    return summary


def compute_kpis(df):
    rev_col = _find_column(df, REVENUE_CANDIDATES)
    qty_col = _find_column(df, QUANTITY_CANDIDATES)
    cust_col = _find_column(df, CUSTOMER_CANDIDATES)
    date_col = _find_column(df, DATE_CANDIDATES)

    total_revenue = float(df[rev_col].sum()) if rev_col else 0.0
    total_orders = int(len(df))
    total_units = float(df[qty_col].sum()) if qty_col else 0.0
    unique_customers = int(df[cust_col].nunique()) if cust_col else 0
    avg_order_value = total_revenue / total_orders if total_orders else 0.0

    growth = 0.0
    if rev_col and date_col and df[date_col].notna().any():
        tmp = df[[date_col, rev_col]].dropna().copy()
        tmp[date_col] = pd.to_datetime(tmp[date_col], errors="coerce")
        tmp = tmp.dropna()
        if not tmp.empty:
            monthly = tmp.groupby(tmp[date_col].dt.to_period("M"))[rev_col].sum().sort_index()
            if len(monthly) >= 2:
                prev, last = monthly.iloc[-2], monthly.iloc[-1]
                if prev > 0:
                    growth = float((last - prev) / prev * 100.0)

    return {
        "total_revenue": round(total_revenue, 2),
        "total_orders": total_orders,
        "total_units": round(total_units, 2),
        "unique_customers": unique_customers,
        "avg_order_value": round(avg_order_value, 2),
        "month_over_month_growth": round(growth, 2),
    }


def aggregate_revenue(df, freq="M"):
    rev_col = _find_column(df, REVENUE_CANDIDATES)
    date_col = _find_column(df, DATE_CANDIDATES)
    if not rev_col or not date_col:
        return []
    tmp = df[[date_col, rev_col]].dropna().copy()
    tmp[date_col] = pd.to_datetime(tmp[date_col], errors="coerce")
    tmp = tmp.dropna()
    if tmp.empty:
        return []
    grouped = tmp.groupby(tmp[date_col].dt.to_period(freq))[rev_col].sum().sort_index()
    fmt = "%Y-%m" if freq == "M" else "%Y-%m-%d"
    return [
        {"period": p.to_timestamp().strftime(fmt), "revenue": round(float(v), 2)}
        for p, v in grouped.items()
    ]


def category_breakdown(df):
    cat_col = _find_column(df, CATEGORY_CANDIDATES)
    rev_col = _find_column(df, REVENUE_CANDIDATES)
    if not cat_col:
        return []
    if rev_col:
        grouped = df.groupby(cat_col)[rev_col].sum().sort_values(ascending=False)
        return [{"name": str(k), "value": round(float(v), 2)} for k, v in grouped.items()]
    counts = df[cat_col].value_counts()
    return [{"name": str(k), "value": int(v)} for k, v in counts.items()]


def top_products(df, n=10):
    prod_col = _find_column(df, PRODUCT_CANDIDATES)
    rev_col = _find_column(df, REVENUE_CANDIDATES)
    qty_col = _find_column(df, QUANTITY_CANDIDATES)
    if not prod_col:
        return []
    metric_col = rev_col or qty_col
    if metric_col:
        grouped = df.groupby(prod_col)[metric_col].sum().sort_values(ascending=False).head(n)
    else:
        grouped = df[prod_col].value_counts().head(n)
    return [{"product": str(k), "value": round(float(v), 2)} for k, v in grouped.items()]


def customer_segments(df):
    cust_col = _find_column(df, CUSTOMER_CANDIDATES)
    rev_col = _find_column(df, REVENUE_CANDIDATES)
    if not cust_col or not rev_col:
        return {"segments": [], "note": "Need customer + revenue columns"}
    grouped = df.groupby(cust_col)[rev_col].sum()
    if grouped.empty:
        return {"segments": []}
    q1, q2, q3 = grouped.quantile([0.33, 0.66, 0.9])
    high = int((grouped >= q3).sum())
    mid = int(((grouped >= q2) & (grouped < q3)).sum())
    low = int(((grouped >= q1) & (grouped < q2)).sum())
    cold = int((grouped < q1).sum())
    return {
        "segments": [
            {"name": "VIP", "value": high},
            {"name": "Loyal", "value": mid},
            {"name": "Regular", "value": low},
            {"name": "At Risk", "value": cold},
        ],
        "total_customers": int(grouped.size),
        "avg_spend_per_customer": round(float(grouped.mean()), 2),
    }


def get_columns(df):
    return {
        "date": _find_column(df, DATE_CANDIDATES),
        "revenue": _find_column(df, REVENUE_CANDIDATES),
        "quantity": _find_column(df, QUANTITY_CANDIDATES),
        "category": _find_column(df, CATEGORY_CANDIDATES),
        "product": _find_column(df, PRODUCT_CANDIDATES),
        "customer": _find_column(df, CUSTOMER_CANDIDATES),
        "region": _find_column(df, REGION_CANDIDATES),
    }
