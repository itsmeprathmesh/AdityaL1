from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report

from .config import COMBINED_TIMESERIES_PATH, MODEL_DIR, RF_MODEL_PATH
from .features import FEATURE_COLUMNS

LABELS_PATH = Path("outputs") / "flare_labels.csv"


def _load_labels(features: pd.DataFrame) -> tuple[pd.Series, str]:
    if LABELS_PATH.exists():
        labels = pd.read_csv(LABELS_PATH)
        labels["timestamp"] = pd.to_datetime(labels["timestamp"], errors="coerce")
        labels = labels.dropna(subset=["timestamp", "label"]).sort_values("timestamp")
        merged = pd.merge_asof(
            features[["timestamp"]].sort_values("timestamp"),
            labels[["timestamp", "label"]].sort_values("timestamp"),
            on="timestamp",
            tolerance=pd.Timedelta(minutes=2),
            direction="nearest",
        )
        y = pd.to_numeric(merged["label"], errors="coerce").fillna(0).astype(int)
        return y, "outputs/flare_labels.csv"

    y = features["risk_level"].isin(["Medium", "High"]).astype(int)
    return y, "weak labels from rule-based detector"


def train_random_forest() -> None:
    if not COMBINED_TIMESERIES_PATH.exists():
        raise FileNotFoundError(f"Run the pipeline first: {COMBINED_TIMESERIES_PATH}")
    df = pd.read_csv(COMBINED_TIMESERIES_PATH)
    if df.empty:
        raise ValueError("Combined time-series is empty; cannot train RandomForestClassifier.")
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    x = df.reindex(columns=FEATURE_COLUMNS).replace([np.inf, -np.inf], np.nan).fillna(0)
    y, label_source = _load_labels(df)
    if y.nunique() < 2:
        raise ValueError(f"Need both flare and non-flare labels. Current label source: {label_source}")

    stratify = y if y.value_counts().min() >= 2 else None
    x_train, x_test, y_train, y_test = train_test_split(x, y, test_size=0.25, random_state=42, stratify=stratify)
    model = RandomForestClassifier(n_estimators=200, max_depth=8, min_samples_leaf=5, random_state=42, n_jobs=-1)
    model.fit(x_train, y_train)
    report = classification_report(y_test, model.predict(x_test), zero_division=0)

    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "model": model,
            "feature_columns": FEATURE_COLUMNS,
            "label_source": label_source,
            "note": "Prototype model. Use expert flare labels for scientific validation.",
        },
        RF_MODEL_PATH,
    )
    print(report)
    print(f"Saved {RF_MODEL_PATH}")
    print(f"Label source: {label_source}")


def main() -> None:
    train_random_forest()


if __name__ == "__main__":
    main()
