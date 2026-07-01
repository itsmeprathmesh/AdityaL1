from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Any

import pandas as pd

from .config import (
    COMBINED_FEATURES_PATH,
    FLARE_CATALOG_PATH,
    FRONTEND_PUBLIC_DATA_DIR,
    HEL1OS_RAW_ZIP_DIR,
    PUBLIC_DATA_DIR,
    SOLEXS_RAW_ZIP_DIR,
)

RAW_DATA_NOTE = (
    "Raw Aditya-L1 Level-1 files are processed locally and excluded from GitHub/Vercel. "
    "The live dashboard uses optimized processed JSON outputs generated from the local pipeline."
)
MAX_PUBLIC_FEATURE_ROWS = 6000
MAX_PUBLIC_CATALOG_ROWS = 3000


def _read_csv(path: Path) -> pd.DataFrame:
    if not path.exists():
        return pd.DataFrame()
    return pd.read_csv(path)


def _row_count(path: Path) -> int:
    try:
        return len(pd.read_csv(path))
    except Exception:
        return 0


def _normalize_records(df: pd.DataFrame) -> list[dict[str, Any]]:
    if df.empty:
        return []
    df = df.copy()
    if "timestamp" in df:
        df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce").dt.strftime("%Y-%m-%dT%H:%M:%S")
    return json.loads(df.where(pd.notna(df), None).to_json(orient="records"))


def _sample_evenly(df: pd.DataFrame, max_rows: int) -> pd.DataFrame:
    if len(df) <= max_rows:
        return df
    last_index = len(df) - 1
    positions = sorted({round(i * last_index / (max_rows - 1)) for i in range(max_rows)})
    return df.iloc[positions].copy()


def _compact_catalog(df: pd.DataFrame, max_rows: int) -> pd.DataFrame:
    if len(df) <= max_rows:
        return df
    working = df.copy()
    probability = pd.to_numeric(working.get("flare_probability", 0), errors="coerce").fillna(0)
    risk = working.get("risk_level", pd.Series("", index=working.index)).astype(str)
    interesting = working[risk.isin(["Medium", "High"])].copy()
    latest = working.tail(min(500, max_rows))
    if len(interesting) > max_rows - len(latest):
        interesting = interesting.assign(_probability=probability.loc[interesting.index])
        interesting = interesting.nlargest(max_rows - len(latest), "_probability").drop(columns=["_probability"])
    compact = pd.concat([interesting, latest]).drop_duplicates()
    if len(compact) > max_rows:
        compact = compact.tail(max_rows)
    if "timestamp" in compact:
        compact["timestamp"] = pd.to_datetime(compact["timestamp"], errors="coerce")
        compact = compact.sort_values("timestamp")
    return compact


def _write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def _date_range(records: list[dict[str, Any]]) -> dict[str, str | None]:
    timestamps = [record.get("timestamp") for record in records if record.get("timestamp")]
    if not timestamps:
        return {"start": None, "end": None}
    return {"start": min(timestamps), "end": max(timestamps)}


def _mirror_public_data(public_data_dir: Path, frontend_public_data_dir: Path | None) -> None:
    if frontend_public_data_dir is None or public_data_dir.resolve() == frontend_public_data_dir.resolve():
        return
    frontend_public_data_dir.mkdir(parents=True, exist_ok=True)
    for source in public_data_dir.glob("*.*"):
        if source.suffix.lower() in {".json", ".csv"}:
            shutil.copy2(source, frontend_public_data_dir / source.name)


def build_metadata(
    feature_records: list[dict[str, Any]],
    full_feature_rows: int = 0,
    full_catalog_rows: int = 0,
    raw_solexs_zip_dir: Path = SOLEXS_RAW_ZIP_DIR,
    raw_hel1os_zip_dir: Path = HEL1OS_RAW_ZIP_DIR,
) -> dict[str, Any]:
    return {
        "project_name": "SuryaWatch AI",
        "problem_statement": "PS15",
        "data_source": "Aditya-L1 Level-1 data from ISRO PRADAN",
        "instruments_used": ["SoLEXS Level-1", "HEL1OS Level-1"],
        "date_range": _date_range(feature_records),
        "number_of_solexs_files": len(list(raw_solexs_zip_dir.glob("*.zip"))) if raw_solexs_zip_dir.exists() else 0,
        "number_of_hel1os_files": len(list(raw_hel1os_zip_dir.glob("*.zip"))) if raw_hel1os_zip_dir.exists() else 0,
        "full_feature_rows_local": full_feature_rows,
        "full_catalog_rows_local": full_catalog_rows,
        "solexs_timeseries_rows": _row_count(raw_solexs_zip_dir.parents[1].parents[0] / "outputs" / "solexs_timeseries.csv"),
        "hel1os_timeseries_rows": _row_count(raw_hel1os_zip_dir.parents[1].parents[0] / "outputs" / "hel1os_timeseries.csv"),
        "public_feature_rows": len(feature_records),
        "processing_status": "processed outputs available" if feature_records else "waiting for local processed outputs",
        "note_about_raw_data": RAW_DATA_NOTE,
    }


def export_public_data(
    outputs_dir: Path | None = None,
    public_data_dir: Path = PUBLIC_DATA_DIR,
    frontend_public_data_dir: Path | None = FRONTEND_PUBLIC_DATA_DIR,
    raw_solexs_zip_dir: Path = SOLEXS_RAW_ZIP_DIR,
    raw_hel1os_zip_dir: Path = HEL1OS_RAW_ZIP_DIR,
) -> dict[str, Any]:
    outputs_dir = outputs_dir or COMBINED_FEATURES_PATH.parent
    features_path = outputs_dir / "combined_xray_features.csv"
    catalog_path = outputs_dir / "flare_catalog.csv"

    full_features = _read_csv(features_path)
    full_catalog = _read_csv(catalog_path)
    public_features = _sample_evenly(full_features, MAX_PUBLIC_FEATURE_ROWS)
    public_catalog = _compact_catalog(full_catalog, MAX_PUBLIC_CATALOG_ROWS)
    feature_records = _normalize_records(public_features)
    catalog_records = _normalize_records(public_catalog)
    metadata = build_metadata(
        feature_records,
        full_feature_rows=len(full_features),
        full_catalog_rows=len(full_catalog),
        raw_solexs_zip_dir=raw_solexs_zip_dir,
        raw_hel1os_zip_dir=raw_hel1os_zip_dir,
    )

    _write_json(public_data_dir / "combined_xray_features.json", feature_records)
    _write_json(public_data_dir / "flare_catalog.json", catalog_records)
    _write_json(public_data_dir / "metadata.json", metadata)
    _mirror_public_data(public_data_dir, frontend_public_data_dir)

    print(f"Wrote {public_data_dir / 'combined_xray_features.json'}")
    print(f"Wrote {public_data_dir / 'flare_catalog.json'}")
    print(f"Wrote {public_data_dir / 'metadata.json'}")
    if frontend_public_data_dir is not None:
        print(f"Mirrored public data to {frontend_public_data_dir}")
    return metadata


def main() -> None:
    export_public_data()


if __name__ == "__main__":
    main()
