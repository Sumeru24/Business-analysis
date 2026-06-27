import os
import uuid
import pandas as pd
from datetime import datetime, timezone
from io import BytesIO
from flask import Flask, request, jsonify, send_file
from flask_cors import CORS

from connectors import connect_paste, connect_google_sheets, connect_database, connect_api
from analysis import (
    load_dataset,
    summarize_dataset,
    compute_kpis,
    aggregate_revenue,
    category_breakdown,
    top_products,
    customer_segments,
)
from ml_models import (
    forecast_series,
    detect_anomalies,
    train_classifier,
    train_regressor,
    forecast_zoo,
)
from chat_engine import answer_question, OLLAMA_HOST, OLLAMA_MODEL
from report_gen import build_report, build_period_report, render_text_report
from competitors import analyze_competitors
from segmentation import rfm_segments, behavioral_clusters, list_segment_customers
from insights import generate_insights
from recommendations import (
    product_recommendations,
    customer_recommendations,
    inventory_recommendations,
)
from clv import rfm_scores, clv_predictions, clv_segments
from visualizations import (
    heatmap_data,
    treemap_data,
    sankey_data,
    geographic_data,
    funnel_data,
    waterfall_data,
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = Flask(__name__)
CORS(app)

DATASETS = {}
ACTIVE_DATASET_ID = {"id": None}
SOURCES = {}  # stores connection configs for refresh capability


def _set_active(dataset_id):
    ACTIVE_DATASET_ID["id"] = dataset_id


def _get_active_df():
    ds_id = ACTIVE_DATASET_ID["id"]
    if not ds_id or ds_id not in DATASETS:
        return None, None
    return DATASETS[ds_id]["df"], DATASETS[ds_id]


def _load_sample_if_empty():
    if ACTIVE_DATASET_ID["id"] is None:
        sample_path = os.path.join(BASE_DIR, "sample_data.csv")
        if os.path.exists(sample_path):
            df = load_dataset(sample_path)
            ds_id = "sample"
            DATASETS[ds_id] = {
                "df": df,
                "name": "sample_data.csv",
                "rows": len(df),
                "columns": list(df.columns),
            }
            _set_active(ds_id)


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "ai-business-analysis"})


@app.route("/api/upload", methods=["POST"])
def upload():
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400
    f = request.files["file"]
    if f.filename == "":
        return jsonify({"error": "Empty filename"}), 400
    ext = f.filename.rsplit(".", 1)[-1].lower()
    if ext not in {"csv", "xlsx", "xls"}:
        return jsonify({"error": "Only CSV / XLSX files supported"}), 400

    ds_id = str(uuid.uuid4())[:8]
    save_path = os.path.join(UPLOAD_DIR, f"{ds_id}.{ext}")
    f.save(save_path)
    try:
        df = load_dataset(save_path)
    except Exception as e:
        return jsonify({"error": f"Failed to parse file: {e}"}), 400

    DATASETS[ds_id] = {
        "df": df,
        "name": f.filename,
        "rows": len(df),
        "columns": list(df.columns),
    }
    SOURCES[ds_id] = {
        "type": "file",
        "config": {"path": save_path, "filename": f.filename},
        "last_refresh": datetime.now(timezone.utc).isoformat(),
    }
    _set_active(ds_id)
    return jsonify({
        "id": ds_id,
        "name": f.filename,
        "rows": len(df),
        "columns": list(df.columns),
        "summary": summarize_dataset(df),
    })


@app.route("/api/datasets", methods=["GET"])
def datasets():
    _load_sample_if_empty()
    items = [{
        "id": k,
        "name": v["name"],
        "rows": v["rows"],
        "columns": v["columns"],
        "active": k == ACTIVE_DATASET_ID["id"],
        "source_type": SOURCES.get(k, {}).get("type", "unknown"),
        "last_refresh": SOURCES.get(k, {}).get("last_refresh"),
    } for k, v in DATASETS.items()]
    return jsonify({"datasets": items, "active": ACTIVE_DATASET_ID["id"]})


@app.route("/api/datasets/<ds_id>/activate", methods=["POST"])
def activate(ds_id):
    if ds_id not in DATASETS:
        return jsonify({"error": "Dataset not found"}), 404
    _set_active(ds_id)
    return jsonify({"active": ds_id})


@app.route("/api/dashboard", methods=["GET"])
def dashboard():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    return jsonify({
        "dataset": meta["name"],
        "kpis": compute_kpis(df),
        "revenue_trend": aggregate_revenue(df, freq="M"),
        "revenue_daily": aggregate_revenue(df, freq="D"),
        "category": category_breakdown(df),
        "top_products": top_products(df, n=8),
        "segments": customer_segments(df),
    })


@app.route("/api/analyze", methods=["GET"])
def analyze():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    return jsonify({
        "dataset": meta["name"],
        "summary": summarize_dataset(df),
        "anomalies": detect_anomalies(df),
    })


@app.route("/api/forecast", methods=["GET"])
def forecast():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    periods = int(request.args.get("periods", 6))
    metric = request.args.get("metric", "revenue")
    return jsonify(forecast_series(df, metric=metric, periods=periods))


@app.route("/api/forecast/zoo", methods=["GET"])
def forecast_zoo_endpoint():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    periods = int(request.args.get("periods", 6))
    metric = request.args.get("metric", "revenue")
    return jsonify(forecast_zoo(df, metric=metric, periods=periods))


@app.route("/api/predict", methods=["POST"])
def predict():
    """Backward-compatible single-model classifier endpoint."""
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    payload = request.get_json(silent=True) or {}
    return jsonify(train_classifier(df, payload))


@app.route("/api/models/classification", methods=["POST"])
def models_classification():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    payload = request.get_json(silent=True) or {}
    return jsonify(train_classifier(df, payload))


@app.route("/api/models/regression", methods=["POST"])
def models_regression():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    payload = request.get_json(silent=True) or {}
    return jsonify(train_regressor(df, payload))


@app.route("/api/chat", methods=["POST"])
def chat():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    payload = request.get_json(silent=True) or {}
    question = (payload.get("message") or "").strip()
    history = payload.get("history") or []
    if not question:
        return jsonify({"error": "Empty message"}), 400
    answer = answer_question(question, df, meta, history=history)
    return jsonify({"answer": answer})


@app.route("/api/llm/status", methods=["GET"])
def llm_status():
    import urllib.request, urllib.error, json as _json
    try:
        with urllib.request.urlopen(f"{OLLAMA_HOST.rstrip('/')}/api/tags", timeout=4) as r:
            data = _json.loads(r.read().decode("utf-8"))
        models = [m.get("name", "") for m in data.get("models", [])]
        loaded = any(OLLAMA_MODEL in m for m in models)
        return jsonify({
            "available": True,
            "host": OLLAMA_HOST,
            "model": OLLAMA_MODEL,
            "model_loaded": loaded,
            "installed_models": models,
        })
    except Exception as e:
        return jsonify({
            "available": False,
            "host": OLLAMA_HOST,
            "model": OLLAMA_MODEL,
            "error": str(e),
        })


@app.route("/api/report", methods=["GET"])
def report():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    return jsonify(build_report(df, meta))


@app.route("/api/report/download", methods=["GET"])
def report_download():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    rpt = build_report(df, meta)
    text = render_text_report(rpt, meta)
    buf = BytesIO(text.encode("utf-8"))
    return send_file(buf, mimetype="text/plain", as_attachment=True,
                     download_name="business_report.txt")


@app.route("/api/report/period", methods=["GET"])
def report_period():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    period = (request.args.get("period") or "monthly").lower()
    if period not in {"weekly", "monthly", "yearly"}:
        return jsonify({"error": "period must be weekly | monthly | yearly"}), 400
    return jsonify(build_period_report(df, meta, period=period))


@app.route("/api/report/period/download", methods=["GET"])
def report_period_download():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    period = (request.args.get("period") or "monthly").lower()
    if period not in {"weekly", "monthly", "yearly"}:
        return jsonify({"error": "period must be weekly | monthly | yearly"}), 400
    rpt = build_period_report(df, meta, period=period)
    text = render_text_report(rpt, meta)
    buf = BytesIO(text.encode("utf-8"))
    return send_file(buf, mimetype="text/plain", as_attachment=True,
                     download_name=f"business_report_{period}.txt")


@app.route("/api/competitors", methods=["GET"])
def competitors():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    industry = request.args.get("industry", "retail")
    return jsonify(analyze_competitors(df, industry=industry))


@app.route("/api/segments/rfm", methods=["GET"])
def segments_rfm():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    result = rfm_segments(df)
    result["dataset"] = meta["name"] if meta else None
    return jsonify(result)


@app.route("/api/segments/rfm/<segment_name>/customers", methods=["GET"])
def segments_rfm_customers(segment_name):
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    rfm = rfm_segments(df)
    return jsonify(list_segment_customers(rfm, segment_name))


@app.route("/api/segments/clusters", methods=["GET"])
def segments_clusters():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400
    k = int(request.args.get("k", 4))
    result = behavioral_clusters(df, k=k)
    result["dataset"] = meta["name"] if meta else None
    return jsonify(result)


# ---------- Automated insights engine ----------
@app.route("/api/insights", methods=["GET"])
def insights():
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    return jsonify(generate_insights(df, meta))


# ---------- Recommendation engine ----------
@app.route("/api/recommendations/products", methods=["GET"])
def rec_products():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    n = int(request.args.get("n", 5))
    return jsonify(product_recommendations(df, n=n))


@app.route("/api/recommendations/customers", methods=["GET"])
def rec_customers():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    n = int(request.args.get("n", 10))
    return jsonify(customer_recommendations(df, n=n))


@app.route("/api/recommendations/inventory", methods=["GET"])
def rec_inventory():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    n = int(request.args.get("n", 5))
    return jsonify(inventory_recommendations(df, n=n))


# ---------- Customer Lifetime Value ----------
@app.route("/api/clv/rfm", methods=["GET"])
def clv_rfm():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    n = int(request.args.get("n", 200))
    return jsonify(rfm_scores(df, top_n=n))


@app.route("/api/clv/predict", methods=["GET"])
def clv_predict():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    n = int(request.args.get("n", 50))
    return jsonify(clv_predictions(df, top_n=n))


@app.route("/api/clv/segments", methods=["GET"])
def clv_segments_endpoint():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    k = int(request.args.get("k", 4))
    return jsonify(clv_segments(df, k=k))


# ---------- Advanced Visualizations ----------
@app.route("/api/viz/heatmap", methods=["GET"])
def viz_heatmap():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    return jsonify(heatmap_data(df))


@app.route("/api/viz/treemap", methods=["GET"])
def viz_treemap():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    return jsonify(treemap_data(df))


@app.route("/api/viz/sankey", methods=["GET"])
def viz_sankey():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    n = int(request.args.get("n", 6))
    return jsonify(sankey_data(df, top_n=n))


@app.route("/api/viz/geo", methods=["GET"])
def viz_geo():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    return jsonify(geographic_data(df))


@app.route("/api/viz/funnel", methods=["GET"])
def viz_funnel():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    return jsonify(funnel_data(df))


@app.route("/api/viz/waterfall", methods=["GET"])
def viz_waterfall():
    _load_sample_if_empty()
    df, _ = _get_active_df()
    if df is None:
        return jsonify({"available": False, "note": "No dataset loaded."})
    return jsonify(waterfall_data(df))


# =====================================================================
# Data Source Connectors
# =====================================================================

@app.route("/api/connect/paste", methods=["POST"])
def connect_paste_endpoint():
    """Ingest data from pasted CSV text."""
    payload = request.get_json(silent=True) or {}
    csv_text = (payload.get("csv_text") or "").strip()
    name = (payload.get("name") or "Pasted Data").strip()
    if not csv_text:
        return jsonify({"error": "No data provided"}), 400
    try:
        df = connect_paste(csv_text)
    except Exception as e:
        return jsonify({"error": f"Failed to parse data: {e}"}), 400

    ds_id = str(uuid.uuid4())[:8]
    DATASETS[ds_id] = {
        "df": df,
        "name": name,
        "rows": len(df),
        "columns": list(df.columns),
    }
    SOURCES[ds_id] = {
        "type": "paste",
        "config": {"name": name},
        "last_refresh": datetime.now(timezone.utc).isoformat(),
    }
    _set_active(ds_id)
    return jsonify({
        "id": ds_id,
        "name": name,
        "rows": len(df),
        "columns": list(df.columns),
        "summary": summarize_dataset(df),
    })


@app.route("/api/connect/sheets", methods=["POST"])
def connect_sheets_endpoint():
    """Ingest data from a Google Sheets URL."""
    payload = request.get_json(silent=True) or {}
    url = (payload.get("url") or "").strip()
    if not url:
        return jsonify({"error": "No URL provided"}), 400
    try:
        df = connect_google_sheets(url)
    except Exception as e:
        return jsonify({"error": f"Failed to fetch Google Sheet: {e}"}), 400

    ds_id = str(uuid.uuid4())[:8]
    name = f"Google Sheet ({ds_id})"
    DATASETS[ds_id] = {
        "df": df,
        "name": name,
        "rows": len(df),
        "columns": list(df.columns),
    }
    SOURCES[ds_id] = {
        "type": "sheets",
        "config": {"url": url},
        "last_refresh": datetime.now(timezone.utc).isoformat(),
    }
    _set_active(ds_id)
    return jsonify({
        "id": ds_id,
        "name": name,
        "rows": len(df),
        "columns": list(df.columns),
        "summary": summarize_dataset(df),
    })


@app.route("/api/connect/database", methods=["POST"])
def connect_database_endpoint():
    """Ingest data from a SQL database."""
    payload = request.get_json(silent=True) or {}
    conn_str = (payload.get("connection_string") or "").strip()
    query = (payload.get("query") or "").strip()
    name = (payload.get("name") or "SQL Database").strip()
    if not conn_str or not query:
        return jsonify({"error": "Connection string and query are required"}), 400
    try:
        df = connect_database(conn_str, query)
    except ImportError as e:
        return jsonify({"error": str(e)}), 400
    except Exception as e:
        return jsonify({"error": f"Database error: {e}"}), 400

    ds_id = str(uuid.uuid4())[:8]
    DATASETS[ds_id] = {
        "df": df,
        "name": name,
        "rows": len(df),
        "columns": list(df.columns),
    }
    SOURCES[ds_id] = {
        "type": "database",
        "config": {"connection_string": conn_str, "query": query, "name": name},
        "last_refresh": datetime.now(timezone.utc).isoformat(),
    }
    _set_active(ds_id)
    return jsonify({
        "id": ds_id,
        "name": name,
        "rows": len(df),
        "columns": list(df.columns),
        "summary": summarize_dataset(df),
    })


@app.route("/api/connect/api", methods=["POST"])
def connect_api_endpoint():
    """Ingest data from a REST API endpoint."""
    payload = request.get_json(silent=True) or {}
    url = (payload.get("url") or "").strip()
    name = (payload.get("name") or "API Source").strip()
    headers = payload.get("headers") or {}
    json_path = (payload.get("json_path") or "").strip() or None
    method = (payload.get("method") or "GET").strip().upper()
    body = payload.get("body")
    if not url:
        return jsonify({"error": "No URL provided"}), 400
    try:
        df = connect_api(url, headers=headers, json_path=json_path, method=method, body=body)
    except Exception as e:
        return jsonify({"error": f"API error: {e}"}), 400

    ds_id = str(uuid.uuid4())[:8]
    DATASETS[ds_id] = {
        "df": df,
        "name": name,
        "rows": len(df),
        "columns": list(df.columns),
    }
    SOURCES[ds_id] = {
        "type": "api",
        "config": {"url": url, "headers": headers, "json_path": json_path,
                   "method": method, "body": body, "name": name},
        "last_refresh": datetime.now(timezone.utc).isoformat(),
    }
    _set_active(ds_id)
    return jsonify({
        "id": ds_id,
        "name": name,
        "rows": len(df),
        "columns": list(df.columns),
        "summary": summarize_dataset(df),
    })


@app.route("/api/sources", methods=["GET"])
def list_sources():
    """List all data sources with their connection type and last refresh time."""
    _load_sample_if_empty()
    items = []
    for ds_id, meta in DATASETS.items():
        src = SOURCES.get(ds_id, {})
        items.append({
            "id": ds_id,
            "name": meta["name"],
            "rows": meta["rows"],
            "columns": meta["columns"],
            "active": ds_id == ACTIVE_DATASET_ID["id"],
            "source_type": src.get("type", "unknown"),
            "last_refresh": src.get("last_refresh"),
            "config": src.get("config"),
        })
    return jsonify({"sources": items, "active": ACTIVE_DATASET_ID["id"]})


@app.route("/api/sources/<ds_id>/refresh", methods=["POST"])
def refresh_source(ds_id):
    """Re-fetch data from the original source (DB, API, Sheets)."""
    if ds_id not in SOURCES:
        return jsonify({"error": "Source not found"}), 404
    src = SOURCES[ds_id]
    src_type = src["type"]
    config = src["config"]

    try:
        if src_type == "database":
            df = connect_database(config["connection_string"], config["query"])
        elif src_type == "api":
            df = connect_api(
                config["url"],
                headers=config.get("headers"),
                json_path=config.get("json_path"),
                method=config.get("method", "GET"),
                body=config.get("body"),
            )
        elif src_type == "sheets":
            df = connect_google_sheets(config["url"])
        elif src_type == "paste":
            return jsonify({"error": "Pasted data cannot be refreshed — re-paste instead"}), 400
        elif src_type == "file":
            path = config.get("path")
            if not path or not os.path.exists(path):
                return jsonify({"error": "Original file no longer exists"}), 400
            df = load_dataset(path)
        else:
            return jsonify({"error": f"Unknown source type: {src_type}"}), 400
    except Exception as e:
        return jsonify({"error": f"Refresh failed: {e}"}), 400

    DATASETS[ds_id]["df"] = df
    DATASETS[ds_id]["rows"] = len(df)
    DATASETS[ds_id]["columns"] = list(df.columns)
    SOURCES[ds_id]["last_refresh"] = datetime.now(timezone.utc).isoformat()

    return jsonify({
        "id": ds_id,
        "name": DATASETS[ds_id]["name"],
        "rows": len(df),
        "columns": list(df.columns),
        "summary": summarize_dataset(df),
    })


@app.route("/api/sources/<ds_id>", methods=["DELETE"])
def delete_source(ds_id):
    """Remove a data source."""
    if ds_id not in DATASETS:
        return jsonify({"error": "Source not found"}), 404
    del DATASETS[ds_id]
    SOURCES.pop(ds_id, None)
    if ACTIVE_DATASET_ID["id"] == ds_id:
        ACTIVE_DATASET_ID["id"] = None
    return jsonify({"deleted": ds_id})


@app.route("/api/sources/sample", methods=["POST"])
def load_sample_source():
    """Load the built-in sample dataset."""
    sample_path = os.path.join(BASE_DIR, "sample_data.csv")
    if not os.path.exists(sample_path):
        return jsonify({"error": "Sample data file not found"}), 404
    df = load_dataset(sample_path)
    ds_id = "sample"
    DATASETS[ds_id] = {
        "df": df,
        "name": "sample_data.csv",
        "rows": len(df),
        "columns": list(df.columns),
    }
    SOURCES[ds_id] = {
        "type": "sample",
        "config": {},
        "last_refresh": datetime.now(timezone.utc).isoformat(),
    }
    _set_active(ds_id)
    return jsonify({
        "id": ds_id,
        "name": "sample_data.csv",
        "rows": len(df),
        "columns": list(df.columns),
        "summary": summarize_dataset(df),
    })


# =====================================================================
# Natural Language Data Explorer
# =====================================================================

@app.route("/api/explore", methods=["POST"])
def explore_data():
    """Parse a natural language question into a pandas query and return results."""
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400

    payload = request.get_json(silent=True) or {}
    question = (payload.get("question") or "").strip()
    if not question:
        return jsonify({"error": "No question provided"}), 400

    from analysis import get_columns
    cols = get_columns(df)
    q_lower = question.lower()

    try:
        import re
        result_df = None
        explanation = ""

        # Pattern: "top N products by revenue"
        m = re.search(r"top\s+(\d+)\s+products?\s+by\s+(\w+)", q_lower)
        if m and cols.get("product"):
            n = int(m.group(1))
            metric = m.group(2)
            val_col = cols.get("revenue") if metric in ("revenue", "sales", "amount") else cols.get("quantity")
            if val_col:
                result_df = df.groupby(cols["product"])[val_col].sum().sort_values(ascending=False).head(n).reset_index()
                result_df.columns = [cols["product"], val_col]
                explanation = f"Top {n} products by {metric}"

        # Pattern: "show products where revenue > X"
        if result_df is None and cols.get("product") and cols.get("revenue"):
            m = re.search(r"(?:show|find|list)\s+products?\s+where\s+revenue\s*[><=]+\s*([\d.]+)", q_lower)
            if m:
                threshold = float(m.group(1))
                op = ">" if ">" in q_lower else "<" if "<" in q_lower else "=="
                if op == ">":
                    result_df = df[df[cols["revenue"]] > threshold][[cols["product"], cols["revenue"]]].head(20)
                elif op == "<":
                    result_df = df[df[cols["revenue"]] < threshold][[cols["product"], cols["revenue"]]].head(20)
                explanation = f"Products where revenue {op} {threshold}"

        # Pattern: "total revenue" / "total sales"
        if result_df is None and cols.get("revenue"):
            if re.search(r"total\s+(revenue|sales|amount)", q_lower):
                total = df[cols["revenue"]].sum()
                explanation = f"Total revenue: {total:,.2f}"
                result_df = pd.DataFrame([{"metric": "Total Revenue", "value": round(total, 2)}])

        # Pattern: "how many customers" / "count customers"
        if result_df is None and cols.get("customer"):
            if re.search(r"(how many|count|number of)\s+customers?", q_lower):
                count = df[cols["customer"]].nunique()
                explanation = f"Unique customers: {count}"
                result_df = pd.DataFrame([{"metric": "Unique Customers", "value": count}])

        # Pattern: "revenue by category"
        if result_df is None and cols.get("category") and cols.get("revenue"):
            if re.search(r"revenue\s+by\s+category", q_lower):
                result_df = df.groupby(cols["category"])[cols["revenue"]].sum().sort_values(ascending=False).reset_index()
                result_df.columns = [cols["category"], "revenue"]
                explanation = "Revenue breakdown by category"

        # Pattern: "revenue by region"
        if result_df is None and cols.get("region") and cols.get("revenue"):
            if re.search(r"revenue\s+by\s+region", q_lower):
                result_df = df.groupby(cols["region"])[cols["revenue"]].sum().sort_values(ascending=False).reset_index()
                result_df.columns = [cols["region"], "revenue"]
                explanation = "Revenue breakdown by region"

        # Pattern: "average order value" / "aov"
        if result_df is None and cols.get("revenue"):
            if re.search(r"(average order value|aov)", q_lower):
                aov = df[cols["revenue"]].mean()
                explanation = f"Average Order Value: {aov:,.2f}"
                result_df = pd.DataFrame([{"metric": "Average Order Value", "value": round(aov, 2)}])

        # Pattern: "orders by month"
        if result_df is None and cols.get("date"):
            if re.search(r"orders?\s+by\s+month", q_lower):
                tmp = df.copy()
                tmp[cols["date"]] = pd.to_datetime(tmp[cols["date"]], errors="coerce")
                tmp = tmp.dropna(subset=[cols["date"]])
                result_df = tmp.groupby(tmp[cols["date"]].dt.to_period("M")).size().reset_index(name="orders")
                result_df["period"] = result_df[cols["date"]].astype(str)
                result_df = result_df[["period", "orders"]]
                explanation = "Orders by month"

        # Pattern: "show all data" / "show data"
        if result_df is None:
            if re.search(r"(show|display|view)\s+(all\s+)?data", q_lower):
                result_df = df.head(50)
                explanation = f"Showing first 50 rows of {meta['name']}"

        # Pattern: "columns" / "schema"
        if result_df is None:
            if re.search(r"(columns?|schema|fields?|structure)", q_lower):
                info = [{"column": c, "dtype": str(df[c].dtype), "non_null": int(df[c].notna().sum())} for c in df.columns]
                return jsonify({
                    "explanation": f"Schema of {meta['name']} ({len(df.columns)} columns)",
                    "columns": [c for c in df.columns],
                    "preview": info,
                })

        # Pattern: "summary" / "describe"
        if result_df is None:
            if re.search(r"(summary|describe|overview|statistics)", q_lower):
                from analysis import summarize_dataset
                return jsonify({
                    "explanation": f"Summary of {meta['name']}",
                    "summary": summarize_dataset(df),
                })

        # Fallback: just show first rows
        if result_df is None:
            result_df = df.head(20)
            explanation = f"Here's a preview of your data ({len(df)} total rows)"

        # Convert result to JSON-safe format
        if isinstance(result_df, pd.DataFrame):
            preview = result_df.head(50).fillna("").to_dict(orient="records")
            columns = list(result_df.columns)
        else:
            preview = result_df
            columns = []

        return jsonify({
            "explanation": explanation,
            "columns": columns,
            "preview": preview,
            "total_rows": len(result_df) if isinstance(result_df, pd.DataFrame) else len(preview),
        })

    except Exception as e:
        return jsonify({"error": f"Could not process query: {e}"}), 400


# =====================================================================
# What-If Scenario Simulator
# =====================================================================

@app.route("/api/whatif", methods=["POST"])
def whatif_simulate():
    """Simulate what-if scenarios by adjusting parameters and recomputing KPIs."""
    _load_sample_if_empty()
    df, meta = _get_active_df()
    if df is None:
        return jsonify({"error": "No dataset loaded"}), 400

    from analysis import get_columns
    payload = request.get_json(silent=True) or {}
    cols = get_columns(df)

    # Get current KPIs as baseline
    baseline = compute_kpis(df)

    # Apply adjustments
    price_change = float(payload.get("price_change", 0)) / 100.0
    volume_change = float(payload.get("volume_change", 0)) / 100.0
    cost_change = float(payload.get("cost_change", 0)) / 100.0
    customer_change = float(payload.get("customer_change", 0)) / 100.0

    # Simulate
    rev_col = cols.get("revenue")
    qty_col = cols.get("quantity")
    cust_col = cols.get("customer")

    simulated_revenue = baseline["total_revenue"]
    simulated_orders = baseline["total_orders"]
    simulated_customers = baseline["unique_customers"]

    # Price change affects revenue directly (assuming same volume)
    if price_change != 0:
        simulated_revenue *= (1 + price_change)

    # Volume change affects quantity and orders
    if volume_change != 0:
        simulated_revenue *= (1 + volume_change)
        simulated_orders = int(simulated_orders * (1 + volume_change))

    # Customer change affects orders and unique customers
    if customer_change != 0:
        simulated_customers = int(simulated_customers * (1 + customer_change))
        simulated_orders = int(simulated_orders * (1 + customer_change))
        simulated_revenue *= (1 + customer_change)

    # Cost change affects AOV (if we model it as margin impact)
    simulated_aov = simulated_revenue / simulated_orders if simulated_orders > 0 else 0

    # Projected growth impact
    growth_impact = 0.0
    if baseline["total_revenue"] > 0:
        growth_impact = ((simulated_revenue - baseline["total_revenue"]) / baseline["total_revenue"]) * 100

    # Forecast impact using linear trend
    forecast_impact = None
    try:
        from ml_models import forecast_series
        base_forecast = forecast_series(df, "revenue", 6)
        if "error" not in base_forecast and base_forecast.get("forecast"):
            projected_base = base_forecast["forecast"][-1]["forecast"]
            projected_sim = projected_base * (1 + price_change + volume_change + customer_change)
            forecast_impact = {
                "base_projected": round(projected_base, 2),
                "simulated_projected": round(projected_sim, 2),
                "change_pct": round(((projected_sim - projected_base) / projected_base * 100) if projected_base > 0 else 0, 2),
            }
    except Exception:
        pass

    return jsonify({
        "baseline": baseline,
        "simulated": {
            "total_revenue": round(simulated_revenue, 2),
            "total_orders": simulated_orders,
            "avg_order_value": round(simulated_aov, 2),
            "unique_customers": simulated_customers,
        },
        "deltas": {
            "revenue_delta": round(simulated_revenue - baseline["total_revenue"], 2),
            "orders_delta": simulated_orders - baseline["total_orders"],
            "aov_delta": round(simulated_aov - baseline["avg_order_value"], 2),
            "customers_delta": simulated_customers - baseline["unique_customers"],
            "growth_impact_pct": round(growth_impact, 2),
        },
        "forecast_impact": forecast_impact,
        "params": {
            "price_change_pct": payload.get("price_change", 0),
            "volume_change_pct": payload.get("volume_change", 0),
            "cost_change_pct": payload.get("cost_change", 0),
            "customer_change_pct": payload.get("customer_change", 0),
        },
    })


@app.errorhandler(404)
def not_found(_):
    return jsonify({"error": "Not found"}), 404


if __name__ == "__main__":
    _load_sample_if_empty()
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
