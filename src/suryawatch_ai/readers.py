from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

import numpy as np
import pandas as pd

from .config import (
    HEL1OS_EXTRACTED_DIR,
    HEL1OS_TIMESERIES_PATH,
    OUTPUT_DIR,
    PARSER_WARNINGS_PATH,
    SOLEXS_EXTRACTED_DIR,
    SOLEXS_TIMESERIES_PATH,
)

TIME_NAMES = {"TIME", "TIMESTAMP", "DATE", "DATE_TIME", "DATETIME", "UTC", "UT", "ISO_TIME", "ISOT", "MJD"}
SIGNAL_HINTS = ("RATE", "COUNT_RATE", "COUNTRATE", "COUNTS", "COUNT", "CTR", "FLUX", "SIGNAL", "INTENSITY")
EXCLUDED_SIGNAL_HINTS = (
    "TIME",
    "DATE",
    "ERROR",
    "ERR",
    "QUALITY",
    "FLAG",
    "CHANNEL",
    "ENERGY",
    "EXPOSURE",
    "FRAC",
    "START",
    "STOP",
    "TEMP",
    "VOLT",
)


@dataclass
class ParserWarning:
    path: Path
    reason: str
    columns: list[str]

    def format(self) -> str:
        cols = ", ".join(self.columns) if self.columns else "<none detected>"
        return f"{self.path}\n  reason: {self.reason}\n  detected columns: {cols}\n"


def placeholder_parser_for_unmapped_file(path: Path, columns: Iterable[str]) -> None:
    """Document an unmapped real file without fabricating a signal.

    TODO: After reviewing the mission data dictionary for this product,
    map the correct science variable and time basis here. This function is
    intentionally a no-op so SuryaWatch AI does not pretend an unmapped file
    was parsed successfully.
    """
    _ = (path, columns)


def _supported_kind(path: Path) -> str | None:
    suffixes = [s.lower() for s in path.suffixes]
    joined = "".join(suffixes[-2:]) if len(suffixes) >= 2 else (suffixes[-1] if suffixes else "")
    if joined in {".fits.gz", ".fit.gz", ".fts.gz", ".lc.gz", ".pi.gz", ".gti.gz"}:
        return "fits"
    if suffixes[-1:] and suffixes[-1] in {".fits", ".fit", ".fts", ".lc", ".pi", ".gti"}:
        return "fits"
    if suffixes[-1:] and suffixes[-1] == ".cdf":
        return "cdf"
    if suffixes[-1:] and suffixes[-1] == ".csv":
        return "csv"
    if suffixes[-1:] and suffixes[-1] in {".txt", ".dat", ".tsv"}:
        return "text"
    return None


def _header_value(headers: Iterable[object], key: str):
    for header in headers:
        if header is not None and key in header:
            return header[key]
    return None


def _time_unit_to_seconds(unit: str | None) -> float:
    if not unit:
        return 1.0
    normalized = str(unit).strip().lower()
    if normalized in {"s", "sec", "second", "seconds"}:
        return 1.0
    if normalized in {"ms", "millisecond", "milliseconds"}:
        return 1e-3
    if normalized in {"us", "microsecond", "microseconds"}:
        return 1e-6
    if normalized in {"d", "day", "days"}:
        return 86400.0
    return 1.0


def _convert_time(values, headers: Iterable[object]) -> pd.Series:
    series = pd.Series(values)
    if series.empty:
        return pd.Series(dtype="datetime64[ns]")

    parsed_strings = pd.to_datetime(series, errors="coerce", utc=True)
    if parsed_strings.notna().mean() > 0.8 and not pd.api.types.is_numeric_dtype(series):
        return parsed_strings.dt.tz_convert(None)

    numeric = pd.to_numeric(series, errors="coerce")
    median = numeric.dropna().median() if numeric.notna().any() else np.nan
    if np.isfinite(median) and median > 1_000_000_000:
        return pd.to_datetime(numeric, unit="s", errors="coerce", utc=True).dt.tz_convert(None)
    if np.isfinite(median) and 40_000 <= median <= 100_000:
        from astropy.time import Time

        return pd.Series(Time(numeric.to_numpy(dtype=float), format="mjd").to_datetime())

    mjdref = _header_value(headers, "MJDREF")
    if mjdref is None:
        mjdref_i = _header_value(headers, "MJDREFI") or 0
        mjdref_f = _header_value(headers, "MJDREFF") or 0
        mjdref = float(mjdref_i) + float(mjdref_f) if mjdref_i or mjdref_f else None
    if mjdref is not None and numeric.notna().any():
        from astropy.time import Time

        unit_seconds = _time_unit_to_seconds(_header_value(headers, "TIMEUNIT"))
        mjd = float(mjdref) + (numeric.to_numpy(dtype=float) * unit_seconds / 86400.0)
        return pd.Series(Time(mjd, format="mjd").to_datetime())

    date_obs = _header_value(headers, "DATE-OBS") or _header_value(headers, "DATEOBS")
    if date_obs and numeric.notna().any():
        unit_seconds = _time_unit_to_seconds(_header_value(headers, "TIMEUNIT"))
        base = pd.to_datetime(date_obs, errors="coerce", utc=True)
        if pd.notna(base):
            return (base + pd.to_timedelta(numeric * unit_seconds, unit="s")).dt.tz_convert(None)

    return parsed_strings.dt.tz_convert(None)


def _as_1d_numeric(values) -> pd.Series | None:
    arr = np.asarray(values)
    if arr.ndim == 0:
        arr = arr.reshape(1)
    if arr.ndim > 1:
        arr = np.nansum(arr.astype(float), axis=tuple(range(1, arr.ndim)))
    # FITS tables commonly expose big-endian numeric arrays. Convert to a
    # native float array before handing the data to pandas on Windows.
    try:
        arr = arr.astype(float, copy=False)
    except (TypeError, ValueError):
        pass
    out = pd.to_numeric(pd.Series(arr), errors="coerce")
    if out.notna().sum() == 0:
        return None
    return out


def _choose_time_column(columns: Iterable[str]) -> str | None:
    names = list(columns)
    upper_map = {name.upper(): name for name in names}
    for preferred in TIME_NAMES:
        if preferred in upper_map:
            return upper_map[preferred]
    for name in names:
        if "TIME" in name.upper() or "DATE" in name.upper():
            return name
    return None


def _choose_signal_column(columns: Iterable[str], data_getter) -> str | None:
    scored: list[tuple[int, str]] = []
    for name in columns:
        upper = name.upper()
        if any(token in upper for token in EXCLUDED_SIGNAL_HINTS):
            continue
        score = 0
        if upper in {"RATE", "COUNTS", "COUNT_RATE", "FLUX"}:
            score += 100
        if any(token in upper for token in SIGNAL_HINTS):
            score += 50
        values = _as_1d_numeric(data_getter(name))
        if values is None:
            continue
        if values.notna().nunique() <= 1:
            score -= 10
        if score > 0:
            scored.append((score, name))
    if not scored:
        return None
    return sorted(scored, reverse=True)[0][1]


def _read_fits_timeseries(path: Path, instrument: str, warnings: list[ParserWarning]) -> pd.DataFrame:
    from astropy.io import fits

    frames: list[pd.DataFrame] = []
    with fits.open(path, memmap=False) as hdul:
        primary_header = hdul[0].header if hdul else None
        for hdu_index, hdu in enumerate(hdul):
            data = getattr(hdu, "data", None)
            columns = list(getattr(data, "names", []) or [])
            if data is None or not columns:
                continue

            time_col = _choose_time_column(columns)
            signal_col = _choose_signal_column(columns, lambda col: data[col])
            if not time_col or not signal_col:
                warnings.append(
                    ParserWarning(
                        path,
                        f"FITS HDU {hdu_index} could not map time/signal columns automatically",
                        columns,
                    )
                )
                placeholder_parser_for_unmapped_file(path, columns)
                continue

            timestamps = _convert_time(data[time_col], [hdu.header, primary_header])
            signal = _as_1d_numeric(data[signal_col])
            if signal is None:
                warnings.append(ParserWarning(path, f"Signal column {signal_col} is not numeric", columns))
                continue
            frame = pd.DataFrame(
                {
                    "timestamp": timestamps,
                    "signal": signal,
                    "source_file": str(path),
                    "source_hdu": hdu_index,
                    "source_column": signal_col,
                    "instrument": instrument,
                }
            )
            frames.append(frame)
    return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()


def _read_cdf_timeseries(path: Path, instrument: str, warnings: list[ParserWarning]) -> pd.DataFrame:
    import cdflib

    cdf = cdflib.CDF(str(path))
    info = cdf.cdf_info()
    variables = list(info.zVariables or []) + list(info.rVariables or [])
    time_var = _choose_time_column(variables)
    signal_var = _choose_signal_column(variables, lambda var: cdf.varget(var))
    if not time_var or not signal_var:
        warnings.append(ParserWarning(path, "CDF variables could not be mapped automatically", variables))
        placeholder_parser_for_unmapped_file(path, variables)
        return pd.DataFrame()
    raw_time = cdf.varget(time_var)
    try:
        timestamps = pd.Series(cdflib.cdfepoch.to_datetime(raw_time))
    except Exception:
        timestamps = _convert_time(raw_time, [])
    signal = _as_1d_numeric(cdf.varget(signal_var))
    if signal is None:
        warnings.append(ParserWarning(path, f"CDF signal variable {signal_var} is not numeric", variables))
        return pd.DataFrame()
    return pd.DataFrame(
        {
            "timestamp": timestamps,
            "signal": signal,
            "source_file": str(path),
            "source_hdu": "cdf",
            "source_column": signal_var,
            "instrument": instrument,
        }
    )


def _read_delimited_timeseries(path: Path, instrument: str, warnings: list[ParserWarning]) -> pd.DataFrame:
    try:
        df = pd.read_csv(path, sep=None, engine="python")
    except Exception:
        df = pd.read_csv(path, sep=r"\s+", engine="python")
    columns = list(df.columns)
    time_col = _choose_time_column(columns)
    signal_col = _choose_signal_column(columns, lambda col: df[col])
    if not time_col or not signal_col:
        warnings.append(ParserWarning(path, "Delimited text columns could not be mapped automatically", columns))
        placeholder_parser_for_unmapped_file(path, columns)
        return pd.DataFrame()
    return pd.DataFrame(
        {
            "timestamp": _convert_time(df[time_col], []),
            "signal": _as_1d_numeric(df[signal_col]),
            "source_file": str(path),
            "source_hdu": "text",
            "source_column": signal_col,
            "instrument": instrument,
        }
    )


def read_supported_file(path: Path, instrument: str, warnings: list[ParserWarning]) -> pd.DataFrame:
    kind = _supported_kind(path)
    if kind == "fits":
        return _read_fits_timeseries(path, instrument, warnings)
    if kind == "cdf":
        return _read_cdf_timeseries(path, instrument, warnings)
    if kind in {"csv", "text"}:
        return _read_delimited_timeseries(path, instrument, warnings)
    return pd.DataFrame()


def _candidate_files(root: Path, instrument: str) -> list[Path]:
    files = [p for p in root.rglob("*") if p.is_file() and _supported_kind(p)]
    if instrument.lower() == "solexs":
        preferred = [p for p in files if ".lc" in "".join(p.suffixes).lower() or "_lc" in p.name.lower()]
    else:
        preferred = [p for p in files if "lightcurve" in p.name.lower()]
    return preferred or files


def build_instrument_timeseries(instrument: str, root: Path, output_path: Path) -> list[ParserWarning]:
    warnings: list[ParserWarning] = []
    frames: list[pd.DataFrame] = []
    for path in _candidate_files(root, instrument):
        try:
            frame = read_supported_file(path, instrument, warnings)
        except Exception as exc:
            warnings.append(ParserWarning(path, f"Parser error: {exc}", []))
            continue
        if not frame.empty:
            frames.append(frame)

    signal_name = f"{instrument.lower()}_signal"
    if not frames:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        pd.DataFrame(columns=["timestamp", signal_name, "samples", "source_files"]).to_csv(output_path, index=False)
        return warnings

    combined = pd.concat(frames, ignore_index=True)
    combined["timestamp"] = pd.to_datetime(combined["timestamp"], errors="coerce")
    combined["signal"] = pd.to_numeric(combined["signal"], errors="coerce")
    combined = combined.dropna(subset=["timestamp", "signal"]).sort_values("timestamp")
    grouped = (
        combined.groupby("timestamp")
        .agg(
            **{
                signal_name: ("signal", "mean"),
                "samples": ("signal", "size"),
                "source_files": ("source_file", lambda s: "; ".join(sorted(set(s))[:6])),
            }
        )
        .reset_index()
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)
    grouped.to_csv(output_path, index=False)
    return warnings


def write_warning_log(warnings: list[ParserWarning], output_path: Path = PARSER_WARNINGS_PATH) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    if not warnings:
        output_path.write_text("No parser warnings.\n", encoding="utf-8")
        return
    body = ["SuryaWatch AI parser warnings", "No fake data was created for these files.", ""]
    body.extend(w.format() for w in warnings)
    output_path.write_text("\n".join(body), encoding="utf-8")


def build_all_timeseries() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    warnings = []
    warnings.extend(build_instrument_timeseries("solexs", SOLEXS_EXTRACTED_DIR, SOLEXS_TIMESERIES_PATH))
    warnings.extend(build_instrument_timeseries("hel1os", HEL1OS_EXTRACTED_DIR, HEL1OS_TIMESERIES_PATH))
    write_warning_log(warnings)
    print(f"Wrote {SOLEXS_TIMESERIES_PATH}")
    print(f"Wrote {HEL1OS_TIMESERIES_PATH}")
    print(f"Wrote {PARSER_WARNINGS_PATH}")


def main() -> None:
    build_all_timeseries()


if __name__ == "__main__":
    main()


