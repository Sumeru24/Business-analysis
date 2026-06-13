from datetime import datetime, timedelta
import pandas as pd
from analysis import (
    get_columns,
    compute_kpis,
    aggregate_revenue,
    category_breakdown,
    top_products,
    customer_segments,
    _find_column,
    DATE_CANDIDATES,
    REVENUE_CANDIDATES,
    QUANTITY_CANDIDATES,
    CUSTOMER_CANDIDATES,
)
from ml_models import forecast_series, detect_anomalies


PERIOD_CONFIG = {
    "weekly":  {"freq": "W", "label": "Weekly",   "date_fmt": "%Y-%m-%d"},
    "monthly": {"freq": "M", "label": "Monthly",  "date_fmt": "%Y-%m"},
    "yearly":  {"freq": "Y", "label": "Yearly",   "date_fmt": "%Y"},
}


def _period_bounds(date_col, period, df=None):
    """Return (current_start, current_end, prev_start, prev_end) anchored to the
    latest date present in the dataset (falling back to today)."""
    if not date_col:
        return None
    today = pd.Timestamp.today().normalize()
    if df is not None and date_col in df.columns:
        dates = pd.to_datetime(df[date_col], errors="coerce").dropna()
        if not dates.empty:
            max_d = dates.max().normalize()
            if max_d < today:
                today = max_d
    if period == "weekly":
        cur_end = today
        cur_start = today - pd.Timedelta(days=6)
        prev_end = cur_start - pd.Timedelta(days=1)
        prev_start = prev_end - pd.Timedelta(days=6)
    elif period == "monthly":
        cur_end = today
        cur_start = pd.Timestamp(today.year, today.month, 1)
        prev_end = cur_start - pd.Timedelta(days=1)
        prev_start = pd.Timestamp(prev_end.year, prev_end.month, 1)
    elif period == "yearly":
        cur_end = today
        cur_start = pd.Timestamp(today.year, 1, 1)
        prev_end = cur_start - pd.Timedelta(days=1)
        prev_start = pd.Timestamp(prev_end.year, 1, 1)
    else:
        return None
    return cur_start, cur_end, prev_start, prev_end


def _filter_window(df, date_col, start, end):
    if not date_col or date_col not in df.columns:
        return df.iloc[0:0]
    tmp = df.copy()
    tmp[date_col] = pd.to_datetime(tmp[date_col], errors="coerce")
    mask = (tmp[date_col] >= start) & (tmp[date_col] <= end + pd.Timedelta(days=1))
    return tmp[mask].dropna(subset=[date_col])


def _safe_kpis(df):
    if df.empty:
        return {
            "total_revenue": 0.0, "total_orders": 0, "total_units": 0.0,
            "unique_customers": 0, "avg_order_value": 0.0,
            "month_over_month_growth": 0.0,
        }
    try:
        return compute_kpis(df)
    except Exception:
        return {
            "total_revenue": 0.0, "total_orders": int(len(df)),
            "total_units": 0.0, "unique_customers": 0,
            "avg_order_value": 0.0, "month_over_month_growth": 0.0,
        }


def _pct_change(curr, prev):
    try:
        curr = float(curr); prev = float(prev)
        if prev == 0:
            return 100.0 if curr > 0 else (0.0 if curr == 0 else -100.0)
        return round((curr - prev) / prev * 100.0, 2)
    except Exception:
        return 0.0


def _period_insights(period, cur_kpis, prev_kpis, top, cur_start, cur_end, anomalies_count):
    cfg = PERIOD_CONFIG.get(period, PERIOD_CONFIG["monthly"])
    insights = []

    rev_growth = _pct_change(cur_kpis.get("total_revenue", 0), prev_kpis.get("total_revenue", 0))
    if rev_growth > 5:
        insights.append(f"Revenue grew {rev_growth}% vs previous {cfg['label'].lower()} period.")
    elif rev_growth < -5:
        insights.append(f"Revenue fell {abs(rev_growth)}% vs previous {cfg['label'].lower()} period — investigate.")
    else:
        insights.append(f"Revenue was stable ({rev_growth}%) vs previous {cfg['label'].lower()} period.")

    ord_growth = _pct_change(cur_kpis.get("total_orders", 0), prev_kpis.get("total_orders", 0))
    insights.append(f"Orders changed by {ord_growth}% period-over-period.")

    cust_growth = _pct_change(cur_kpis.get("unique_customers", 0), prev_kpis.get("unique_customers", 0))
    if cust_growth > 0:
        insights.append(f"Active customers up {cust_growth}% — acquisition is working.")
    elif cust_growth < 0:
        insights.append(f"Active customers down {abs(cust_growth)}% — launch a reactivation push.")

    aov_curr = cur_kpis.get("avg_order_value", 0)
    aov_prev = prev_kpis.get("avg_order_value", 0)
    if aov_curr and aov_prev and aov_curr < aov_prev * 0.95:
        insights.append(f"AOV dropped to ₹{aov_curr:,.2f} from ₹{aov_prev:,.2f} — review pricing & bundles.")

    if top:
        insights.append(f"Top product this {cfg['label'].lower()} period: '{top[0]['product']}' (₹{top[0]['value']:,.2f}).")

    if anomalies_count:
        insights.append(f"{anomalies_count} anomalies detected in this period — review the Analyze page.")

    return insights


def _period_recommendations(period, cur_kpis, prev_kpis, top):
    cfg = PERIOD_CONFIG.get(period, PERIOD_CONFIG["monthly"])
    recs = []
    rev_growth = _pct_change(cur_kpis.get("total_revenue", 0), prev_kpis.get("total_revenue", 0))
    if rev_growth < 0:
        recs.append(f"Launch a promotion this {cfg['label'].lower()} period to reverse the decline.")
        recs.append("Audit acquisition channels and reallocate spend to top performers.")
    else:
        recs.append(f"Reinvest in best-performing channels to compound {cfg['label'].lower()} growth.")
    if cur_kpis.get("unique_customers", 0) < prev_kpis.get("unique_customers", 0):
        recs.append("Run a win-back campaign targeting dormant customers.")
    if top and len(top) >= 2:
        recs.append(f"Bundle '{top[0]['product']}' with '{top[1]['product']}' to lift AOV.")
    recs.append(f"Schedule the next {cfg['label'].lower()} report review to track progress.")
    return recs


def build_period_report(df, meta, period="monthly"):
    cfg = PERIOD_CONFIG.get(period, PERIOD_CONFIG["monthly"])
    cols = get_columns(df)
    date_col = cols.get("date")

    if not date_col or date_col not in df.columns or df[date_col].isna().all():
        return {
            "available": False,
            "period": period,
            "note": "Dataset has no usable date column — falling back to executive report.",
            "fallback": build_report(df, meta),
        }

    bounds = _period_bounds(date_col, period, df=df)
    if not bounds:
        return {"available": False, "period": period, "note": f"Unknown period '{period}'."}
    cur_start, cur_end, prev_start, prev_end = bounds

    cur_df  = _filter_window(df, date_col, cur_start, cur_end)
    prev_df = _filter_window(df, date_col, prev_start, prev_end)

    cur_kpis  = _safe_kpis(cur_df)
    prev_kpis = _safe_kpis(prev_df)

    try:
        top = top_products(cur_df, n=5) if not cur_df.empty else []
    except Exception:
        top = []
    try:
        cats = category_breakdown(cur_df)[:5] if not cur_df.empty else []
    except Exception:
        cats = []
    try:
        trend = aggregate_revenue(cur_df, freq=cfg["freq"]) if not cur_df.empty else []
    except Exception:
        trend = []
    try:
        segs = customer_segments(cur_df) if not cur_df.empty else {"segments": []}
    except Exception:
        segs = {"segments": []}
    try:
        anom = detect_anomalies(cur_df) if not cur_df.empty else {"count": 0}
    except Exception:
        anom = {"count": 0}

    growth_revenue    = _pct_change(cur_kpis.get("total_revenue", 0),  prev_kpis.get("total_revenue", 0))
    growth_orders     = _pct_change(cur_kpis.get("total_orders", 0),   prev_kpis.get("total_orders", 0))
    growth_customers  = _pct_change(cur_kpis.get("unique_customers", 0), prev_kpis.get("unique_customers", 0))

    return {
        "available": True,
        "period": period,
        "period_label": cfg["label"],
        "frequency": cfg["freq"],
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "dataset": meta["name"],
        "window": {
            "current":  {"start": cur_start.strftime("%Y-%m-%d"),  "end": cur_end.strftime("%Y-%m-%d")},
            "previous": {"start": prev_start.strftime("%Y-%m-%d"), "end": prev_end.strftime("%Y-%m-%d")},
        },
        "kpis": cur_kpis,
        "previous_kpis": prev_kpis,
        "growth": {
            "revenue_pct":   growth_revenue,
            "orders_pct":    growth_orders,
            "customers_pct": growth_customers,
        },
        "top_categories": cats,
        "top_products": top,
        "revenue_trend": trend,
        "segments": segs,
        "anomalies_detected": anom.get("count", 0),
        "insights": _period_insights(period, cur_kpis, prev_kpis, top, cur_start, cur_end, anom.get("count", 0)),
        "recommendations": _period_recommendations(period, cur_kpis, prev_kpis, top),
    }


def _insights(kpis, forecast, segments, top):
    insights = []
    g = kpis.get("month_over_month_growth", 0)
    if g > 5:
        insights.append(f"Strong momentum: revenue grew {g}% month-over-month.")
    elif g < -5:
        insights.append(f"Revenue contracted {abs(g)}% MoM — investigate root causes.")
    else:
        insights.append(f"Revenue is stable at {g}% MoM.")

    aov = kpis.get("avg_order_value", 0)
    if aov:
        insights.append(f"Average order value is ₹{aov:,.2f}. Consider bundles or upsells to lift AOV.")

    if forecast and "trend" in forecast:
        insights.append(
            f"Forecast model projects a {forecast['trend']} trend "
            f"({forecast.get('projected_change_pct', 0)}% projected change)."
        )

    if segments.get("segments"):
        vip = next((s["value"] for s in segments["segments"] if s["name"] == "VIP"), 0)
        at_risk = next((s["value"] for s in segments["segments"] if s["name"] == "At Risk"), 0)
        if vip:
            insights.append(f"{vip} VIP customers drive disproportionate revenue — protect them with loyalty perks.")
        if at_risk:
            insights.append(f"{at_risk} customers are at risk of churn — launch a win-back campaign.")

    if top:
        insights.append(f"Top SKU '{top[0]['product']}' generated ₹{top[0]['value']:,.2f}; ensure inventory coverage.")
    return insights


def _recommendations(kpis, forecast):
    recs = []
    g = kpis.get("month_over_month_growth", 0)
    if g < 0:
        recs.append("Launch a targeted promotion in the next 30 days to reverse the decline.")
        recs.append("Audit acquisition channels and pause underperforming spend.")
    else:
        recs.append("Reinvest into the best performing acquisition channels to compound growth.")
    if forecast.get("trend") == "downward":
        recs.append("Diversify product mix to reduce dependency on declining lines.")
    recs.append("Set up weekly KPI reviews using the Dashboard page.")
    recs.append("Activate the AI chat assistant to brief stakeholders on demand.")
    return recs


def build_report(df, meta):
    kpis = compute_kpis(df)
    revenue_trend = aggregate_revenue(df, freq="M")
    cat = category_breakdown(df)
    top = top_products(df, n=5)
    segments = customer_segments(df)
    forecast = forecast_series(df, "revenue", periods=6)
    anomalies = detect_anomalies(df)

    return {
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "dataset": meta["name"],
        "kpis": kpis,
        "revenue_trend": revenue_trend,
        "top_categories": cat[:5],
        "top_products": top,
        "segments": segments,
        "forecast": {
            "trend": forecast.get("trend"),
            "projected_change_pct": forecast.get("projected_change_pct"),
            "next_periods": forecast.get("forecast", [])[:6],
        },
        "anomalies_detected": anomalies.get("count", 0),
        "insights": _insights(kpis, forecast, segments, top),
        "recommendations": _recommendations(kpis, forecast),
    }


def render_text_report(rpt, meta):
    lines = []
    if rpt.get("available") is False:
        rpt = rpt.get("fallback") or rpt

    is_period = "window" in rpt and "period" in rpt
    title = f"{rpt.get('period_label', 'EXECUTIVE').upper()} BUSINESS REPORT" if is_period else "AI BUSINESS ANALYSIS REPORT"
    lines.append(title)
    lines.append("=" * 60)
    lines.append(f"Dataset : {meta['name']}")
    lines.append(f"Generated: {rpt['generated_at']}")
    if is_period:
        w = rpt["window"]
        lines.append(f"Period  : {w['current']['start']} → {w['current']['end']}  (prev: {w['previous']['start']} → {w['previous']['end']})")
    lines.append("")

    lines.append("KEY PERFORMANCE INDICATORS")
    lines.append("-" * 60)
    for k, v in rpt["kpis"].items():
        lines.append(f"  {k:<28}: {v}")

    if is_period and "previous_kpis" in rpt:
        lines.append("")
        lines.append("GROWTH vs PREVIOUS PERIOD")
        lines.append("-" * 60)
        for k, v in (rpt.get("growth") or {}).items():
            lines.append(f"  {k:<28}: {v}%")

    lines.append("")
    lines.append("TOP CATEGORIES")
    lines.append("-" * 60)
    for c in rpt.get("top_categories", []):
        lines.append(f"  - {c['name']}: ₹{c['value']:,.2f}")

    lines.append("")
    lines.append("TOP PRODUCTS")
    lines.append("-" * 60)
    for p in rpt.get("top_products", []):
        lines.append(f"  - {p['product']}: ₹{p['value']:,.2f}")

    if is_period and rpt.get("revenue_trend"):
        lines.append("")
        lines.append(f"REVENUE TREND ({rpt.get('period_label', 'period').upper()})")
        lines.append("-" * 60)
        for p in rpt["revenue_trend"][-20:]:
            lines.append(f"  {p['period']}: ₹{p['revenue']:,.2f}")

    if not is_period and "forecast" in rpt:
        fc = rpt["forecast"]
        lines.append("")
        lines.append("FORECAST (next periods)")
        lines.append("-" * 60)
        lines.append(f"  Trend: {fc.get('trend')}")
        lines.append(f"  Projected change: {fc.get('projected_change_pct')}%")
        for f in fc.get("next_periods", []):
            lines.append(f"  {f['period']}: ₹{f['forecast']:,.2f}  (range ₹{f['lower']:,.2f} - ₹{f['upper']:,.2f})")

    lines.append("")
    lines.append("INSIGHTS")
    lines.append("-" * 60)
    for i in rpt.get("insights", []):
        lines.append(f"  * {i}")

    lines.append("")
    lines.append("RECOMMENDATIONS")
    lines.append("-" * 60)
    for r in rpt.get("recommendations", []):
        lines.append(f"  -> {r}")

    lines.append("")
    lines.append(f"Anomalies detected: {rpt.get('anomalies_detected', 0)}")
    return "\n".join(lines)
