from __future__ import annotations

from suryawatch_ai.config import SOLEXS_EXTRACTED_DIR, SOLEXS_TIMESERIES_PATH, ensure_project_dirs
from suryawatch_ai.readers import build_instrument_timeseries, write_warning_log


def main() -> None:
    ensure_project_dirs()
    warnings = build_instrument_timeseries("solexs", SOLEXS_EXTRACTED_DIR, SOLEXS_TIMESERIES_PATH)
    write_warning_log(warnings)
    print(f"Wrote {SOLEXS_TIMESERIES_PATH}")


if __name__ == "__main__":
    main()
