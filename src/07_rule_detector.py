from __future__ import annotations

from suryawatch_ai.config import FLARE_CATALOG_PATH, ensure_project_dirs
from suryawatch_ai.features import build_flare_catalog


def main() -> None:
    ensure_project_dirs()
    catalog = build_flare_catalog()
    print(f"Wrote {FLARE_CATALOG_PATH} with {len(catalog)} rows.")


if __name__ == "__main__":
    main()
