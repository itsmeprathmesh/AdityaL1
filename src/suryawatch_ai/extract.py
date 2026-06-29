from __future__ import annotations

import zipfile
from pathlib import Path

from .config import HEL1OS_EXTRACTED_DIR, HEL1OS_RAW_ZIP_DIR, SOLEXS_EXTRACTED_DIR, SOLEXS_RAW_ZIP_DIR


def safe_extract_zip(zip_path: Path, destination: Path) -> None:
    destination.mkdir(parents=True, exist_ok=True)
    destination_resolved = destination.resolve()
    with zipfile.ZipFile(zip_path) as zf:
        for member in zf.infolist():
            target = (destination / member.filename).resolve()
            if destination_resolved not in [target, *target.parents]:
                raise ValueError(f"Unsafe ZIP path blocked: {member.filename}")
        zf.extractall(destination)


def extract_all() -> None:
    for zip_path in sorted(SOLEXS_RAW_ZIP_DIR.glob("*.zip")):
        print(f"Extracting SoLEXS: {zip_path.name}")
        safe_extract_zip(zip_path, SOLEXS_EXTRACTED_DIR)
    for zip_path in sorted(HEL1OS_RAW_ZIP_DIR.glob("*.zip")):
        print(f"Extracting HEL1OS: {zip_path.name}")
        safe_extract_zip(zip_path, HEL1OS_EXTRACTED_DIR)


def main() -> None:
    extract_all()


if __name__ == "__main__":
    main()
