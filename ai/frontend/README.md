# AI Analyst — Business Intelligence Platform

> *An AI-powered analytics web application that transforms raw business data into actionable insights, forecasts, and strategic recommendations.*

---

## 1. Project Overview

**AI Analyst** is a modern, AI-driven business intelligence platform designed for **business owners, data analysts, marketers, and decision-makers** who need instant visibility into their company's performance without relying on expensive data teams or complex tools.

### The Problem

Small and mid-size businesses sit on mountains of transactional data — sales records, customer purchases, product performance — but lack the tools or expertise to extract meaning from it. Traditional BI tools are expensive, require training, and still demand manual analysis. By the time insights are delivered, the opportunity has passed.

### The Solution

AI Analyst solves this by combining **automated data analysis**, **machine learning models**, and an **AI chat assistant** into a single, beautiful web application. Users simply upload a CSV file and the platform instantly generates dashboards, forecasts, customer segments, competitor benchmarks, and strategic recommendations — all powered by AI.

### Who It's For

| User | Value |
|------|-------|
| **Business Owners** | Instant KPIs, revenue trends, and growth alerts without hiring an analyst |
| **Marketing Teams** | Customer segmentation, CLV prediction, and targeted campaign recommendations |
| **Sales Teams** | Forecast revenue, identify VIP customers, and spot upsell opportunities |
| **Data Analysts** | Rapid prototyping of ML models, anomaly detection, and automated reporting |
| **Executives** | One-click executive reports with AI-curated insights and strategic recommendations |

### Why It's Valuable

- **Time-to-insight: seconds, not weeks** — upload data and get instant analysis
- **No technical expertise required** — AI does the heavy lifting
- **Actionable, not just descriptive** — every insight comes with a recommended action
- **Beautiful, responsive UI** — works on desktop, tablet, and mobile
- **Dark & Light mode** — comfortable for any environment

---

## 2. Key Features

### 📤 Data Upload & Processing
Upload CSV, XLSX, or XLS files via drag-and-drop. The system auto-detects column types (numeric, categorical, date), previews the data, and manages multiple datasets with one-click activation.

### 📊 AI-Driven Analysis
Automatic dataset profiling including row/column counts, missing values, duplicates, and descriptive statistics. Anomaly detection via Isolation Forest flags unusual transactions. Quick ML prediction trains a full zoo of classification or regression models in one click.

### 🔮 Forecasting System
Time-series forecasting using multiple algorithms — Linear Trend, Random Forest, ARIMA, and Prophet (when installed). Models are compared side-by-side with RMSE/MAPE metrics, and the best model's forecast is displayed with confidence intervals.

### 👥 Customer Segmentation
RFM (Recency, Frequency, Monetary) tier analysis segments customers into actionable cohorts: Champions, Loyal, At Risk, Hibernating, and more. KMeans behavioral clustering with PCA visualization reveals hidden customer groups. Interactive scatter plots and radar charts make patterns visible.

### 🏢 Competitor Analysis
Industry benchmarking across retail, SaaS, ecommerce, services, and wholesale sectors. Compare your AOV, growth rate, and market percentile against industry averages. SWOT analysis identifies strengths, weaknesses, opportunities, and threats.

### 💬 AI Chat Assistant
Conversational AI powered by a local Llama 3.2 model via Ollama. Ask questions like "What are my top products?" or "Forecast revenue for 6 months" and get instant, data-grounded answers. Suggestion chips make common queries one-click.

### 📈 Reporting & Visualization
Executive, weekly, monthly, and yearly report periods with auto-generated insights and recommendations. 6 advanced visualization types: Heatmap, Treemap, Sankey, Geographic, Funnel, and Waterfall charts. All charts are responsive and interactive.

### 🤖 Model Management
Train, compare, and evaluate multiple ML algorithms side-by-side. Classification zoo: Logistic Regression, Random Forest, Extra Trees, Gradient Boosting, XGBoost. Regression zoo: Linear, Random Forest, Gradient Boosting, ElasticNet, XGBoost. Feature importance ranking and model leaderboards.

### 🎯 Recommendation Engine
Momentum-based product scoring identifies items to promote or retire. RFM-driven customer targeting for win-back, upsell, and VIP reward campaigns. Apriori association rules discover "frequently bought together" product pairs.

### 💎 Customer Lifetime Value (CLV)
Predicts 12-month CLV using AOV, purchase frequency, and recency weighting. Platinum/Gold/Silver/Bronze tier classification. High-value customer table with next-best-action recommendations per customer.

### 🔐 Authentication
Full sign-up and login system with localStorage persistence. Demo credentials for quick access. Protected routes — unauthenticated users are redirected to login. User profile display in sidebar with sign-out functionality.

### 🌗 Dark & Light Mode
Full theme support with system preference detection. Every component, chart, and text element adapts to the selected theme. Theme preference persists across sessions.

### 📱 Responsive Design
Mobile-first responsive layout with collapsible sidebar drawer. Works on phones (320px+), tablets, laptops, and desktops. Touch-friendly navigation and properly sized tap targets.

---

## 3. System Workflow

### Step 1: Authentication
```
User visits app → Redirected to /login
  → New user? Clicks "Sign up" → Fills form → Account saved → Auto-login → Dashboard
  → Existing user? Enters credentials → Validated → Dashboard
```

### Step 2: Dashboard Overview
```
Dashboard loads → Fetches KPIs, revenue trend, segments, top products
  → Displays 4 KPI cards (Revenue, Orders, AOV, Customers)
  → Shows revenue area chart, customer pie chart, product bar chart
  → Top insight card with AI-generated headline
```

### Step 3: Data Upload
```
User navigates to /upload → Drag-drops CSV file
  → File sent to backend → Columns auto-detected
  → Preview table shown → User activates dataset
  → All pages now analyze this dataset
```

### Step 4: Analysis Pipeline
```
User navigates to /analyze → Backend processes dataset
  → Numeric summary statistics computed
  → Anomaly detection via Isolation Forest runs
  → ML prediction: user selects target column → trains model zoo
  → Results displayed with best model, accuracy, and feature importance
```

### Step 5: AI/ML Processing
```
Backend receives analysis request
  → Data preprocessed (cleaning, encoding, splitting)
  → Multiple models trained in parallel
  → Metrics computed (Accuracy, R², MAE, RMSE)
  → Best model selected → Results returned to frontend
  → Frontend renders charts, tables, and recommendations
```

### Step 6: Insights & Recommendations
```
Insights engine runs on dataset
  → Top insight identified (growth, decline, or opportunity)
  → Warnings generated (churn risk, anomalies)
  → Opportunities flagged (regional growth, category gaps)
  → Recommendations computed (products, customers, inventory)
  → All displayed on dedicated pages with actions
```

### Step 7: Report Generation
```
User selects report period (Executive/Weekly/Monthly/Yearly)
  → Backend aggregates data for the period
  → KPIs computed with growth comparisons
  → AI generates insights and recommendations
  → Revenue trend table generated
  → Downloadable .txt export available
```

### Step 8: Chat Interaction
```
User asks question in AI Chat
  → Query sent to local Ollama/Llama 3.2
  → LLM generates response grounded in dataset
  → Response displayed in chat interface
  → Suggestion chips for follow-up questions
```

---

## 4. Technical Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Frontend (React)                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │  Pages    │  │Components│  │   Context API     │  │
│  │  (14)    │  │  (7)     │  │  Auth + Theme     │  │
│  └────┬─────┘  └────┬─────┘  └────────┬─────────┘  │
│       │              │                  │            │
│  ┌────┴──────────────┴──────────────────┴────────┐  │
│  │            React Router (v6)                   │  │
│  │  /login /signup / /upload /analyze /...        │  │
│  └────────────────────┬──────────────────────────┘  │
└───────────────────────┼─────────────────────────────┘
                        │ API Calls
┌───────────────────────┼─────────────────────────────┐
│                 Backend (Python)                     │
│  ┌──────────┐  ┌──────┴─────┐  ┌────────────────┐  │
│  │  FastAPI  │  │   ML/AI    │  │  Data Processing│  │
│  │  Routes   │  │  Models    │  │  (Pandas/NumPy) │  │
│  └──────────┘  └────────────┘  └────────────────┘  │
└─────────────────────────────────────────────────────┘
```

### Component Structure

```
src/
├── main.jsx                    # Entry point, BrowserRouter
├── App.jsx                     # Routes, ThemeProvider, AuthProvider
├── index.css                   # CSS variables, theme system, utilities
├── api.js                      # Backend API client
│
├── context/
│   ├── ThemeContext.jsx         # Dark/light mode state + localStorage
│   └── AuthContext.jsx          # Login/signup/logout + localStorage
│
├── components/
│   ├── Sidebar.jsx             # Navigation, user profile, logout
│   ├── Section.jsx             # Reusable card section wrapper
│   ├── KpiCard.jsx             # Metric card with trend badge
│   ├── Loader.jsx              # Loading spinner
│   ├── ErrorBoundary.jsx       # React error boundary
│   └── ThemeToggle.jsx         # Sun/moon toggle button
│
└── pages/
    ├── Login.jsx               # Sign in form
    ├── SignUp.jsx               # Registration form
    ├── Dashboard.jsx            # Main KPIs, charts, insights
    ├── Upload.jsx               # Drag-drop file upload
    ├── Analyze.jsx              # Stats, anomalies, quick ML
    ├── Segments.jsx             # RFM + KMeans clustering
    ├── Insights.jsx             # AI-generated insights
    ├── Recommendations.jsx      # Products, customers, inventory
    ├── CLV.jsx                  # Lifetime value prediction
    ├── Visualizations.jsx       # 6 advanced chart types
    ├── Models.jsx               # Full ML model zoo
    ├── Forecast.jsx             # Time-series forecasting
    ├── Chat.jsx                 # AI assistant interface
    ├── Competitors.jsx          # Market benchmarks + SWOT
    └── Reports.jsx              # Period reports + export
```

### Routing System

| Route | Page | Protected | Description |
|-------|------|-----------|-------------|
| `/login` | Login | No | User authentication |
| `/signup` | SignUp | No | New user registration |
| `/` | Dashboard | Yes | Main KPIs and charts |
| `/upload` | Upload | Yes | Data file upload |
| `/analyze` | Analyze | Yes | Dataset profiling + ML |
| `/segments` | Segments | Yes | Customer segmentation |
| `/insights` | Insights | Yes | AI-generated insights |
| `/recommendations` | Recommendations | Yes | Strategic recommendations |
| `/clv` | CLV | Yes | Lifetime value prediction |
| `/visualizations` | Visualizations | Yes | Advanced charts |
| `/models` | Models | Yes | ML model training |
| `/forecast` | Forecast | Yes | Revenue forecasting |
| `/chat` | Chat | Yes | AI chat assistant |
| `/competitors` | Competitors | Yes | Market analysis |
| `/reports` | Reports | Yes | Period reports |

### State Management

**AuthContext** manages:
- `user` — current logged-in user object (persisted in localStorage)
- `users` — all registered users (persisted in localStorage)
- `login(username, password)` — authenticate existing user
- `signup({ username, password, name, role })` — register new user
- `logout()` — clear session
- `loading` / `error` — form state

**ThemeContext** manages:
- `theme` — "dark" or "light" (persisted in localStorage)
- `toggleTheme()` — switch themes
- Applies class to `<html>` element for CSS variable switching

### Error Handling

**ErrorBoundary** catches React rendering errors and displays:
- Error message
- Stack trace (collapsible)
- "Try again" button to retry rendering

Each page route is wrapped in ErrorBoundary so one page crash doesn't break the entire app.

---

## 5. AI/Analytics Layer Explanation

### Chat Assistant (LLM)
The AI Chat uses a **local Llama 3.2 model** served via **Ollama**. When a user asks a question:
1. The query is sent to the Ollama API endpoint
2. The LLM receives the question along with dataset context
3. It generates a response grounded in the actual data
4. The response is displayed in the chat interface
5. If Ollama is offline, a status indicator shows the connection state

### Forecasting Engine
Time-series forecasting uses multiple algorithms:
- **Linear Trend** — fits a linear regression on time index
- **Random Forest** — ensemble of decision trees on lagged features
- **ARIMA** — autoregressive integrated moving average (via statsmodels)
- **Prophet** — Facebook's additive regression model (optional install)

Each model is trained on historical data, evaluated on RMSE/MAPE, and the best performer is selected automatically.

### Customer Segmentation
Two complementary approaches:
- **RFM Analysis** — scores customers on Recency (how recent), Frequency (how often), and Monetary (how much) value, then buckets into named tiers
- **KMeans Clustering** — unsupervised ML groups customers by behavioral features, with PCA reducing dimensions for visualization

### Recommendation Engine
Three recommendation strategies:
1. **Product Momentum** — scores products on MoM revenue and unit growth
2. **Collaborative Filtering** — item-based cosine similarity finds products frequently bought together
3. **Apriori Algorithm** — mines association rules (support, confidence, lift) from transaction baskets

### CLV Prediction
Customer Lifetime Value is calculated as:
```
CLV = AOV × Orders/Month × Horizon × Recency Factor
```
Where recency factor weights recent customers higher. Customers are then tiered by percentile: Platinum (≥85th), Gold (≥60th), Silver (≥30th), Bronze (<30th).

### Anomaly Detection
Uses **Isolation Forest** — an unsupervised ensemble method that isolates anomalies by randomly partitioning features. Points requiring fewer partitions are more anomalous. Flagged transactions are displayed with their anomaly scores.

---

## 6. Use Cases

### 🎯 Marketing Optimization
A marketing team uploads 12 months of transaction data. AI Analyst immediately identifies Champions (high-value repeat buyers) for VIP campaigns, At-Risk customers for win-back emails, and product associations for cross-sell bundles — all without writing a single SQL query.

### 👥 Customer Behavior Analysis
A D2C brand uses Segmentation to discover that 15% of customers drive 60% of revenue. The CLV page predicts which customers will become high-value over the next year, enabling early intervention with personalized offers.

### 📈 Sales Forecasting
A retail chain uses the Forecast page to predict next quarter's revenue. The system compares 4 models, selects the best performer (Random Forest with 3.2% MAPE), and projects a 12% growth — giving the CFO confidence to approve expansion plans.

### 📊 Business Intelligence Dashboards
A startup CEO checks the Dashboard every morning. KPIs show revenue is up 8% MoM, the top insight flags a regional growth opportunity, and a warning alerts to declining performance in a key product category — all in under 30 seconds.

### 🏢 Competitive Intelligence
A SaaS company uses the Competitors page to benchmark their AOV and growth rate against industry averages. The SWOT analysis reveals that while their growth outpaces the market, their AOV lags — suggesting a pricing strategy adjustment.

### 📋 Automated Reporting
An analyst generates a Monthly report with one click. It includes period-over-period KPI comparisons, top category/product tables, revenue trends, AI-generated insights, and actionable recommendations — all downloadable as a text file.

---

## 7. Future Enhancements

### Backend Integration
- **Node.js / Python FastAPI backend** for production-grade API
- **PostgreSQL / MongoDB** database for persistent data storage
- **RESTful API** with proper authentication tokens (JWT)

### Real-Time Features
- **WebSocket streaming** for live dashboard updates
- **Real-time chat** with streaming LLM responses
- **Live data ingestion** from CSV uploads or API endpoints

### Advanced ML
- **Deep learning models** (LSTM, Transformer) for improved forecasting
- **AutoML pipeline** that automatically selects the best model
- **Explainable AI (XAI)** — SHAP values for model interpretability
- **A/B testing framework** for recommendation validation

### Cloud Deployment
- **Docker containerization** for consistent deployments
- **AWS / GCP / Azure** hosting with auto-scaling
- **CI/CD pipeline** for automated testing and deployment
- **CDN** for global asset delivery

### Collaboration & Access Control
- **Multi-user workspaces** with shared datasets
- **Role-based access control (RBAC)** — Admin, Analyst, Viewer permissions
- **Commenting and annotation** on reports and insights
- **Export to PDF/Excel** with branded templates

### Data Connectivity
- **Database connectors** — MySQL, PostgreSQL, BigQuery, Snowflake
- **API integrations** — Google Analytics, Shopify, Stripe, HubSpot
- **Scheduled data refresh** with email notifications
- **Webhook support** for automated alerts

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, React Router v6, Recharts, Lucide Icons |
| Styling | Tailwind CSS 3, CSS Custom Properties |
| State | Context API (Auth + Theme) |
| Build | Vite 5 |
| AI/ML | Ollama (Llama 3.2), scikit-learn, pandas, Prophet |
| Backend | Python FastAPI (planned) |
| Database | localStorage (current), PostgreSQL (planned) |

---

## Quick Start

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build
```

### Demo Credentials
| Username | Password | Role |
|----------|----------|------|
| `admin` | `admin123` | Admin |
| `analyst` | `analyst123` | Analyst |
| `user` | `user123` | Viewer |

Or create a new account at `/signup`.

---

*Built with ❤️ for businesses that believe data should drive decisions.*
