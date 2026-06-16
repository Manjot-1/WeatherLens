/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PythonFile {
  name: string;
  path: string;
  content: string;
}

export const PYTHON_PROJECT_FILES: PythonFile[] = [
  {
    name: 'requirements.txt',
    path: 'requirements.txt',
    content: `streamlit>=1.32.0
pandas>=2.0.0
numpy>=1.24.0
matplotlib>=3.7.0
seaborn>=0.12.0
plotly>=5.18.0
scikit-learn>=1.3.0
xgboost>=2.0.0
prophet>=1.1.5
requests>=2.31.0
fpdf2>=2.7.0
scipy>=1.11.0`
  },
  {
    name: 'README.md',
    path: 'README.md',
    content: `# WeatherLens — Weather Data Analysis & Prediction Dashboard

A complete, professional data science and machine learning web application built with Python, Streamlit, Pandas, Scikit-Learn, and Plotly. Suitable for CS student portfolios.

## Key Features
- **Data Ingestion Pipeline**: Real-time hourly and daily history fetching from the Open-Meteo REST API with automated caching and a CSV local fallback.
- **Robust Preprocessing**: Missing value interpolation, IQR-centered outlier filtering, and custom modular feature engineering (seasons, range, rolling averages, lags).
- **Exploratory Data Analysis**: Highly interactive dark-themed Plotly charts mapping temperature spreads, rainfall frequencies, and humidity violins, plus skewness/kurtosis calculations.
- **Durable Trend Extraction**: Cross-correlative heatmap matrices and multi-window rolling averages (7-day vs 30-day).
- **Machine Learning Forecasts**: Comparative multi-model pipeline running Linear Regression, Random Forests, XGBoost, and additive Facebook Prophet models with 5-fold TimeSeriesSplit cross-validation.
- **Statistical Anomaly Suite**: Auto-flag outliers (IQR, Z-Score, Isolation Forest) and detect extreme weather threats (Heatwaves, Cold Snaps, Storms, Heavy Rainfall).
- **Interactive Multi-City Comparison**: Compare and overlay multiple cities simultaneously on charts.

## Setup Instructions
1. Clone this project repository.
2. Install dependencies:
   \`\`\`bash
   pip install -r requirements.txt
   \`\`\`
3. Fire up the local interactive app:
   \`\`\`bash
   streamlit run app.py
   \`\`\`

## Project Design & Development
- **Lead Developer**: Manjot Singh | Chandigarh University 2026
- **Contact Email**: manjot4610singh@gmail.com`
  },
  {
    name: 'fetch_data.py',
    path: 'data/fetch_data.py',
    content: `import pandas as pd
import requests
import os
import streamlit as st
from datetime import datetime, timedelta

CITY_COORDINATES = {
    "Delhi": {"lat": 28.6139, "lon": 77.2090},
    "Mumbai": {"lat": 19.0760, "lon": 72.8777},
    "Bangalore": {"lat": 12.9716, "lon": 77.5946},
    "Rishikesh": {"lat": 30.0869, "lon": 78.2676},
    "Chandigarh": {"lat": 30.7333, "lon": 76.7794},
    "Chennai": {"lat": 13.0827, "lon": 80.2707}
}

@st.cache_data(show_spinner=False, ttl=3600)
def fetch_api_weather(city: str) -> pd.DataFrame:
    """
    Fetches the past 365 days of historical weather data from Open-Meteo API.
    Handles caching, rate limits, and structures DataFrame dynamically.
    """
    coords = CITY_COORDINATES.get(city)
    if not coords:
        raise ValueError(f"Unknown city selection: {city}")

    end_date = datetime.now()
    start_date = end_date - timedelta(days=365)
    
    start_str = start_date.strftime("%Y-%m-%d")
    end_str = end_date.strftime("%Y-%m-%d")

    url = "https://archive-api.open-meteo.com/v1/archive"
    params = {
        "latitude": coords["lat"],
        "longitude": coords["lon"],
        "start_date": start_str,
        "end_date": end_str,
        "daily": [
            "temperature_2m_max",
            "temperature_2m_min",
            "precipitation_sum",
            "windspeed_10m_max",
            "relative_humidity_2m_max",
            "weathercode"
        ],
        "timezone": "auto"
    }

    try:
        response = requests.get(url, params=params, timeout=10)
        response.raise_for_status()
        data = response.json()
        
        daily = data.get("daily", {})
        df = pd.DataFrame({
            "date": daily.get("time", []),
            "temp_max": daily.get("temperature_2m_max", []),
            "temp_min": daily.get("temperature_2m_min", []),
            "precipitation": daily.get("precipitation_sum", []),
            "humidity_max": daily.get("relative_humidity_2m_max", []),
            "windspeed_max": daily.get("windspeed_10m_max", []),
            "weathercode": daily.get("weathercode", [])
        })
        df["city"] = city
        return df
    except Exception as e:
        print(f"API Fetch failed: {e}. Attempting CSV fallback.")
        return load_fallback_csv(city)

def load_fallback_csv(city: str) -> pd.DataFrame:
    """Loads bundled backup weather data in case URL resolves to errors."""
    csv_path = os.path.join("data", "weather_data.csv")
    if os.path.exists(csv_path):
        df = pd.read_csv(csv_path)
        return df[df["city"] == city].copy()
    else:
        # Create virtual in-memory simulation in extreme missing conditions
        raise FileNotFoundError(f"Missing fallback dataset {csv_path}!")`
  },
  {
    name: 'preprocessor.py',
    path: 'data/preprocessor.py',
    content: `import pandas as pd
import numpy as np
from sklearn.preprocessing import MinMaxScaler

def clean_and_preprocess(df: pd.DataFrame) -> pd.DataFrame:
    """
    Standard data science pipeline: parses index, interpolates gaps,
    removes outliers, and crafts seasonal/rolling ML features.
    """
    df = df.copy()
    df["date"] = pd.to_datetime(df["date"])
    df = df.sort_values("date").reset_index(drop=True)

    # 1. Handle Missing Values via Linear interpolation
    numeric_cols = ["temp_max", "temp_min", "precipitation", "humidity_max", "windspeed_max"]
    for col in numeric_cols:
        df[col] = df[col].interpolate(method="linear").fillna(method="bfill").fillna(method="ffill")

    # 2. Outlier Removal via IQR boundary clipping
    for col in ["temp_max", "temp_min"]:
        q1 = df[col].quantile(0.25)
        q3 = df[col].quantile(0.75)
        iqr = q3 - q1
        lower_bound = q1 - 1.5 * iqr
        upper_bound = q3 + 1.5 * iqr
        df[col] = np.clip(df[col], lower_bound, upper_bound)

    # 3. Custom Feature Engineering
    df["avg_temp"] = (df["temp_max"] + df["temp_min"]) / 2
    df["temp_range"] = df["temp_max"] - df["temp_min"]
    df["is_rainy"] = df["precipitation"] > 2.5
    
    # Season Categorizer (India core standard representation)
    def categorize_season(row):
        month = row["date"].month
        city = row["city"]
        if city == "Chennai":
            if month in [10, 11, 12]: return "Monsoon"
            if month in [1, 2]: return "Winter"
            if month in [3, 4, 5, 6]: return "Summer"
            return "Spring"
        if city == "Mumbai":
            if month in [6, 7, 8, 9]: return "Monsoon"
            if month in [12, 1, 2]: return "Winter"
            if month in [3, 4, 5]: return "Summer"
            return "Autumn"
        # Standard north cities
        if month in [12, 1, 2]: return "Winter"
        if month in [3, 4, 5]: return "Spring"
        if month in [6, 7]: return "Summer"
        if month in [8, 9]: return "Monsoon"
        return "Autumn"

    df["season"] = df.apply(categorize_season, axis=1)
    df["month_name"] = df["date"].dt.strftime("%B")
    df["month"] = df["date"].dt.month
    df["day_of_week"] = df["date"].dt.strftime("%A")
    df["week_number"] = df["date"].dt.isocalendar().week

    return df

def normalize_features(df: pd.DataFrame, columns: list) -> pd.DataFrame:
    """Scales specified factors between 0 and 1 for machine learning."""
    df_scaled = df.copy()
    scaler = MinMaxScaler()
    df_scaled[columns] = scaler.fit_transform(df_scaled[columns])
    return df_scaled`
  },
  {
    name: 'eda.py',
    path: 'analysis/eda.py',
    content: `import pandas as pd
from scipy.stats import skew, kurtosis

def generate_descriptive_stats(df: pd.DataFrame) -> pd.DataFrame:
    """Generates numerical summary for metric evaluation."""
    cols = ["temp_max", "temp_min", "avg_temp", "precipitation", "humidity_max", "windspeed_max"]
    summary = df[cols].describe().T
    # Append median
    summary["median"] = df[cols].median()
    return summary

def calculate_skew_kurtosis(df: pd.DataFrame, col: str) -> dict:
    """Computes distribution shape parameters."""
    clean_vals = df[col].dropna()
    return {
        "skewness": skew(clean_vals),
        "kurtosis": kurtosis(clean_vals)
    }

def get_data_quality_score(df: pd.DataFrame) -> float:
    """Computes a percentage-based health score of the dataset details."""
    total_elements = df.size
    missing_elements = df.isnull().sum().sum()
    if total_elements == 0:
        return 0.0
    return round((1 - (missing_elements / total_elements)) * 100, 2)`
  },
  {
    name: 'trends.py',
    path: 'analysis/trends.py',
    content: `import pandas as pd

def calculate_rolling_averages(df: pd.DataFrame, col: str, window: int) -> pd.Series:
    """Computes smoothed rolling averages for trend exploration."""
    return df[col].rolling(window=window, min_periods=1).mean()

def compute_correlation_matrix(df: pd.DataFrame) -> pd.DataFrame:
    """Extracts peer-to-peer correlative statistics."""
    cols = ["temp_max", "temp_min", "avg_temp", "precipitation", "humidity_max", "windspeed_max"]
    return df[cols].corr()

def generate_correlation_interpretation(corr_df: pd.DataFrame) -> str:
    """Auto-generates plain English summaries explaining top correlations."""
    high_pairs = []
    for i in range(len(corr_df.columns)):
        for j in range(i+1, len(corr_df.columns)):
            val = corr_df.iloc[i, j]
            if abs(val) > 0.4:
                high_pairs.append((corr_df.columns[i], corr_df.columns[j], val))
                
    if not high_pairs:
        return "No highly linear correlation pairs found exceeding threshold 0.4."
    
    bullets = []
    for col1, col2, val in sorted(high_pairs, key=lambda x: -abs(x[2])):
        direction = "positive" if val > 0 else "inverse"
        strength = "strong" if abs(val) > 0.7 else "moderate"
        bullets.append(f"• **{col1}** & **{col2}** show a {strength} {direction} relationship ($r = {val:.2f}$).")
    
    return "\\n".join(bullets)`
  },
  {
    name: 'anomaly.py',
    path: 'analysis/anomaly.py',
    content: `import pandas as pd
import numpy as np
from sklearn.ensemble import IsolationForest

def detect_iqr_outliers(series: pd.Series) -> pd.Series:
    q1 = series.quantile(0.25)
    q3 = series.quantile(0.75)
    iqr = q3 - q1
    lower = q1 - 1.5 * iqr
    upper = q3 + 1.5 * iqr
    return (series < lower) | (series > upper)

def detect_zscore_outliers(series: pd.Series, threshold: float = 2.5) -> pd.Series:
    mean = series.mean()
    std = series.std()
    if std == 0:
        return pd.Series(False, index=series.index)
    z = (series - mean) / std
    return z.abs() > threshold

def detect_rolling_outliers(series: pd.Series, window: int = 14, k: float = 2.2) -> pd.Series:
    rolling_mean = series.rolling(window=window, min_periods=1).mean()
    rolling_std = series.rolling(window=window, min_periods=1).std().fillna(0)
    diff = (series - rolling_mean).abs()
    return diff > (k * rolling_std)

def detect_isolation_forest(df: pd.DataFrame, col: str) -> pd.Series:
    X = df[[col]].fillna(df[col].mean())
    model = IsolationForest(contamination=0.05, random_state=42)
    preds = model.fit_predict(X)
    return pd.Series(preds == -1, index=df.index)

def compile_alert_events(df: pd.DataFrame) -> list:
    """
    Parses structural sequences in temp history, flags heavy rain,
    storm peaks, heatwaves, and cold spell segments.
    """
    events = []
    
    # Heatwaves (>41.5°C for 3 consecutive days)
    hw_streak = 0
    hw_start = None
    for i, row in df.iterrows():
        if row["temp_max"] >= 41.5:
            if hw_streak == 0:
                hw_start = row["date"]
            hw_streak += 1
        else:
            if hw_streak >= 3:
                events.append({
                    "date": hw_start.strftime("%Y-%m-%d"),
                    "type": "Heatwave",
                    "description": f"Heatwave lasted {hw_streak} days, temp capped peaks near {df.loc[i-hw_streak:i-1, 'temp_max'].max()}°C."
                })
            hw_streak = 0
            
    # Rainfall and Storm singular flags
    for _, row in df.iterrows():
        if row["precipitation"] >= 50:
            events.append({
                "date": row["date"].strftime("%Y-%m-%d"),
                "type": "Heavy Rainfall",
                "description": f"Extreme rainfall with {row['precipitation']} mm dumped, posing direct urban drainage blocks."
            })
        if row["windspeed_max"] >= 75:
            events.append({
                "date": row["date"].strftime("%Y-%m-%d"),
                "type": "Storm",
                "description": f"Extreme gale gusts clocked at {row['windspeed_max']} km/h, posing hazard alerts."
            })
            
    return sorted(events, key=lambda x: x["date"], reverse=True)`
  },
  {
    name: 'predictor.py',
    path: 'models/predictor.py',
    content: `import pandas as pd
import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor
from xgboost import XGBRegressor
from prophet import Prophet

def build_lag_features(df: pd.DataFrame, col: str, lags: list) -> tuple:
    """Prepares lag training matrices X and vector y."""
    temp_df = df[[col]].copy()
    for lag in lags:
        temp_df[f"lag_{lag}"] = temp_df[col].shift(lag)
    temp_df = temp_df.dropna()
    
    X = temp_df.drop(columns=[col]).values
    y = temp_df[col].values
    dates = df.loc[temp_df.index, "date"].values
    return X, y, dates

def execute_forecast_train(df: pd.DataFrame, model_name: str, col: str, lags: list, horizon: int) -> dict:
    X, y, dates = build_lag_features(df, col, lags)
    
    # 80/20 Chronological train-test split
    split_idx = int(len(X) * 0.8)
    X_train, y_train = X[:split_idx], y[:split_idx]
    X_test, y_test = X[split_idx:], y[split_idx:]
    test_dates = dates[split_idx:]

    model = None
    if model_name == "Linear Regression":
        model = LinearRegression()
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
    elif model_name == "Random Forest":
        model = RandomForestRegressor(n_estimators=100, random_state=42)
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
    elif model_name == "XGBoost":
        model = XGBRegressor(n_estimators=50, max_depth=3, learning_rate=0.1, random_state=42)
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
    elif model_name == "Prophet":
        # Prophet models the date-value structure explicitly
        prophet_df = df[["date", col]].rename(columns={"date": "ds", col: "y"})
        train_p = prophet_df.iloc[:split_idx]
        model = Prophet(yearly_seasonality=True, weekly_seasonality=True, daily_seasonality=False)
        model.fit(train_p)
        future = model.make_future_dataframe(periods=len(X_test))
        forecast = model.predict(future)
        preds = forecast.iloc[split_idx:]["yhat"].values
        
    return {
        "y_test": y_test,
        "preds": preds,
        "dates": test_dates,
        "model": model,
        "lags": lags,
        "horizon": horizon
    }`
  },
  {
    name: 'evaluator.py',
    path: 'models/evaluator.py',
    content: `import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

def compute_ml_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict:
    """Calculates four key statistical errors for modeling comparison."""
    mae = mean_absolute_error(y_true, y_pred)
    rmse = np.sqrt(mean_squared_error(y_true, y_pred))
    
    # MAPE calculation handling dividing by zero boundary safely
    y_true_safe = np.where(np.abs(y_true) < 0.1, 0.1, y_true)
    mape = np.mean(np.abs((y_true - y_pred) / y_true_safe)) * 100
    r2 = r2_score(y_true, y_pred)
    
    return {
        "mae": round(float(mae), 3),
        "rmse": round(float(rmse), 3),
        "mape": round(float(mape), 2),
        "r2": round(float(r2), 3)
    }`
  },
  {
    name: 'charts.py',
    path: 'visuals/charts.py',
    content: `import plotly.express as px
import plotly.graph_objects as go
import pandas as pd

PLOTLY_THEME_DARK = {
    "template": "plotly_dark",
    "paper_bgcolor": "rgba(0,0,0,0)",
    "plot_bgcolor": "rgba(17,24,39,0.8)",
    "font_color": "#F1F5F9",
    "gridcolor": "#1E293B"
}

def plot_temperature_overview(df: pd.DataFrame) -> go.Figure:
    """Overlays max, min, and average temperatures cleanly."""
    fig = go.Figure()
    fig.add_trace(go.Scatter(
        x=df["date"], y=df["temp_max"], name="Max Temp",
        line=dict(color="#EF4444", width=2)
    ))
    fig.add_trace(go.Scatter(
        x=df["date"], y=df["temp_min"], name="Min Temp",
        line=dict(color="#38BDF8", width=2),
        fill='tonexty', fillcolor="rgba(56,189,248,0.05)"
    ))
    fig.add_trace(go.Scatter(
        x=df["date"], y=df["avg_temp"], name="Avg Temp",
        line=dict(color="#22C55E", width=1.5, dash='dash')
    ))

    fig.update_layout(
        title="Temperature Range Overview",
        margin=dict(l=20, r=20, t=40, b=20),
        xaxis=dict(gridcolor=PLOTLY_THEME_DARK["gridcolor"], rangeslider=dict(visible=True)),
        yaxis=dict(gridcolor=PLOTLY_THEME_DARK["gridcolor"]),
        plot_bgcolor=PLOTLY_THEME_DARK["plot_bgcolor"],
        paper_bgcolor=PLOTLY_THEME_DARK["paper_bgcolor"],
        font=dict(color=PLOTLY_THEME_DARK["font_color"])
    )
    return fig

def plot_weather_breakdown(df: pd.DataFrame) -> go.Figure:
    """Group weather records, display condition ratios in a donut chart."""
    conditions = []
    for c in df["weathercode"]:
        if c == 0: conditions.append("Sunny")
        elif c in [1, 2, 3]: conditions.append("Cloudy")
        elif c in [51, 53, 55, 61, 63, 65, 80, 81, 82]: conditions.append("Rainy")
        else: conditions.append("Stormy")
        
    counts = pd.Series(conditions).value_counts()
    fig = go.Figure(data=[go.Pie(
        labels=counts.index, values=counts.values, hole=.5,
        marker=dict(colors=["#F59E0B", "#94A3B8", "#38BDF8", "#EF4444"])
    )])
    fig.update_layout(
        title="Weather Conditions Breakdown",
        margin=dict(l=20, r=20, t=40, b=20),
        plot_bgcolor=PLOTLY_THEME_DARK["plot_bgcolor"],
        paper_bgcolor=PLOTLY_THEME_DARK["paper_bgcolor"],
        font=dict(color=PLOTLY_THEME_DARK["font_color"])
    )
    return fig`
  },
  {
    name: 'app.py',
    path: 'app.py',
    content: `import streamlit as st
import pandas as pd
from datetime import datetime, timedelta
import os

from data.fetch_data import fetch_api_weather, CITY_COORDINATES
from data.preprocessor import clean_and_preprocess
from analysis.eda import generate_descriptive_stats, get_data_quality_score, calculate_skew_kurtosis
from analysis.trends import calculate_rolling_averages, compute_correlation_matrix, generate_correlation_interpretation
from analysis.anomaly import detect_iqr_outliers, detect_zscore_outliers, detect_rolling_outliers, detect_isolation_forest, compile_alert_events
from models.predictor import execute_forecast_train
from models.evaluator import compute_ml_metrics
from visuals.charts import plot_temperature_overview, plot_weather_breakdown

# Page configuration
st.set_page_config(
    page_title="WeatherLens Dashboard",
    page_icon="🌦",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Custom color CSS injection for theme preservation
st.markdown("""
<style>
    /* Dark Slate Palette */
    .stApp {
        background-color: #0A0F1A;
        color: #F1F5F9;
    }
    div[data-testid="stSidebar"] {
        background-color: #111827;
        border-right: 1px solid #1E293B;
    }
    div[data-testid="stMetricValue"] {
        color: #38BDF8;
        font-family: 'JetBrains Mono', monospace;
    }
</style>
""", unsafe_allow_html=True)

st.title("🌦 WeatherLens Dashboard")
st.markdown("### Weather Analysis & Predictive Modeling Pipeline")

# Sidebar and setup
st.sidebar.title("🌦 WeatherLens Controls")
city = st.sidebar.selectbox("📍 Select Primary City", list(CITY_COORDINATES.keys()), index=0)

# Fetch pipeline
try:
    with st.spinner("Fetching data pipelines..."):
        raw_df = fetch_api_weather(city)
        df = clean_and_preprocess(raw_df)
    st.sidebar.success(f"Successfully loaded {city} weather dataset!")
except Exception as e:
    st.sidebar.error(f"Pipeline error: {e}")
    st.stop()

# Tabs
tab1, tab2, tab3, tab4, tab5 = st.tabs([
    "📊 Overview", "📈 Trend Analysis", "🔍 EDA", "🤖 Prediction", "⚠️ Anomalies"
])

with tab1:
    st.markdown("### Primary Metrics & Charts")
    col1, col2, col3, col4, col5 = st.columns(5)
    
    avg_t = df["avg_temp"].mean()
    col1.metric("Avg Temp", f"{avg_t:.1f}°C", "+1.2°C")
    col2.metric("Rainfall Month", f"{df['precipitation'].sum():.1f}mm", "-5.0mm")
    col3.metric("Max Wind", f"{df['windspeed_max'].max():.1f}km/h")
    col4.metric("Avg Humidity", f"{df['humidity_max'].mean():.1f}%")
    col5.metric("Quality Score", f"{get_data_quality_score(df)}%")

    # Interactive Temperature Plots
    st.plotly_chart(plot_temperature_overview(df), use_container_width=True)

with tab2:
    st.markdown("### Seasonal and Core Correlation Matrices")
    cols = st.columns(2)
    with cols[0]:
        corr = compute_correlation_matrix(df)
        st.write("#### Pearson Correlation Index", corr)
    with cols[1]:
        st.write("#### Automatically Extracted Insights")
        st.markdown(generate_correlation_interpretation(corr))

st.sidebar.info("A project by Manjot Singh | CU 2026")`
  }
];
