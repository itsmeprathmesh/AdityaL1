from __future__ import annotations

from suryawatch_ai.config import COMBINED_TIMESERIES_PATH, ensure_project_dirs
from suryawatch_ai.features import align_signals


def main() -> None:
    ensure_project_dirs()
    aligned = align_signals()
    print(f"Wrote {COMBINED_TIMESERIES_PATH} with {len(aligned)} rows.")


if __name__ == "__main__":
    main()
