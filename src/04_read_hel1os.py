from __future__ import annotations

from suryawatch_ai.config import HEL1OS_EXTRACTED_DIR, HEL1OS_TIMESERIES_PATH, ensure_project_dirs
from suryawatch_ai.readers import build_instrument_timeseries, write_warning_log


def main() -> None:
    ensure_project_dirs()
    warnings = build_instrument_timeseries("hel1os", HEL1OS_EXTRACTED_DIR, HEL1OS_TIMESERIES_PATH)
    write_warning_log(warnings)
    print(f"Wrote {HEL1OS_TIMESERIES_PATH}")


if __name__ == "__main__":
    main()
