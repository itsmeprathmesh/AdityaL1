from __future__ import annotations

from suryawatch_ai.config import COMBINED_FEATURES_PATH, ensure_project_dirs
from suryawatch_ai.features import create_features


def main() -> None:
    ensure_project_dirs()
    features = create_features()
    print(f"Wrote {COMBINED_FEATURES_PATH} with {len(features)} rows.")


if __name__ == "__main__":
    main()
