# AI-Powered Business Analysis System

A full-stack web app that ingests business data (CSV / Excel), runs **machine-learning powered analytics** on it, and provides an AI chat assistant for executives.

## Features

### Core
- **CSV / Excel upload** with auto-detection of date, revenue, product, customer, and category columns
- **Executive dashboard** with KPIs, revenue trend, customer segmentation, top products, category mix
- **Anomaly detection** via Isolation Forest
- **AI chat assistant** powered by a **local Llama 3.2** via Ollama, grounded in your live business data. Falls back to a rule-based engine if Ollama is offline.
- **Competitor / market analysis** with industry benchmarks and SWOT
- **Auto-generated executive reports** with insights, recommendations, and `.txt` export

### Automated Insights Engine
Recomputed on every refresh — like Google Analytics Intelligence:
- **Top Insight** — the single most important finding (MoM growth, regional surge, category lift, …)
- **Warnings** — declines, anomalies, churn-risk spikes, slow-moving inventory
- **Opportunities** — rising products, accelerating categories, potential loyalists, AOV improvement

### Recommendation Engine
- **Products to Promote** — momentum scoring (recent revenue & unit growth)
- **Customers to Target** — win-back, upsell, and reward cohorts derived from RFM
- **Inventory Actions** — RESTOCK / REDUCE / DIVERSIFY based on velocity & concentration
- **Collaborative filtering** — item-based cosine similarity over the customer × product matrix
- **Association rules (Apriori)** — items frequently bought together (uses `mlxtend` if installed, hand-rolled fallback otherwise)

### Customer Lifetime Value (CLV)
- **RFM scoring** — 1–5 scores for Recency, Frequency, Monetary, with a composite
- **CLV prediction** — `AOV × orders/month × horizon × recency_factor` (configurable horizon)
- **High-value detection** — Platinum / Gold / Silver / Bronze value tiers + next-best-action
- **Value segments** — KMeans behavioral clusters on RFM features

### Advanced Visualizations
- **Heatmap** — pairwise correlation between numeric features
- **Treemap** — category → product hierarchy sized by revenue (squarified)
- **Sankey** — region → category → product flow
- **Geographic** — bubble map of revenue by region (lat/lng projection)
- **Funnel** — customer progression from buyer to champion (RFM-driven)
- **Waterfall** — period-over-period revenue bridge decomposed by category

### Model Training
Pick a target column, train a **full model zoo** in one click:
- **Classification:** Logistic Regression, Random Forest, Extra Trees, Gradient Boosting, XGBoost (optional)
  - Metrics: Accuracy · Precision · Recall · F1 · ROC AUC
- **Regression:** Linear Regression, Random Forest Regressor, Gradient Boosting Regressor, ElasticNet, XGBoost Regressor (optional)
  - Metrics: R² · MAE · RMSE
- **Forecasting:** Linear Trend, Random Forest, ARIMA (optional), Prophet (optional)
  - Metrics: RMSE · MAPE
  - Side-by-side comparison chart and leaderboard pick the best model by RMSE

## Stack

| Layer    | Tech                                                    |
| -------- | ------------------------------------------------------- |
| Backend  | Python 3.10+, Flask, pandas, scikit-learn, numpy        |
| Frontend | React 18, Vite, TailwindCSS, Recharts, lucide-react     |
| AI       | **Ollama + Llama 3.2** (local LLM) for chat; scikit-learn for ML  |

## Project layout

```
ai/
├── backend/                Flask API
│   ├── app.py              entry point + routes
│   ├── analysis.py         column detection, KPIs, aggregations
│   ├── ml_models.py        classification / regression / forecasting zoo
│   ├── chat_engine.py      rule-based AI assistant (Llama 3.2 via Ollama)
│   ├── competitors.py      industry benchmark + SWOT
│   ├── report_gen.py       executive report builder
│   ├── segmentation.py     RFM tiers + KMeans clusters
│   ├── insights.py         automated insights engine
│   ├── recommendations.py  product / customer / inventory recs
│   ├── clv.py              CLV prediction + value tiers
│   ├── visualizations.py   heatmap / treemap / sankey / geo / funnel / waterfall
│   ├── sample_data.csv     2,400-row demo dataset
│   └── requirements.txt
├── frontend/               React UI (Vite)
│   └── src/
│       ├── pages/          Dashboard, Upload, Analyze, Forecast, Chat, Competitors, Reports,
│       │                   Segments, Insights, Recommendations, CLV, Visualizations, Models
│       └── components/     Sidebar, KpiCard, Section, Loader
├── start-backend.bat       Windows launcher (backend)
├── start-frontend.bat      Windows launcher (frontend)
└── start.bat               Launch both
```

## Quick start (Windows)

### 1. Install & run Ollama (for the AI chat)

```bash
# Download from https://ollama.com/download (or `winget install Ollama.Ollama`)
ollama pull llama3.2
ollama serve            # runs at http://localhost:11434
```

If Ollama is not running, the chat assistant automatically falls back to a built-in rule-based engine and shows an "Ollama offline" badge.

### 2. (Optional) Install optional ML dependencies

```bash
cd backend
pip install -r requirements-optional.txt
```

This unlocks **XGBoost** (in the classification & regression zoos), **Prophet** and **ARIMA** (in the forecasting zoo), and **mlxtend** (for the full Apriori algorithm; without it, association-rule mining falls back to a simple pair-counting algorithm).

### 3. Launch the app

```bat
:: From the ai\ folder, just run:
.\start.bat
```

That opens two terminals:
- Backend  -> http://localhost:5000
- Frontend -> http://localhost:5173

## Manual setup

### Backend

```bash
cd backend
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
python app.py
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite proxies `/api/*` to the Flask backend automatically.

## Using your own data

Upload a CSV/XLSX with any of these column names (case-insensitive, partial match works):

| Purpose    | Recognized columns                                |
| ---------- | ------------------------------------------------- |
| Date       | `date`, `order_date`, `timestamp`, `created_at`   |
| Revenue    | `revenue`, `sales`, `amount`, `total`, `price`    |
| Quantity   | `quantity`, `qty`, `units`, `count`               |
| Product    | `product`, `item`, `sku`                          |
| Customer   | `customer`, `customer_id`, `client`, `user_id`    |
| Category   | `category`, `segment`, `type`, `department`       |
| Region     | `region`, `country`, `state`, `city`              |

A sample dataset (`sample_data.csv`) is loaded automatically the first time you open the dashboard so you can explore without uploading anything.

## API endpoints

| Method | Path                                          | Purpose                                   |
| ------ | --------------------------------------------- | ----------------------------------------- |
| GET    | `/api/health`                                 | Health check                              |
| GET    | `/api/dashboard`                              | KPIs + chart data                         |
| GET    | `/api/analyze`                                | Summary + anomalies                       |
| GET    | `/api/forecast?metric=&periods=`              | Forecast a metric (single Linear Reg)     |
| GET    | `/api/forecast/zoo?metric=&periods=`          | Forecast zoo (Linear/RF/ARIMA/Prophet)    |
| POST   | `/api/predict`                                | Backward-compatible single-model trainer  |
| POST   | `/api/models/classification`                 | Train full classification zoo            |
| POST   | `/api/models/regression`                      | Train full regression zoo                 |
| POST   | `/api/chat` `{message}`                       | AI chat (Llama 3.2 via Ollama)            |
| GET    | `/api/llm/status`                             | Ollama reachability + model               |
| GET    | `/api/report`                                 | Executive report JSON                     |
| GET    | `/api/report/download`                        | Download report as `.txt`                 |
| GET    | `/api/competitors?industry=`                  | Market analysis                           |
| POST   | `/api/upload` (multipart)                     | Upload dataset                            |
| GET    | `/api/datasets`                               | List datasets                             |
| POST   | `/api/datasets/<id>/activate`                 | Set active dataset                        |
| GET    | `/api/segments/rfm`                           | RFM tier definitions + per-tier customers  |
| GET    | `/api/segments/rfm/<name>/customers`          | Customers in a specific RFM tier          |
| GET    | `/api/segments/clusters?k=`                   | KMeans behavioral clusters (PCA scatter)  |
| GET    | `/api/insights`                               | Automated insights (top / warnings / ops) |
| GET    | `/api/recommendations/products?n=`            | Promote, decline, CF, association rules   |
| GET    | `/api/recommendations/customers?n=`           | Win-back / upsell / reward cohorts        |
| GET    | `/api/recommendations/inventory?n=`           | Restock / reduce / diversify actions      |
| GET    | `/api/clv/rfm?n=`                             | Per-customer RFM scores                   |
| GET    | `/api/clv/predict?n=`                         | CLV predictions + high-value customers    |
| GET    | `/api/clv/segments?k=`                        | KMeans value-tier clusters                |
| GET    | `/api/viz/heatmap`                            | Correlation heatmap                       |
| GET    | `/api/viz/treemap`                            | Category → product treemap                |
| GET    | `/api/viz/sankey?n=`                          | Region → category → product Sankey        |
| GET    | `/api/viz/geo`                                | Geographic bubble map                     |
| GET    | `/api/viz/funnel`                             | RFM-based conversion funnel               |
| GET    | `/api/viz/waterfall`                          | Period-over-period revenue waterfall      |

## Notes

- The chat assistant runs entirely on your machine — no API keys, no data leaves your computer. It uses **Ollama + Llama 3.2** by default. Override via env vars:
  - `OLLAMA_HOST` (default `http://localhost:11434`)
  - `OLLAMA_MODEL` (default `llama3.2` — works with any chat model like `llama3.1`, `mistral`, `qwen2.5`, etc.)
  - `OLLAMA_TIMEOUT` seconds (default `60`)
- Each chat request injects a JSON snapshot of the active dataset (KPIs, top products, segments, forecast, market benchmark) into the system prompt so the LLM answers are grounded in real numbers.
- If Ollama is unreachable, the chat falls back to a built-in rule-based engine and the chat page shows an "Ollama offline" badge.
- Uploaded files are persisted under `backend/uploads/`.
- All ML is computed on demand. The `Models` page can train several algorithms side-by-side in one click, and the `Forecast` page picks the best forecasting model by in-sample RMSE.
