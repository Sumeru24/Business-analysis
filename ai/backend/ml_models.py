import warnings
import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression, LogisticRegression, ElasticNet
from sklearn.ensemble import (
    IsolationForest,
    RandomForestClassifier,
    RandomForestRegressor,
    ExtraTreesClassifier,
    GradientBoostingClassifier,
    GradientBoostingRegressor,
)
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    r2_score,
    mean_absolute_error,
    mean_squared_error,
)

from analysis import get_columns, aggregate_revenue

warnings.filterwarnings("ignore")

try:
    from xgboost import XGBClassifier, XGBRegressor  # type: ignore
    HAS_XGB = True
except Exception:
    HAS_XGB = False

try:
    from prophet import Prophet  # type: ignore
    HAS_PROPHET = True
except Exception:
    HAS_PROPHET = False

try:
    from statsmodels.tsa.arima.model import ARIMA  # type: ignore
    HAS_ARIMA = True
except Exception:
    HAS_ARIMA = False


def _safe_div(a, b):
    try:
        return float(a) / float(b) if b else 0.0
    except Exception:
        return 0.0


def _series_from_metric(df, metric):
    cols = get_columns(df)
    date_col = cols["date"]
    if metric == "revenue":
        value_col = cols["revenue"]
    elif metric == "quantity":
        value_col = cols["quantity"]
    else:
        value_col = cols["revenue"]
    if not date_col or not value_col:
        return None
    tmp = df[[date_col, value_col]].dropna().copy()
    tmp[date_col] = pd.to_datetime(tmp[date_col], errors="coerce")
    tmp = tmp.dropna()
    if tmp.empty:
        return None
    s = tmp.groupby(tmp[date_col].dt.to_period("M"))[value_col].sum().sort_index()
    return s


def _daily_series_from_metric(df, metric):
    cols = get_columns(df)
    date_col = cols["date"]
    value_col = cols["revenue"] if metric == "revenue" else cols["quantity"]
    if not date_col or not value_col:
        return None
    tmp = df[[date_col, value_col]].dropna().copy()
    tmp[date_col] = pd.to_datetime(tmp[date_col], errors="coerce")
    tmp = tmp.dropna()
    if tmp.empty:
        return None
    s = tmp.groupby(tmp[date_col].dt.to_period("D"))[value_col].sum().sort_index()
    return s


def forecast_series(df, metric="revenue", periods=6):
    s = _series_from_metric(df, metric)
    if s is None or len(s) < 3:
        return {
            "error": "Not enough time-series data to forecast",
            "history": [],
            "forecast": [],
        }
    y = s.values.astype(float)
    X = np.arange(len(y)).reshape(-1, 1)
    model = LinearRegression().fit(X, y)
    fitted = model.predict(X)
    residual_std = float(np.std(y - fitted)) if len(y) > 1 else 0.0

    future_X = np.arange(len(y), len(y) + periods).reshape(-1, 1)
    future_y = model.predict(future_X)

    history = [
        {"period": p.to_timestamp().strftime("%Y-%m"), "actual": round(float(v), 2),
         "fitted": round(float(f), 2)}
        for (p, v), f in zip(s.items(), fitted)
    ]

    last_period = s.index[-1].to_timestamp()
    future_periods = pd.period_range(start=s.index[-1] + 1, periods=periods, freq="M")
    forecast = []
    for p, val in zip(future_periods, future_y):
        val = max(0.0, float(val))
        forecast.append({
            "period": p.to_timestamp().strftime("%Y-%m"),
            "forecast": round(val, 2),
            "lower": round(max(0.0, val - 1.96 * residual_std), 2),
            "upper": round(val + 1.96 * residual_std, 2),
        })

    slope = float(model.coef_[0])
    trend = "upward" if slope > 0 else ("downward" if slope < 0 else "flat")
    pct_change = 0.0
    if y[0] > 0:
        pct_change = float((future_y[-1] - y[0]) / y[0] * 100.0)

    return {
        "metric": metric,
        "history": history,
        "forecast": forecast,
        "model": "LinearRegression",
        "trend": trend,
        "slope_per_period": round(slope, 4),
        "projected_change_pct": round(pct_change, 2),
        "confidence_band_std": round(residual_std, 2),
    }


def detect_anomalies(df):
    num_df = df.select_dtypes(include=[np.number]).dropna()
    if num_df.empty or len(num_df) < 10:
        return {"count": 0, "rows": []}
    model = IsolationForest(contamination=0.05, random_state=42)
    preds = model.fit_predict(num_df)
    scores = model.score_samples(num_df)
    anomaly_idx = np.where(preds == -1)[0]
    rows = []
    for i in anomaly_idx[:15]:
        record = df.iloc[num_df.index[i]].fillna("").astype(str).to_dict()
        record["_anomaly_score"] = round(float(scores[i]), 4)
        rows.append(record)
    return {"count": int(len(anomaly_idx)), "rows": rows}


def _prepare_xy(df, target, features=None, min_rows=20):
    if not target or target not in df.columns:
        return None, None, None, "Specify a valid 'target' column."
    if not features:
        features = [c for c in df.columns if c != target]
    if not features:
        return None, None, None, "Provide at least one feature column."

    work = df[features + [target]].dropna().copy()
    if len(work) < min_rows:
        return None, None, None, f"Need at least {min_rows} clean rows to train."

    encoders = {}
    for c in work.columns:
        dtype_str = str(work[c].dtype)
        if work[c].dtype == "object" or dtype_str == "str" or dtype_str.startswith("datetime") or dtype_str == "category":
            le = LabelEncoder()
            work[c] = le.fit_transform(work[c].astype(str))
            encoders[c] = le

    X = work[features]
    y = work[target]
    return X, y, encoders, None


def _classification_metrics(y_true, y_pred, y_proba=None, n_classes=2):
    metrics = {
        "accuracy":  None,
        "precision": None,
        "recall":    None,
        "f1":        None,
        "roc_auc":   None,
    }
    try:
        metrics["accuracy"] = round(float(accuracy_score(y_true, y_pred)), 4)
        avg = "binary" if n_classes == 2 else "weighted"
        metrics["precision"] = round(float(precision_score(y_true, y_pred, average=avg, zero_division=0)), 4)
        metrics["recall"]    = round(float(recall_score(y_true, y_pred, average=avg, zero_division=0)), 4)
        metrics["f1"]        = round(float(f1_score(y_true, y_pred, average=avg, zero_division=0)), 4)
        if y_proba is not None and len(np.unique(y_true)) >= 2:
            try:
                if n_classes == 2:
                    proba_col = y_proba[:, 1] if y_proba.ndim > 1 else y_proba
                    metrics["roc_auc"] = round(float(roc_auc_score(y_true, proba_col)), 4)
                else:
                    metrics["roc_auc"] = round(
                        float(roc_auc_score(y_true, y_proba, multi_class="ovr", average="weighted")), 4
                    )
            except Exception:
                metrics["roc_auc"] = None
    except Exception:
        pass
    return metrics


def _regression_metrics(y_true, y_pred):
    mse = float(mean_squared_error(y_true, y_pred))
    return {
        "r2":   round(float(r2_score(y_true, y_pred)), 4),
        "mae":  round(float(mean_absolute_error(y_true, y_pred)), 4),
        "rmse": round(float(np.sqrt(mse)), 4),
    }


def _train_one_classifier(name, model, X_train, X_test, y_train, y_test, classes):
    try:
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        proba = None
        if hasattr(model, "predict_proba"):
            try:
                proba = model.predict_proba(X_test)
            except Exception:
                proba = None
        n_classes = len(np.unique(y_test))
        metrics = _classification_metrics(y_test, preds, proba, n_classes)
        importance = None
        if hasattr(model, "feature_importances_"):
            importance = [float(v) for v in model.feature_importances_]
        elif hasattr(model, "coef_"):
            co = np.asarray(model.coef_)
            if co.ndim == 1:
                importance = [float(abs(v)) for v in co]
            else:
                importance = [float(abs(v)) for v in co.mean(axis=0)]
        return {
            "name": name,
            "trained": True,
            "metrics": metrics,
            "n_train": int(len(X_train)),
            "n_test":  int(len(X_test)),
            "classes": [str(c) for c in classes],
            "feature_importance": importance,
        }
    except Exception as e:
        return {"name": name, "trained": False, "error": str(e)}


def train_classifier(df, payload):
    target = payload.get("target")
    features = payload.get("features", [])
    X, y, encoders, err = _prepare_xy(df, target, features)
    if err:
        return {"error": err}

    if y.nunique() > 20:
        return {"error": "Target has too many classes; choose a categorical target."}
    if y.nunique() < 2:
        return {"error": "Target must have at least 2 distinct classes."}

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.25, random_state=42, stratify=y if y.nunique() > 1 else None
    )
    classes = sorted(y.unique())

    zoo = {
        "Logistic Regression": LogisticRegression(max_iter=1000),
        "Random Forest":       RandomForestClassifier(n_estimators=120, random_state=42),
        "Extra Trees":         ExtraTreesClassifier(n_estimators=120, random_state=42),
        "Gradient Boosting":   GradientBoostingClassifier(n_estimators=80, random_state=42),
    }
    if HAS_XGB:
        zoo["XGBoost"] = XGBClassifier(
            n_estimators=120, max_depth=4, learning_rate=0.1,
            eval_metric="mlogloss", random_state=42
        )

    results = []
    for name, mdl in zoo.items():
        results.append(_train_one_classifier(name, mdl, X_train, X_test, y_train, y_test, classes))

    leaderboard = sorted(
        [r for r in results if r.get("trained") and r["metrics"].get("accuracy") is not None],
        key=lambda r: r["metrics"]["accuracy"], reverse=True
    )
    best = leaderboard[0] if leaderboard else None

    feature_importance = None
    if best and best.get("feature_importance"):
        pairs = sorted(
            zip(features, best["feature_importance"]),
            key=lambda x: x[1], reverse=True
        )
        feature_importance = [
            {"feature": f, "importance": round(float(v), 4)} for f, v in pairs
        ]

    return {
        "task": "classification",
        "target": target,
        "features": features,
        "rows_used": int(len(X)),
        "n_classes": int(y.nunique()),
        "classes": [str(c) for c in classes],
        "models": results,
        "best_model": best["name"] if best else None,
        "best_accuracy": best["metrics"]["accuracy"] if best else None,
        "feature_importance": feature_importance,
        "has_xgboost": HAS_XGB,
    }


def _train_one_regressor(name, model, X_train, X_test, y_train, y_test):
    try:
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        metrics = _regression_metrics(y_test, preds)
        importance = None
        if hasattr(model, "feature_importances_"):
            importance = [float(v) for v in model.feature_importances_]
        elif hasattr(model, "coef_"):
            importance = [float(abs(v)) for v in np.asarray(model.coef_).ravel()]
        return {
            "name": name,
            "trained": True,
            "metrics": metrics,
            "n_train": int(len(X_train)),
            "n_test":  int(len(X_test)),
            "feature_importance": importance,
        }
    except Exception as e:
        return {"name": name, "trained": False, "error": str(e)}


def train_regressor(df, payload):
    target = payload.get("target")
    features = payload.get("features", [])
    X, y, encoders, err = _prepare_xy(df, target, features)
    if err:
        return {"error": err}
    if y.nunique() < 5:
        return {"error": "Regression target needs at least 5 distinct numeric values."}

    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42)

    zoo = {
        "Linear Regression":     LinearRegression(),
        "Random Forest":         RandomForestRegressor(n_estimators=120, random_state=42),
        "Gradient Boosting":     GradientBoostingRegressor(n_estimators=120, random_state=42),
        "ElasticNet":            ElasticNet(alpha=0.5, l1_ratio=0.5, random_state=42, max_iter=2000),
    }
    if HAS_XGB:
        zoo["XGBoost Regressor"] = XGBRegressor(
            n_estimators=200, max_depth=4, learning_rate=0.1, random_state=42
        )

    results = []
    for name, mdl in zoo.items():
        results.append(_train_one_regressor(name, mdl, X_train, X_test, y_train, y_test))

    leaderboard = sorted(
        [r for r in results if r.get("trained") and r["metrics"].get("r2") is not None],
        key=lambda r: r["metrics"]["r2"], reverse=True
    )
    best = leaderboard[0] if leaderboard else None

    feature_importance = None
    if best and best.get("feature_importance"):
        pairs = sorted(
            zip(features, best["feature_importance"]),
            key=lambda x: x[1], reverse=True
        )
        feature_importance = [
            {"feature": f, "importance": round(float(v), 4)} for f, v in pairs
        ]

    return {
        "task": "regression",
        "target": target,
        "features": features,
        "rows_used": int(len(X)),
        "models": results,
        "best_model": best["name"] if best else None,
        "best_r2": best["metrics"]["r2"] if best else None,
        "feature_importance": feature_importance,
        "has_xgboost": HAS_XGB,
    }


def _mape(y_true, y_pred):
    y_true = np.asarray(y_true, dtype=float)
    y_pred = np.asarray(y_pred, dtype=float)
    mask = y_true != 0
    if not mask.any():
        return None
    return float(np.mean(np.abs((y_true[mask] - y_pred[mask]) / y_true[mask])) * 100.0)


def _forecast_metrics(y_true, y_pred):
    return {
        "rmse": round(float(np.sqrt(mean_squared_error(y_true, y_pred))), 4),
        "mape": round(_mape(y_true, y_pred) or 0.0, 4),
    }


def _linear_trend_forecast(y, periods):
    X = np.arange(len(y)).reshape(-1, 1)
    model = LinearRegression().fit(X, y)
    fitted = model.predict(X)
    residual_std = float(np.std(y - fitted)) if len(y) > 1 else 0.0
    future_X = np.arange(len(y), len(y) + periods).reshape(-1, 1)
    forecast = model.predict(future_X)
    # Confidence intervals widen as we go further into the future
    ci = [1.96 * residual_std * np.sqrt(1 + i / len(y)) for i in range(periods)]
    lower = np.maximum(forecast - ci, 0)
    upper = forecast + ci
    return {
        "name": "Linear Trend",
        "trained": True,
        "fitted": fitted,
        "forecast": np.maximum(forecast, 0),
        "lower": lower.tolist(),
        "upper": upper.tolist(),
        "metrics": _forecast_metrics(y, fitted),
    }


def _rf_forecast(y, periods):
    X = np.arange(len(y)).reshape(-1, 1)
    model = RandomForestRegressor(n_estimators=120, random_state=42)
    model.fit(X, y)
    fitted = model.predict(X)
    # Use tree predictions to estimate uncertainty
    tree_preds = np.array([t.predict(X) for t in model.estimators_])
    residual_std = float(np.std(y - fitted)) if len(y) > 1 else 0.0
    future_X = np.arange(len(y), len(y) + periods).reshape(-1, 1)
    forecast = model.predict(future_X)
    # Estimate uncertainty from training residuals
    ci = [1.96 * residual_std * np.sqrt(1 + i / len(y)) for i in range(periods)]
    lower = np.maximum(forecast - ci, 0)
    upper = forecast + ci
    return {
        "name": "Random Forest",
        "trained": True,
        "fitted": fitted,
        "forecast": np.maximum(forecast, 0),
        "lower": lower.tolist(),
        "upper": upper.tolist(),
        "metrics": _forecast_metrics(y, fitted),
    }


def _arima_forecast(y, periods):
    if not HAS_ARIMA:
        return {"name": "ARIMA", "trained": False, "error": "statsmodels not installed"}
    try:
        order = (1, 1, 1)
        if len(y) < 6:
            order = (0, 1, 1)
        model = ARIMA(y, order=order)
        fit = model.fit()
        fitted = np.asarray(fit.fittedvalues)
        fc = fit.get_forecast(steps=periods)
        forecast_vals = np.asarray(fc.predicted_mean)
        conf_int = fc.conf_int(alpha=0.05)
        lower = np.maximum(np.asarray(conf_int.iloc[:, 0]), 0)
        upper = np.asarray(conf_int.iloc[:, 1])
        aligned = np.concatenate([
            np.array([fitted[0] if len(fitted) else y[0]]),
            fitted[1:] if len(fitted) > 1 else np.array([])
        ])[:len(y)]
        if len(aligned) < len(y):
            aligned = np.concatenate([aligned, np.full(len(y) - len(aligned), aligned[-1] if len(aligned) else y[0])])
        return {
            "name": "ARIMA",
            "trained": True,
            "fitted": aligned,
            "forecast": np.maximum(forecast_vals, 0),
            "lower": lower.tolist(),
            "upper": upper.tolist(),
            "metrics": _forecast_metrics(y, aligned),
        }
    except Exception as e:
        return {"name": "ARIMA", "trained": False, "error": str(e)}


def _prophet_forecast(periods_ts, y, periods):
    if not HAS_PROPHET:
        return {"name": "Prophet", "trained": False, "error": "prophet not installed"}
    try:
        df_p = pd.DataFrame({"ds": periods_ts, "y": y})
        m = Prophet(yearly_seasonality=True, weekly_seasonality=False, daily_seasonality=False)
        m.fit(df_p)
        future = m.make_future_dataframe(periods=periods, freq="M")
        fc = m.predict(future)
        fitted = fc["yhat"].iloc[:-periods].values
        forecast = np.maximum(fc["yhat"].iloc[-periods:].values, 0)
        lower = np.maximum(fc["yhat_lower"].iloc[-periods:].values, 0)
        upper = fc["yhat_upper"].iloc[-periods:].values
        if len(fitted) < len(y):
            fitted = np.concatenate([fitted, np.full(len(y) - len(fitted), fitted[-1] if len(fitted) else y[0])])
        return {
            "name": "Prophet",
            "trained": True,
            "fitted": fitted[:len(y)],
            "forecast": forecast,
            "lower": lower.tolist(),
            "upper": upper.tolist(),
            "metrics": _forecast_metrics(y, fitted[:len(y)]),
        }
    except Exception as e:
        return {"name": "Prophet", "trained": False, "error": str(e)}


def forecast_zoo(df, metric="revenue", periods=6):
    s = _series_from_metric(df, metric)
    if s is None or len(s) < 4:
        return {"error": "Need at least 4 months of data to compare forecast models."}

    y = s.values.astype(float)
    timestamps = s.index.to_timestamp()

    results = [
        _linear_trend_forecast(y, periods),
        _rf_forecast(y, periods),
        _arima_forecast(y, periods),
        _prophet_forecast(timestamps, y, periods),
    ]

    trained = [r for r in results if r.get("trained") and r["metrics"].get("rmse") is not None]
    leaderboard = sorted(trained, key=lambda r: r["metrics"]["rmse"])
    best = leaderboard[0] if leaderboard else None

    future_periods = pd.period_range(start=s.index[-1] + 1, periods=periods, freq="M")
    history = [
        {"period": p.to_timestamp().strftime("%Y-%m"), "actual": round(float(v), 2)}
        for p, v in s.items()
    ]
    future_str = [p.to_timestamp().strftime("%Y-%m") for p in future_periods]

    response = {
        "metric": metric,
        "history": history,
        "future_periods": future_str,
        "models": [
            {
                "name": r["name"],
                "trained": r.get("trained", False),
                "error": r.get("error"),
                "metrics": r.get("metrics", {}),
                "fitted": [round(float(v), 2) for v in r.get("fitted", [])] if r.get("fitted") is not None else None,
                "forecast": [round(float(v), 2) for v in r.get("forecast", [])] if r.get("forecast") is not None else None,
                "lower": [round(float(v), 2) for v in r.get("lower", [])] if r.get("lower") is not None else None,
                "upper": [round(float(v), 2) for v in r.get("upper", [])] if r.get("upper") is not None else None,
            }
            for r in results
        ],
        "best_model": best["name"] if best else None,
        "best_rmse": best["metrics"]["rmse"] if best else None,
        "best_mape": best["metrics"]["mape"] if best else None,
        "has_prophet": HAS_PROPHET,
        "has_arima": HAS_ARIMA,
    }
    return response
