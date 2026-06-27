import os
import re
import json
import urllib.request
import urllib.error

from analysis import (
    get_columns,
    compute_kpis,
    aggregate_revenue,
    category_breakdown,
    top_products,
    customer_segments,
)
from ml_models import forecast_series, detect_anomalies
from competitors import analyze_competitors
from segmentation import rfm_segments


OLLAMA_HOST  = os.environ.get("OLLAMA_HOST", "http://localhost:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "llama3.2")
OLLAMA_TIMEOUT = int(os.environ.get("OLLAMA_TIMEOUT", "60"))


SYSTEM_PROMPT = """You are an experienced AI Business Analyst embedded in an
analytics platform. Your job is to help executives interpret their business
data and make decisions.

You will be given a JSON snapshot of the user's current dataset (KPIs, revenue
trend, top products, top categories, customer segments, forecast, anomalies and
competitive benchmark). Always ground your answers in this data.

Rules:
- Be concise, direct, and professional. Prefer short paragraphs or bullet lists.
- Use currency formatting (e.g. 1.23M, 45.6K) when reporting revenue.
- Quote percentages with one decimal place.
- If the user's question cannot be answered from the data, say so plainly and
  suggest what data would be needed.
- Never invent numbers. If a value is missing in the context, say "not available".
- When asked for predictions, refer to the provided forecast block instead of
  making up your own numbers.
- When asked for recommendations, give 2-4 actionable suggestions tied to the data.
"""


def _fmt_money(v):
    try:
        v = float(v)
    except Exception:
        return str(v)
    if abs(v) >= 1_000_000:
        return f"{v/1_000_000:.2f}M"
    if abs(v) >= 1_000:
        return f"{v/1_000:.2f}K"
    return f"{v:,.2f}"


def build_context(df, meta):
    if df is None:
        return {"dataset": None, "note": "No dataset loaded."}
    cols = get_columns(df)
    kpis = compute_kpis(df)
    trend = aggregate_revenue(df, freq="M")
    forecast = forecast_series(df, "revenue", 6)
    segments = customer_segments(df)
    cats = category_breakdown(df)[:5]
    products = top_products(df, n=5)

    rfm_summary = {}
    try:
        rfm = rfm_segments(df)
        if rfm.get("available"):
            rfm_summary = {
                "total_customers": rfm["total_customers"],
                "avg_monetary_per_customer": rfm["avg_monetary_per_customer"],
                "has_recency": rfm["has_recency"],
                "tiers": [
                    {
                        "name": s["name"],
                        "count": s["count"],
                        "pct_customers": s["pct_customers"],
                        "pct_revenue": s["pct_revenue"],
                        "avg_monetary": s["avg_monetary"],
                    }
                    for s in rfm["segments"]
                ],
            }
    except Exception:
        pass

    forecast_summary = {}
    if "error" not in forecast:
        forecast_summary = {
            "model": forecast.get("model"),
            "trend": forecast.get("trend"),
            "projected_change_pct": forecast.get("projected_change_pct"),
            "next_periods": forecast.get("forecast", [])[:6],
        }

    anomaly_count = 0
    try:
        anomaly_count = detect_anomalies(df).get("count", 0)
    except Exception:
        pass

    market = {}
    try:
        m = analyze_competitors(df, "retail")
        market = {
            "industry": m["industry"],
            "your_aov": m["benchmark"]["your_aov"],
            "industry_aov": m["benchmark"]["industry_aov"],
            "your_growth_pct": m["benchmark"]["your_growth_pct"],
            "industry_growth_pct": m["benchmark"]["industry_growth_pct"],
            "percentile": m["benchmark"]["percentile"],
            "top_competitor": m["competitors"][0] if m["competitors"] else None,
        }
    except Exception:
        pass

    return {
        "dataset_name": meta.get("name") if meta else None,
        "schema": cols,
        "kpis": kpis,
        "monthly_revenue_trend": trend[-12:],
        "top_categories": cats,
        "top_products": products,
        "customer_segments": segments,
        "rfm_segments": rfm_summary,
        "forecast": forecast_summary,
        "anomalies_detected": anomaly_count,
        "market_benchmark": market,
    }


def _call_ollama(question, context, history=None):
    url = f"{OLLAMA_HOST.rstrip('/')}/api/chat"
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "system",
            "content": "DATA CONTEXT (JSON):\n" + json.dumps(context, default=str)[:8000],
        },
    ]
    # Add conversation history if provided
    if history:
        for msg in history[-10:]:  # Last 10 messages for context
            messages.append({
                "role": "user" if msg.get("role") == "user" else "assistant",
                "content": msg.get("content", ""),
            })
    messages.append({"role": "user", "content": question})

    payload = {
        "model": OLLAMA_MODEL,
        "stream": False,
        "options": {"temperature": 0.2, "num_ctx": 4096},
        "messages": messages,
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=OLLAMA_TIMEOUT) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    msg = (data.get("message") or {}).get("content", "").strip()
    if not msg:
        raise RuntimeError("Empty response from Ollama")
    return msg


def _intent(q):
    q = q.lower()
    rules = [
        ("greeting", r"\b(hi|hello|hey|yo|good (morning|afternoon|evening))\b"),
        ("help", r"\b(help|what can you do|capabilities|features)\b"),
        ("kpi", r"\b(kpi|overview|summary|how (are|is) (we|business)|status)\b"),
        ("revenue", r"\b(revenue|sales|income|earning|turnover)\b"),
        ("growth", r"\b(growth|growing|trend|mom|month over month|increase|decrease)\b"),
        ("forecast", r"\b(forecast|predict|future|next month|projection|outlook)\b"),
        ("top_products", r"\b(top|best|popular) (products?|items?|sellers?)\b"),
        ("category", r"\b(category|categories|segment|department)\b"),
        ("customers", r"\b(customers?|clients?|users?|segment|loyal|vip|churn)\b"),
        ("orders", r"\b(orders?|transactions?|aov|average order)\b"),
        ("anomaly", r"\b(anomal|outlier|unusual|strange)\b"),
        ("competitor", r"\b(competitor|market|industry|rival)\b"),
        ("report", r"\b(report|summary|export|download)\b"),
    ]
    for name, pat in rules:
        if re.search(pat, q):
            return name
    return "unknown"


def _rule_based_answer(question, df, meta):
    intent = _intent(question)
    kpis = compute_kpis(df)

    if intent == "greeting":
        return "Hi! I am your AI business analyst. Ask about revenue, growth, top products, customers, forecasts, or anomalies."
    if intent == "help":
        return ("I can answer questions like:\n"
                "- What is total revenue and AOV?\n"
                "- How is month-over-month growth?\n"
                "- Forecast revenue for next 6 months\n"
                "- Show top products / categories\n"
                "- Who are the VIP customers?\n"
                "- Detect anomalies in the data")
    if intent == "kpi":
        return (f"Snapshot for {meta['name']}:\n"
                f"- Revenue: {_fmt_money(kpis['total_revenue'])}\n"
                f"- Orders: {kpis['total_orders']:,}\n"
                f"- AOV: {_fmt_money(kpis['avg_order_value'])}\n"
                f"- Customers: {kpis['unique_customers']:,}\n"
                f"- MoM Growth: {kpis['month_over_month_growth']}%")
    if intent == "revenue":
        trend = aggregate_revenue(df, "M")
        last = trend[-1] if trend else None
        msg = f"Total revenue is {_fmt_money(kpis['total_revenue'])}."
        if last:
            msg += f" Last period ({last['period']}) recorded {_fmt_money(last['revenue'])}."
        return msg
    if intent == "growth":
        g = kpis["month_over_month_growth"]
        d = "growing" if g > 0 else ("declining" if g < 0 else "flat")
        return f"Revenue is currently {d} at {g}% month-over-month."
    if intent == "forecast":
        f = forecast_series(df, "revenue", 6)
        if "error" in f:
            return f["error"]
        return (f"Forecast ({f['trend']} trend): next month ~ {_fmt_money(f['forecast'][0]['forecast'])}, "
                f"in 6 months ~ {_fmt_money(f['forecast'][-1]['forecast'])}.")
    if intent == "top_products":
        tp = top_products(df, n=5)
        return "Top products:\n" + "\n".join(f"{i+1}. {p['product']} - {_fmt_money(p['value'])}" for i, p in enumerate(tp))
    if intent == "category":
        cb = category_breakdown(df)[:5]
        return "Top categories:\n" + "\n".join(f"- {c['name']}: {_fmt_money(c['value'])}" for c in cb)
    if intent == "customers":
        seg = customer_segments(df)
        if not seg.get("segments"):
            return seg.get("note", "Need customer + revenue columns.")
        try:
            rfm = rfm_segments(df)
        except Exception:
            rfm = None
        if rfm and rfm.get("available"):
            lines = [
                f"RFM customer breakdown ({rfm['total_customers']} customers, "
                f"avg spend {_fmt_money(rfm['avg_monetary_per_customer'])}):"
            ]
            for s in rfm["segments"]:
                lines.append(
                    f"- {s['name']}: {s['count']} customers "
                    f"({s['pct_customers']}%), {_fmt_money(s['avg_monetary'])} avg spend, "
                    f"{s['pct_revenue']}% of revenue"
                )
            return "\n".join(lines)
        return (f"Customer segments ({seg['total_customers']} total, "
                f"avg spend {_fmt_money(seg['avg_spend_per_customer'])}):\n"
                + "\n".join(f"- {s['name']}: {s['value']}" for s in seg["segments"]))
    if intent == "orders":
        return (f"Orders: {kpis['total_orders']:,}, AOV: {_fmt_money(kpis['avg_order_value'])}, "
                f"Units: {kpis['total_units']:,}.")
    if intent == "anomaly":
        a = detect_anomalies(df)
        return f"Anomaly scan flagged {a['count']} unusual rows."
    if intent == "competitor":
        c = analyze_competitors(df, "retail")
        return (f"You are at the {c['benchmark']['percentile']}th percentile vs. {c['industry']}. "
                f"Top opportunity: {c['opportunities'][0] if c['opportunities'] else 'N/A'}.")
    if intent == "report":
        return "Open the Reports page for a full executive report and download option."
    return "Try asking about revenue, growth, top products, customers, forecast, or anomalies."


def answer_question(question, df, meta, history=None):
    if df is None:
        return ("No dataset is loaded yet. Upload a CSV/Excel on the Upload page or "
                "use the bundled sample dataset.")

    context = build_context(df, meta)

    try:
        return _call_ollama(question, context, history=history)
    except urllib.error.URLError as e:
        fallback = _rule_based_answer(question, df, meta)
        return (f"[Ollama unreachable at {OLLAMA_HOST} - using fallback engine. "
                f"Start Ollama with `ollama serve` and pull the model: "
                f"`ollama pull {OLLAMA_MODEL}`]\n\n{fallback}")
    except Exception as e:
        fallback = _rule_based_answer(question, df, meta)
        return f"[LLM error: {e} - using fallback engine]\n\n{fallback}"
