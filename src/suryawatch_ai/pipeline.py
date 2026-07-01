from __future__ import annotations

import argparse

from .config import FILE_INVENTORY_PATH, ensure_project_dirs
from .extract import extract_all
from .export_public import export_public_data
from .features import build_combined_products
from .inventory import build_inventory, write_inventory
from .readers import build_all_timeseries


def run_pipeline(skip_extract: bool = False) -> None:
    ensure_project_dirs()
    rows = build_inventory()
    write_inventory(rows)
    write_inventory(rows, FILE_INVENTORY_PATH)
    print(f"Inventory rows: {len(rows)}")
    if not skip_extract:
        extract_all()
    build_all_timeseries()
    build_combined_products()
    export_public_data()


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the SuryaWatch AI data pipeline.")
    parser.add_argument("--skip-extract", action="store_true", help="Use already extracted files under data/extracted.")
    args = parser.parse_args()
    run_pipeline(skip_extract=args.skip_extract)


if __name__ == "__main__":
    main()
