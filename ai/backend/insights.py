"""Automated insights engine.

Every refresh, the engine scans the active dataset and returns three blocks:

* ``top_insights``   - the single most important positive finding.
* ``warnings``       - declines, anomalies, churn risks, low-margin issues.
* ``opportunities``  - rising products / segments, reactivation candidates,
                       cross-sell windows.

The wording is templated, grounded in real numbers and never invented.
"""
from datetime import datetime
import pandas as pd
import numpy as np

from analysis import (
    get_columns,
    compute_kpis,
    aggregate_revenue,
    category_breakdown,
    top_products,
)
from ml_models import forecast_series, detect_anomalies, _series_from_metric
from segmentation import rfm_segments


def _fmt_money(v):
    try:
        v = float(v)
    except Exception:
        return str(v)
    if abs(v) >= 1_000_000:
        return f"${v/1_000_000:.2f}M"
    if abs(v) >= 1_000:
        return f"${v/1_000:.2f}K"
    return f"${v:,.0f}"


def _pct(v):
    try:
        return f"{float(v):.1f}%"
    except Exception:
        return "n/a"


def _period_growth(df, freq="M", periods_back=2):
    s = _series_from_metric(df, "revenue")
    if s is None or len(s) < periods_back + 1:
        return None
    recent = s.iloc[-1]
    baseline = s.iloc[-(periods_back + 1)]
    if baseline == 0:
        return None
    return float((recent - baseline) / baseline * 100.0), str(s.index[-1]), float(baseline), float(recent)


def _dimension_growth(df, dim_col, value_col, periods_back=1):
    cols = get_columns(df)
    if not dim_col or not value_col or not cols["date"]:
        return None
    s = _series_from_metric(df, "revenue")
    if s is None or len(s) < periods_back + 2:
        return None
    work = df[[dim_col, value_col, cols["date"]]].dropna().copy()
    work[cols["date"]] = pd.to_datetime(work[cols["date"]], errors="coerce")
    work = work.dropna()
    if work.empty:
        return None
    work["period"] = work[cols["date"]].dt.to_period("M")
    periods = sorted(work["period"].unique())
    if len(periods) < periods_back + 2:
        return None
    last_periods = periods[-(periods_back + 1):]
    pivot = (
        work[work["period"].isin(last_periods)]
        .groupby([dim_col, "period"])[value_col].sum().unstack(fill_value=0)
    )
    if pivot.shape[1] < 2:
        return None
    pivot = pivot.assign(
        growth=lambda d: (d.iloc[:, -1] - d.iloc[:, -2]) / d.iloc[:, -2].replace(0, np.nan) * 100.0
    )
    return pivot["growth"].dropna().sort_values(ascending=False)


def _biggest_movers(df, dim_col, top_n=5):
    cols = get_columns(df)
    value_col = cols["revenue"]
    if not dim_col or not value_col:
        return [], []
    growth = _dimension_growth(df, dim_col, value_col, periods_back=1)
    if growth is None or growth.empty:
        return [], []
    winners = growth.head(top_n)
    losers = growth.tail(top_n).sort_values()
    return winners, losers


def _build_top_insight(df):
    """Return the single most important headline finding."""
    cols = get_columns(df)
    kpis = compute_kpis(df)

    g_data = _period_growth(df, periods_back=1)
    if g_data:
        growth, period, base, last = g_data
        if abs(growth) > 0.5:
            direction = "grew" if growth > 0 else "dropped"
            return {
                "type": "growth" if growth > 0 else "decline",
                "headline": f"Revenue {direction} {_pct(abs(growth))} in {period}.",
                "detail": (
                    f"Revenue went from {_fmt_money(base)} to {_fmt_money(last)} "
                    f"between the last two observed months. "
                    f"Total revenue on record: {_fmt_money(kpis['total_revenue'])}."
                ),
                "metric_value": round(growth, 2),
                "metric_label": "MoM revenue change",
            }

    winners, _ = _biggest_movers(df, cols.get("region"))
    if winners is not None and len(winners) > 0:
        region, pct = winners.index[0], float(winners.iloc[0])
        return {
            "type": "regional_growth",
            "headline": f"Revenue grew {_pct(pct)} in {region}.",
            "detail": (
                f"{region} outperformed every other region last month vs. the prior month. "
                f"Investigate what's driving the lift and replicate the playbook elsewhere."
            ),
            "metric_value": round(pct, 2),
            "metric_label": f"{region} growth",
        }

    winners, _ = _biggest_movers(df, cols.get("category"))
    if winners is not None and len(winners) > 0:
        cat, pct = winners.index[0], float(winners.iloc[0])
        return {
            "type": "category_growth",
            "headline": f"{cat} category grew {_pct(pct)} MoM.",
            "detail": (
                f"The {cat} category is the strongest rising line. "
                f"Consider re-allocating marketing budget to compound the momentum."
            ),
            "metric_value": round(pct, 2),
            "metric_label": f"{cat} growth",
        }

    return {
        "type": "stable",
        "headline": f"Revenue stable at {_fmt_money(kpis['total_revenue'])} total.",
        "detail": (
            f"Total revenue {_fmt_money(kpis['total_revenue'])} across "
            f"{kpis['total_orders']:,} orders. Monitor weekly for emerging trends."
        ),
        "metric_value": round(kpis["month_over_month_growth"], 2),
        "metric_label": "MoM change",
    }


def _build_warnings(df):
    warnings = []
    cols = get_columns(df)
    kpis = compute_kpis(df)

    if kpis["month_over_month_growth"] < -5:
        warnings.append({
            "icon": "trending_down",
            "title": f"Revenue down {abs(kpis['month_over_month_growth']):.1f}% MoM",
            "detail": (
                f"Last month vs. prior: meaningful decline. "
                f"Audit acquisition channels, pricing, and inventory health."
            ),
            "severity": "high" if kpis["month_over_month_growth"] < -15 else "medium",
        })

    _, losers = _biggest_movers(df, cols.get("region"), top_n=3)
    if losers is not None and len(losers) > 0:
        region, pct = losers.index[0], float(losers.iloc[0])
        if pct < -10:
            warnings.append({
                "icon": "map",
                "title": f"{region} segment dropped {abs(pct):.1f}%",
                "detail": (
                    f"{region} is your worst-performing region this period. "
                    f"Run a win-back campaign and review regional pricing."
                ),
                "severity": "high" if pct < -25 else "medium",
            })

    _, losers_cat = _biggest_movers(df, cols.get("category"), top_n=3)
    if losers_cat is not None and len(losers_cat) > 0:
        cat, pct = losers_cat.index[0], float(losers_cat.iloc[0])
        if pct < -10:
            warnings.append({
                "icon": "package",
                "title": f"{cat} sales dropped {abs(pct):.1f}%",
                "detail": (
                    f"The {cat} category is contracting. Consider promotions, "
                    f"bundle deals, or a product refresh."
                ),
                "severity": "high" if pct < -25 else "medium",
            })

    try:
        rfm = rfm_segments(df)
        if rfm.get("available"):
            at_risk = next((s for s in rfm["segments"] if s["name"] == "At Risk"), None)
            hibernating = next((s for s in rfm["segments"] if s["name"] == "Hibernating"), None)
            churn_total = (at_risk["count"] if at_risk else 0) + (hibernating["count"] if hibernating else 0)
            if churn_total > 0 and rfm["total_customers"]:
                churn_pct = churn_total / rfm["total_customers"] * 100.0
                if churn_pct > 20:
                    warnings.append({
                        "icon": "users",
                        "title": f"{churn_pct:.1f}% of customers at churn risk",
                        "detail": (
                            f"{at_risk['count'] if at_risk else 0} 'At Risk' + "
                            f"{hibernating['count'] if hibernating else 0} 'Hibernating' customers. "
                            f"Launch a reactivation sequence this week."
                        ),
                        "severity": "high" if churn_pct > 40 else "medium",
                    })
    except Exception:
        pass

    try:
        anomalies = detect_anomalies(df)
        if anomalies.get("count", 0) > 5:
            warnings.append({
                "icon": "alert",
                "title": f"{anomalies['count']} anomalous transactions detected",
                "detail": (
                    "An unusual number of outlier rows were detected. "
                    "Open the Analyze page to review them - possible fraud or data-quality issues."
                ),
                "severity": "medium",
            })
    except Exception:
        pass

    if not warnings:
        warnings.append({
            "icon": "shield",
            "title": "All clear",
            "detail": "No significant declines, churn spikes, or anomalies detected in this refresh.",
            "severity": "low",
        })
    return warnings


def _build_opportunities(df):
    opps = []
    cols = get_columns(df)
    kpis = compute_kpis(df)

    winners, _ = _biggest_movers(df, cols.get("product"), top_n=5)
    if winners is not None and len(winners) > 0:
        prod, pct = winners.index[0], float(winners.iloc[0])
        if pct > 10:
            opps.append({
                "icon": "rocket",
                "title": f"{prod} sales increased {pct:.1f}%",
                "detail": (
                    f"Top rising product. Increase stock and amplify with paid promotion "
                    f"while momentum lasts."
                ),
                "score": round(pct, 2),
            })

    winners, _ = _biggest_movers(df, cols.get("category"), top_n=5)
    if winners is not None and len(winners) > 0:
        cat, pct = winners.index[0], float(winners.iloc[0])
        if pct > 5:
            opps.append({
                "icon": "trending_up",
                "title": f"{cat} category accelerating (+{pct:.1f}%)",
                "detail": (
                    f"Re-allocate marketing budget toward the {cat} category to compound growth."
                ),
                "score": round(pct, 2),
            })

    winners, _ = _biggest_movers(df, cols.get("region"), top_n=5)
    if winners is not None and len(winners) > 0:
        region, pct = winners.index[0], float(winners.iloc[0])
        if pct > 5:
            opps.append({
                "icon": "globe",
                "title": f"{region} region surging (+{pct:.1f}%)",
                "detail": (
                    f"Replicate {region}'s playbook in slower regions and double down on local campaigns."
                ),
                "score": round(pct, 2),
            })

    try:
        rfm = rfm_segments(df)
        if rfm.get("available"):
            potential = next((s for s in rfm["segments"] if s["name"] == "Potential Loyalists"), None)
            new = next((s for s in rfm["segments"] if s["name"] == "New Customers"), None)
            if potential and potential["count"] > 0:
                opps.append({
                    "icon": "users",
                    "title": f"{potential['count']} potential loyalists ready to convert",
                    "detail": (
                        f"These recent buyers with moderate spend ({_fmt_money(potential['avg_monetary'])} avg) "
                        f"are ideal targets for a 2nd-purchase nurture flow."
                    ),
                    "score": round(potential["pct_revenue"], 2),
                })
            if new and new["count"] > 5:
                opps.append({
                    "icon": "sparkles",
                    "title": f"{new['count']} new customers to onboard",
                    "detail": (
                        "Send a welcome series and a first-purchase incentive to convert them into loyalists."
                    ),
                    "score": round(new["count"], 2),
                })
    except Exception:
        pass

    if kpis.get("avg_order_value", 0) > 0 and kpis.get("total_units", 0) > 0:
        aov = kpis["avg_order_value"]
        if aov < 100:
            opps.append({
                "icon": "cart",
                "title": f"AOV is {_fmt_money(aov)} - room to grow with bundles",
                "detail": (
                    "AOV is below the $100 line. Add product bundles, "
                    "free-shipping thresholds, or 'frequently bought together' prompts."
                ),
                "score": round(100 - aov, 2),
            })

    if not opps:
        opps.append({
            "icon": "sparkles",
            "title": "No standout opportunities this refresh",
            "detail": "Trends are stable - try uploading a longer time range to surface growth pockets.",
            "score": 0,
        })
    opps.sort(key=lambda x: x.get("score", 0), reverse=True)
    return opps


def generate_insights(df, meta=None):
    if df is None or df.empty:
        return {"available": False, "note": "Upload a dataset to generate insights."}
    return {
        "available": True,
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "dataset": (meta or {}).get("name"),
        "top_insight": _build_top_insight(df),
        "warnings":    _build_warnings(df),
        "opportunities": _build_opportunities(df),
    }
