from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from .config import (
    COMBINED_FEATURES_PATH,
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
    "hel1os_rise_rate",
    "solexs_rolling_mean",
    "hel1os_rolling_mean",
    "hel1os_spike_score",
    "solexs_signal_ratio",
    "hel1os_signal_ratio",
    "combined_risk_score",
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
    return (
        df.set_index("timestamp")
        .sort_index()[signal_column]
        .resample(freq)
        .mean()
        .interpolate(limit=2, limit_direction="both")
        .reset_index()
    )


def align_signals(
    solexs_path: Path = SOLEXS_TIMESERIES_PATH,
    hel1os_path: Path = HEL1OS_TIMESERIES_PATH,
    output_path: Path = COMBINED_TIMESERIES_PATH,
) -> pd.DataFrame:
    """Align SoLEXS and HEL1OS signals on a one-minute timestamp grid."""
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    solexs = _resample(_read_timeseries(solexs_path, "solexs_signal"), "solexs_signal")
    hel1os = _resample(_read_timeseries(hel1os_path, "hel1os_signal"), "hel1os_signal")

    if solexs.empty and hel1os.empty:
        combined = pd.DataFrame(columns=["timestamp", "solexs_signal", "hel1os_signal"])
    elif solexs.empty:
        combined = hel1os.copy()
        combined["solexs_signal"] = np.nan
        combined = combined[["timestamp", "solexs_signal", "hel1os_signal"]]
    elif hel1os.empty:
        combined = solexs.copy()
        combined["hel1os_signal"] = np.nan
        combined = combined[["timestamp", "solexs_signal", "hel1os_signal"]]
    else:
        combined = pd.merge(solexs, hel1os, on="timestamp", how="outer").sort_values("timestamp")

    output_path.parent.mkdir(parents=True, exist_ok=True)
    combined.to_csv(output_path, index=False)
    return combined


def _rolling_mean(series: pd.Series, window: int) -> pd.Series:
    return series.rolling(window, min_periods=1).mean().bfill().ffill()


def _rolling_median(series: pd.Series, window: int) -> pd.Series:
    return series.rolling(window, min_periods=1).median().bfill().ffill()


def _safe_ratio(numerator: pd.Series, denominator: pd.Series) -> pd.Series:
    ratio = numerator / (denominator.abs() + 1e-9)
    return ratio.replace([np.inf, -np.inf], np.nan).fillna(0)


def add_rule_features(combined: pd.DataFrame) -> pd.DataFrame:
    df = combined.copy()
    if "timestamp" not in df:
        df["timestamp"] = pd.Series(dtype="datetime64[ns]")
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")

    for column in ["solexs_signal", "hel1os_signal"]:
        if column not in df:
            df[column] = np.nan
        df[column] = pd.to_numeric(df[column], errors="coerce")

    df = df.sort_values("timestamp").reset_index(drop=True)
    df["solexs_signal"] = df["solexs_signal"].interpolate(limit=2, limit_direction="both").fillna(0)
    df["hel1os_signal"] = df["hel1os_signal"].interpolate(limit=2, limit_direction="both").fillna(0)

    df["solexs_rise_rate"] = df["solexs_signal"].diff().fillna(0).clip(lower=0)
    df["hel1os_rise_rate"] = df["hel1os_signal"].diff().fillna(0).clip(lower=0)
    df["solexs_rolling_mean"] = _rolling_mean(df["solexs_signal"], 15)
    df["hel1os_rolling_mean"] = _rolling_mean(df["hel1os_signal"], 15)
    df["solexs_background"] = _rolling_median(df["solexs_signal"], 60)
    df["hel1os_background"] = _rolling_median(df["hel1os_signal"], 60)

    hel_std = df["hel1os_signal"].rolling(60, min_periods=2).std().replace(0, np.nan).bfill().ffill()
    df["hel1os_spike_score"] = ((df["hel1os_signal"] - df["hel1os_background"]) / (hel_std + 1e-9)).clip(lower=0)
    df["hel1os_spike_score"] = df["hel1os_spike_score"].replace([np.inf, -np.inf], np.nan).fillna(0)
    df["solexs_signal_ratio"] = _safe_ratio(df["solexs_signal"], df["solexs_background"])
    df["hel1os_signal_ratio"] = _safe_ratio(df["hel1os_signal"], df["hel1os_background"])

    soft_rise = (df["solexs_rise_rate"] / (df["solexs_rolling_mean"].abs() + 1e-9)).clip(0, 1)
    soft_above_background = ((df["solexs_signal_ratio"] - 1.0) / 2.0).clip(0, 1)
    hard_spike = (df["hel1os_spike_score"] / 5.0).clip(0, 1)
    hard_rise = (df["hel1os_rise_rate"] / (df["hel1os_rolling_mean"].abs() + 1e-9)).clip(0, 1)

    df["combined_risk_score"] = (
        0.30 * soft_rise + 0.25 * soft_above_background + 0.30 * hard_spike + 0.15 * hard_rise
    ).fillna(0)

    both_high = (df["solexs_signal_ratio"] >= 1.5) & (df["hel1os_spike_score"] >= 3.0)
    medium_pattern = (df["solexs_signal_ratio"] >= 1.3) | (df["hel1os_spike_score"] >= 2.5)
    df["combined_risk_score"] = df["combined_risk_score"].where(~medium_pattern, np.maximum(df["combined_risk_score"], 0.45))
    df["combined_risk_score"] = df["combined_risk_score"].where(~both_high, np.maximum(df["combined_risk_score"], 0.75))
    df["combined_risk_score"] = df["combined_risk_score"].clip(0, 1)

    # Backward-compatible aliases for the existing dashboard code.
    df["solexs_roll_5m"] = _rolling_mean(df["solexs_signal"], 5)
    df["hel1os_roll_5m"] = _rolling_mean(df["hel1os_signal"], 5)
    df["solexs_roll_15m"] = df["solexs_rolling_mean"]
    df["hel1os_roll_15m"] = df["hel1os_rolling_mean"]
    df["signal_ratio"] = _safe_ratio(df["hel1os_signal"], df["solexs_signal"])
    df["spike_count_15m"] = (df["hel1os_spike_score"] >= 3.0).rolling(15, min_periods=1).sum()
    df["flare_probability"] = df["combined_risk_score"]
    return df


def create_features(
    combined_path: Path = COMBINED_TIMESERIES_PATH,
    output_path: Path = COMBINED_FEATURES_PATH,
) -> pd.DataFrame:
    if combined_path.exists():
        combined = pd.read_csv(combined_path)
    else:
        combined = pd.DataFrame(columns=["timestamp", "solexs_signal", "hel1os_signal"])
    features = add_rule_features(combined)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    features.to_csv(output_path, index=False)
    return features


def classify_risk_level(probability: float) -> tuple[str, str]:
    if probability <= 0.40:
        return "Low", "No immediate flare risk"
    if probability <= 0.70:
        return "Medium", "30-60 minutes"
    return "High", "15-30 minutes"


def _predicted_class(probability: float) -> str:
    if probability >= 0.85:
        return "X-Class Watch"
    if probability >= 0.71:
        return "M-Class Watch"
    if probability >= 0.41:
        return "C-Class Watch"
    return "Quiet Sun"


def _reason(row: pd.Series) -> str:
    reasons: list[str] = []
    if row.get("solexs_rise_rate", 0) > 0 and row.get("solexs_signal_ratio", 0) > 1.2:
        reasons.append("SoLEXS soft X-ray signal is rising above background trend")
    if row.get("hel1os_spike_score", 0) >= 2.5:
        reasons.append("HEL1OS hard X-ray spike detected")
    if not reasons:
        reasons.append("No strong combined soft/hard X-ray flare signature")
    return "; ".join(reasons)


def detect_flare_rows(features: pd.DataFrame) -> pd.DataFrame:
    df = features.copy()
    if df.empty:
        return pd.DataFrame(
            columns=[
                "timestamp",
                "flare_probability",
                "risk_level",
                "predicted_class",
                "lead_time",
                "reason",
                "lead_time_minutes",
            ]
        )

    if "combined_risk_score" not in df:
        df["combined_risk_score"] = pd.to_numeric(df.get("flare_probability", 0), errors="coerce").fillna(0)

    rows: list[dict[str, object]] = []
    for _, row in df.iterrows():
        probability = float(np.clip(row.get("combined_risk_score", 0), 0, 1))
        risk_level, lead_time = classify_risk_level(probability)
        lead_time_minutes = {"High": 15, "Medium": 30}.get(risk_level)
        rows.append(
            {
                "timestamp": row.get("timestamp"),
                "flare_probability": probability,
                "risk_level": risk_level,
                "predicted_class": _predicted_class(probability),
                "lead_time": lead_time,
                "reason": _reason(row),
                "lead_time_minutes": lead_time_minutes,
            }
        )
    return pd.DataFrame(rows)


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
    df["combined_risk_score"] = (0.5 * df["combined_risk_score"] + 0.5 * df["random_forest_flare_probability"]).clip(0, 0.98)
    df["flare_probability"] = df["combined_risk_score"]
    df["probability_source"] = "rule_and_random_forest"
    return df


def build_flare_catalog(
    features: pd.DataFrame | None = None,
    output_path: Path = FLARE_CATALOG_PATH,
    features_path: Path = COMBINED_FEATURES_PATH,
) -> pd.DataFrame:
    if features is None:
        if features_path.exists():
            features = pd.read_csv(features_path)
        else:
            features = pd.DataFrame()
    features = apply_random_forest_if_available(features)
    catalog = detect_flare_rows(features)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    catalog.to_csv(output_path, index=False)
    return catalog


def build_combined_products() -> pd.DataFrame:
    aligned = align_signals()
    features = add_rule_features(aligned)
    features = apply_random_forest_if_available(features)
    COMBINED_FEATURES_PATH.parent.mkdir(parents=True, exist_ok=True)
    features.to_csv(COMBINED_FEATURES_PATH, index=False)
    # Keep the historical combined file rich enough for older local dashboards.
    features.to_csv(COMBINED_TIMESERIES_PATH, index=False)
    build_flare_catalog(features)
    print(f"Wrote {COMBINED_TIMESERIES_PATH}")
    print(f"Wrote {COMBINED_FEATURES_PATH}")
    print(f"Wrote {FLARE_CATALOG_PATH}")
    return features


def main() -> None:
    build_combined_products()


if __name__ == "__main__":
    main()
