from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from .config import (
    COMBINED_TIMESERIES_PATH,
    FLARE_CATALOG_PATH,
    HEL1OS_TIMESERIES_PATH,
    OUTPUT_DIR,
    RF_MODEL_PATH,
    SOLEXS_TIMESERIES_PATH,
)

FEATURE_COLUMNS = [
    "solexs_signal",
    "hel1os_signal",
    "solexs_rise_rate",
    "hel1os_spike_score",
    "solexs_roll_5m",
    "hel1os_roll_5m",
    "solexs_roll_15m",
    "hel1os_roll_15m",
    "signal_ratio",
    "spike_count_15m",
]


def _read_timeseries(path: Path, signal_column: str) -> pd.DataFrame:
    if not path.exists():
        return pd.DataFrame(columns=["timestamp", signal_column])
    df = pd.read_csv(path)
    if df.empty or "timestamp" not in df or signal_column not in df:
        return pd.DataFrame(columns=["timestamp", signal_column])
    df = df[["timestamp", signal_column]].copy()
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    df[signal_column] = pd.to_numeric(df[signal_column], errors="coerce")
    return df.dropna(subset=["timestamp"]).sort_values("timestamp")


def _resample(df: pd.DataFrame, signal_column: str, freq: str = "60s") -> pd.DataFrame:
    if df.empty:
        return pd.DataFrame(columns=["timestamp", signal_column])
    out = (
        df.set_index("timestamp")
        .sort_index()[signal_column]
        .resample(freq)
        .mean()
        .interpolate(limit=2, limit_direction="both")
        .reset_index()
    )
    return out


def _rolling_median(series: pd.Series, window: int) -> pd.Series:
    min_periods = max(3, window // 4)
    return series.rolling(window, min_periods=min_periods).median().bfill().ffill()


def _rolling_mean(series: pd.Series, window: int) -> pd.Series:
    min_periods = max(3, window // 4)
    return series.rolling(window, min_periods=min_periods).mean()


def add_rule_features(combined: pd.DataFrame) -> pd.DataFrame:
    df = combined.copy()
    for col in ["solexs_signal", "hel1os_signal"]:
        if col not in df:
            df[col] = np.nan
        df[col] = pd.to_numeric(df[col], errors="coerce")

    df["solexs_roll_5m"] = _rolling_mean(df["solexs_signal"], 5)
    df["hel1os_roll_5m"] = _rolling_mean(df["hel1os_signal"], 5)
    df["solexs_roll_15m"] = _rolling_mean(df["solexs_signal"], 15)
    df["hel1os_roll_15m"] = _rolling_mean(df["hel1os_signal"], 15)
    df["solexs_background"] = _rolling_median(df["solexs_signal"], 60)
    df["hel1os_background"] = _rolling_median(df["hel1os_signal"], 60)
    df["solexs_rise_rate"] = df["solexs_signal"].diff(5) / 5.0

    hel_std = df["hel1os_signal"].rolling(60, min_periods=10).std().replace(0, np.nan)
    df["hel1os_spike_score"] = ((df["hel1os_signal"] - df["hel1os_background"]) / hel_std).clip(lower=0)
    df["signal_ratio"] = df["hel1os_signal"] / (df["solexs_signal"].abs() + 1e-9)
    df["spike_count_15m"] = (df["hel1os_spike_score"] >= 3.0).rolling(15, min_periods=1).sum()

    soft_ratio = df["solexs_signal"] / (df["solexs_background"].abs() + 1e-9)
    soft_component = ((soft_ratio - 1.0) / 2.0).clip(0, 1)
    rise_component = (df["solexs_rise_rate"] / (df["solexs_signal"].rolling(60, min_periods=10).std() + 1e-9)).clip(0, 1)
    hard_component = (df["hel1os_spike_score"] / 5.0).clip(0, 1)
    spike_component = (df["spike_count_15m"] / 5.0).clip(0, 1)

    rule_probability = (0.35 * soft_component + 0.2 * rise_component + 0.3 * hard_component + 0.15 * spike_component)
    high_pattern = (soft_ratio >= 1.5) & (df["solexs_rise_rate"] > 0) & (df["hel1os_spike_score"] >= 3.0)
    medium_pattern = ((soft_ratio >= 1.3) & (df["solexs_rise_rate"] > 0)) | (df["hel1os_spike_score"] >= 3.0)
    rule_probability = rule_probability.where(~high_pattern, np.maximum(rule_probability, 0.82))
    rule_probability = rule_probability.where(~medium_pattern, np.maximum(rule_probability, 0.45))
    df["rule_flare_probability"] = rule_probability.fillna(0).clip(0, 0.95)
    df["flare_probability"] = df["rule_flare_probability"]
    df["probability_source"] = "rule_based"

    df["risk_level"] = pd.cut(
        df["flare_probability"],
        bins=[-0.01, 0.2, 0.4, 0.7, 1.0],
        labels=["Low", "Watch", "Medium", "High"],
    ).astype(str)
    df["lead_time_minutes"] = np.select(
        [df["risk_level"].eq("High"), df["risk_level"].eq("Medium"), df["risk_level"].eq("Watch")],
        [15, 30, 30],
        default=np.nan,
    )
    return df


def apply_random_forest_if_available(df: pd.DataFrame) -> pd.DataFrame:
    if not RF_MODEL_PATH.exists() or df.empty:
        return df
    try:
        payload = joblib.load(RF_MODEL_PATH)
        model = payload["model"] if isinstance(payload, dict) else payload
        feature_columns = payload.get("feature_columns", FEATURE_COLUMNS) if isinstance(payload, dict) else FEATURE_COLUMNS
        features = df.reindex(columns=feature_columns).replace([np.inf, -np.inf], np.nan).fillna(0)
        rf_prob = model.predict_proba(features)[:, 1]
    except Exception as exc:
        df["rf_model_error"] = str(exc)
        return df
    df["random_forest_flare_probability"] = rf_prob
    df["flare_probability"] = (0.5 * df["rule_flare_probability"] + 0.5 * df["random_forest_flare_probability"]).clip(0, 0.98)
    df["probability_source"] = "rule_and_random_forest"
    df["risk_level"] = pd.cut(
        df["flare_probability"],
        bins=[-0.01, 0.2, 0.4, 0.7, 1.0],
        labels=["Low", "Watch", "Medium", "High"],
    ).astype(str)
    return df


def build_flare_catalog(df: pd.DataFrame, output_path: Path = FLARE_CATALOG_PATH) -> pd.DataFrame:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if df.empty or "risk_level" not in df:
        catalog = pd.DataFrame(columns=["event_id", "start_time", "end_time", "peak_probability", "max_risk_level"])
        catalog.to_csv(output_path, index=False)
        return catalog

    active = df[df["risk_level"].isin(["Medium", "High"])].copy()
    if active.empty:
        catalog = pd.DataFrame(columns=["event_id", "start_time", "end_time", "peak_probability", "max_risk_level"])
        catalog.to_csv(output_path, index=False)
        return catalog

    gaps = active["timestamp"].diff().gt(pd.Timedelta(minutes=5)).fillna(True)
    active["event_id"] = gaps.cumsum()
    risk_rank = {"Medium": 2, "High": 3}
    rows = []
    for event_id, group in active.groupby("event_id"):
        ranked = group["risk_level"].map(risk_rank)
        rows.append(
            {
                "event_id": int(event_id),
                "start_time": group["timestamp"].min(),
                "end_time": group["timestamp"].max(),
                "peak_probability": group["flare_probability"].max(),
                "max_risk_level": group.loc[ranked.idxmax(), "risk_level"],
            }
        )
    catalog = pd.DataFrame(rows)
    catalog.to_csv(output_path, index=False)
    return catalog


def build_combined_products() -> pd.DataFrame:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    solexs = _resample(_read_timeseries(SOLEXS_TIMESERIES_PATH, "solexs_signal"), "solexs_signal")
    hel1os = _resample(_read_timeseries(HEL1OS_TIMESERIES_PATH, "hel1os_signal"), "hel1os_signal")
    if solexs.empty and hel1os.empty:
        empty = pd.DataFrame(columns=["timestamp", *FEATURE_COLUMNS, "flare_probability", "risk_level", "lead_time_minutes"])
        empty.to_csv(COMBINED_TIMESERIES_PATH, index=False)
        build_flare_catalog(empty)
        return empty

    combined = pd.merge(solexs, hel1os, on="timestamp", how="outer").sort_values("timestamp")
    combined = add_rule_features(combined)
    combined = apply_random_forest_if_available(combined)
    combined.to_csv(COMBINED_TIMESERIES_PATH, index=False)
    build_flare_catalog(combined)
    print(f"Wrote {COMBINED_TIMESERIES_PATH}")
    print(f"Wrote {FLARE_CATALOG_PATH}")
    return combined


def main() -> None:
    build_combined_products()


if __name__ == "__main__":
    main()
