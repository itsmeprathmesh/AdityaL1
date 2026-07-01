from __future__ import annotations

import inspect
import json
import sys
from pathlib import Path

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
if str(SRC) not in sys.path:
    sys.path.insert(0, str(SRC))

from suryawatch_ai.config import (  # noqa: E402
    COMBINED_FEATURES_PATH,
    COMBINED_TIMESERIES_PATH,
    FLARE_CATALOG_PATH,
    HEL1OS_TIMESERIES_PATH,
    PARSER_WARNINGS_PATH,
    PUBLIC_DATA_DIR,
    SOLEXS_TIMESERIES_PATH,
    ZIP_INVENTORY_PATH,
)


st.set_page_config(page_title="SuryaWatch AI", layout="wide")


def load_csv(path: Path) -> pd.DataFrame:
    if not path.exists():
        return pd.DataFrame()
    df = pd.read_csv(path)
    if "timestamp" in df:
        df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    return df


def load_public_json(name: str) -> pd.DataFrame:
    path = PUBLIC_DATA_DIR / name
    if not path.exists():
        return pd.DataFrame()
    payload = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(payload, list):
        df = pd.DataFrame(payload)
        if "timestamp" in df:
            df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
        return df
    return pd.DataFrame()


def load_metadata() -> dict[str, object]:
    path = PUBLIC_DATA_DIR / "metadata.json"
    if not path.exists():
        return {}
    payload = json.loads(path.read_text(encoding="utf-8"))
    return payload if isinstance(payload, dict) else {}


def line_chart(df: pd.DataFrame, x: str, y: str, title: str, color: str) -> go.Figure:
    fig = go.Figure()
    if not df.empty and x in df and y in df:
        fig.add_trace(go.Scatter(x=df[x], y=df[y], mode="lines", line=dict(color=color, width=1.5), name=y))
    fig.update_layout(
        title=title,
        height=300,
        margin=dict(l=20, r=20, t=45, b=20),
        xaxis_title=None,
        yaxis_title=y,
        template="plotly_white",
    )
    return fig


def status_label(path: Path) -> str:
    return "Available" if path.exists() and path.stat().st_size > 0 else "Missing"


def stretch_width_kwargs(func) -> dict[str, object]:
    if "width" in inspect.signature(func).parameters:
        return {"width": "stretch"}
    return {"use_container_width": True}


solexs = load_csv(SOLEXS_TIMESERIES_PATH)
hel1os = load_csv(HEL1OS_TIMESERIES_PATH)
combined = load_public_json("combined_xray_features.json")
if combined.empty:
    combined = load_csv(COMBINED_FEATURES_PATH if COMBINED_FEATURES_PATH.exists() else COMBINED_TIMESERIES_PATH)
catalog = load_public_json("flare_catalog.json")
if catalog.empty:
    catalog = load_csv(FLARE_CATALOG_PATH)
metadata = load_metadata()

st.title(str(metadata.get("project_name", "SuryaWatch AI")))
st.caption(
    f"{metadata.get('problem_statement', 'PS15')} | "
    f"{metadata.get('data_source', 'Aditya-L1 SoLEXS L1 + HEL1OS L1')}"
)

status_cols = st.columns(5)
status_cols[0].metric("ZIP inventory", status_label(ZIP_INVENTORY_PATH))
status_cols[1].metric("SoLEXS CSV", f"{len(solexs):,} rows" if not solexs.empty else "Missing")
status_cols[2].metric("HEL1OS CSV", f"{len(hel1os):,} rows" if not hel1os.empty else "Missing")
status_cols[3].metric("Combined CSV", f"{len(combined):,} rows" if not combined.empty else "Missing")
status_cols[4].metric("Parser warnings", status_label(PARSER_WARNINGS_PATH))
st.info(
    str(
        metadata.get(
            "note_about_raw_data",
            "Raw data processed locally; live dashboard uses optimized processed outputs.",
        )
    )
)

if combined.empty:
    st.warning("No combined time-series found. Run the SuryaWatch AI pipeline first.")
else:
    latest = combined.dropna(subset=["timestamp"]).sort_values("timestamp").tail(1)
    latest_row = latest.iloc[0] if not latest.empty else None
    latest_catalog = catalog.tail(1).iloc[0] if not catalog.empty else None
    risk = (
        latest_catalog.get("risk_level", latest_row.get("risk_level", "Unknown"))
        if latest_catalog is not None and latest_row is not None
        else latest_row.get("risk_level", "Unknown")
        if latest_row is not None
        else "Unknown"
    )
    probability = latest_row.get("flare_probability", 0.0) if latest_row is not None else 0.0
    lead_time = (
        latest_catalog.get("lead_time", latest_row.get("lead_time_minutes", None))
        if latest_catalog is not None and latest_row is not None
        else latest_row.get("lead_time_minutes", None)
        if latest_row is not None
        else None
    )

    top = st.columns([1, 1, 1, 2])
    top[0].metric("Risk level", str(risk))
    top[1].metric("Flare probability", f"{float(probability) * 100:.1f}%")
    top[2].metric("Lead time", "N/A" if pd.isna(lead_time) else str(lead_time))
    top[3].metric("Latest timestamp", str(latest_row["timestamp"]) if latest_row is not None else "N/A")

left, right = st.columns(2)
with left:
    st.plotly_chart(
        line_chart(solexs, "timestamp", "solexs_signal", "SoLEXS soft X-ray signal", "#1f77b4"),
        **stretch_width_kwargs(st.plotly_chart),
    )
with right:
    st.plotly_chart(
        line_chart(hel1os, "timestamp", "hel1os_signal", "HEL1OS hard X-ray signal", "#d62728"),
        **stretch_width_kwargs(st.plotly_chart),
    )

if not combined.empty:
    fig = go.Figure()
    fig.add_trace(
        go.Scatter(
            x=combined["timestamp"],
            y=combined["flare_probability"],
            mode="lines",
            line=dict(color="#2ca02c", width=2),
            name="flare_probability",
        )
    )
    fig.add_hrect(y0=0.7, y1=1.0, fillcolor="#ffdddd", line_width=0)
    fig.add_hrect(y0=0.4, y1=0.7, fillcolor="#fff0cc", line_width=0)
    fig.update_layout(
        title="Combined flare probability",
        height=320,
        margin=dict(l=20, r=20, t=45, b=20),
        yaxis=dict(range=[0, 1]),
        template="plotly_white",
    )
    st.plotly_chart(fig, **stretch_width_kwargs(st.plotly_chart))

    table_cols = [
        "timestamp",
        "solexs_signal",
        "hel1os_signal",
        "solexs_rise_rate",
        "hel1os_spike_score",
        "spike_count_15m",
        "flare_probability",
        "risk_level",
    ]
    st.dataframe(
        combined[[c for c in table_cols if c in combined]].tail(200),
        height=280,
        **stretch_width_kwargs(st.dataframe),
    )

st.subheader("Flare catalog")
if catalog.empty:
    st.info("No medium or high risk intervals were detected in the current outputs.")
else:
    st.dataframe(catalog, height=220, **stretch_width_kwargs(st.dataframe))

st.subheader("Explanation")
if combined.empty:
    st.write("The dashboard is waiting for generated CSV outputs.")
else:
    latest_row = combined.dropna(subset=["timestamp"]).sort_values("timestamp").tail(1).iloc[0]
    st.write(
        {
            "risk_level": latest_row.get("risk_level"),
            "probability_source": latest_row.get("probability_source"),
            "solexs_rise_rate": latest_row.get("solexs_rise_rate"),
            "hel1os_spike_score": latest_row.get("hel1os_spike_score"),
            "signal_ratio": latest_row.get("signal_ratio"),
            "spike_count_15m": latest_row.get("spike_count_15m"),
        }
    )

with st.expander("Detected file inventory"):
    if ZIP_INVENTORY_PATH.exists():
        st.text(ZIP_INVENTORY_PATH.read_text(encoding="utf-8")[:20000])
    else:
        st.write("Inventory output is missing.")

with st.expander("Parser warnings"):
    if PARSER_WARNINGS_PATH.exists():
        st.text(PARSER_WARNINGS_PATH.read_text(encoding="utf-8")[:20000])
    else:
        st.write("Parser warning output is missing.")
