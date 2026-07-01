from __future__ import annotations

from suryawatch_ai.config import FILE_INVENTORY_PATH, ZIP_INVENTORY_PATH, ensure_project_dirs
from suryawatch_ai.inventory import build_inventory, write_inventory


def main() -> None:
    ensure_project_dirs()
    rows = build_inventory()
    write_inventory(rows, FILE_INVENTORY_PATH)
    write_inventory(rows, ZIP_INVENTORY_PATH)
    print(f"Wrote {FILE_INVENTORY_PATH} with {len(rows)} ZIP members.")


if __name__ == "__main__":
    main()
