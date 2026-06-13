import os
import uuid
from io import BytesIO
from flask import Flask, request, jsonify, send_file
from flask_cors import CORS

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
    if not question:
        return jsonify({"error": "Empty message"}), 400
    answer = answer_question(question, df, meta)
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


@app.errorhandler(404)
def not_found(_):
    return jsonify({"error": "Not found"}), 404


if __name__ == "__main__":
    _load_sample_if_empty()
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
