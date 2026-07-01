from __future__ import annotations

from pathlib import Path

import pandas as pd

from suryawatch_ai.config import (
    COMBINED_FEATURES_PATH,
    FLARE_CATALOG_PATH,
    OUTPUT_DIR,
    PUBLIC_DATA_DIR,
    ZIP_INVENTORY_PATH,
    ensure_project_dirs,
)


def _row_count(path: Path) -> str:
    if not path.exists():
        return "missing"
    try:
        return f"{len(pd.read_csv(path))} rows"
    except Exception as exc:
        return f"unreadable: {exc}"


def main() -> None:
    ensure_project_dirs()
    report_path = OUTPUT_DIR / "processing_report.txt"
    lines = [
        "SuryaWatch AI PS15 processing report",
        "",
        f"Inventory: {'available' if ZIP_INVENTORY_PATH.exists() else 'missing'}",
        f"Combined features: {_row_count(COMBINED_FEATURES_PATH)}",
        f"Flare catalog: {_row_count(FLARE_CATALOG_PATH)}",
        f"Public data directory: {PUBLIC_DATA_DIR}",
        "Raw Aditya-L1 Level-1 files are processed locally and excluded from GitHub/Vercel.",
    ]
    report_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {report_path}")


if __name__ == "__main__":
    main()
