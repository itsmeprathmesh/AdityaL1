from __future__ import annotations

import gzip
import io
import zipfile
from dataclasses import dataclass
from pathlib import Path

from .config import HEL1OS_RAW_ZIP_DIR, OUTPUT_DIR, SOLEXS_RAW_ZIP_DIR, ZIP_INVENTORY_PATH


@dataclass(frozen=True)
class ZipMemberInventory:
    instrument: str
    zip_file: str
    member: str
    size_bytes: int
    extension: str
    detected_format: str
    magic_hex: str
    magic_ascii: str


def _compound_suffix(path: str) -> str:
    suffixes = Path(path).suffixes
    if len(suffixes) >= 2 and suffixes[-1].lower() == ".gz":
        return "".join(suffixes[-2:]).lower()
    return suffixes[-1].lower() if suffixes else "<none>"


def _printable_ascii(raw: bytes) -> str:
    return "".join(chr(b) if 32 <= b <= 126 else "." for b in raw)


def detect_format(member_name: str, raw: bytes, is_dir: bool = False) -> str:
    suffix = _compound_suffix(member_name)
    if is_dir:
        return "directory"
    if not raw:
        return "empty file"
    if raw.startswith(b"SIMPLE"):
        return "FITS"
    if raw[:2] == b"\x1f\x8b":
        try:
            with gzip.GzipFile(fileobj=io.BytesIO(raw)) as gz:
                inner = gz.read(16)
            if inner.startswith(b"SIMPLE"):
                return f"gzip-compressed FITS/OGIP ({suffix})"
        except OSError:
            pass
        return f"gzip-compressed ({suffix})"
    if raw.startswith(b"CDF") or raw.startswith(b"\x00\x00\xff\xff"):
        return "CDF"
    if suffix in {".csv"}:
        return "CSV text"
    if suffix in {".txt", ".dat", ".log"}:
        return "plain text"
    if all((b in b"\r\n\t" or 32 <= b <= 126) for b in raw):
        return "text-like"
    return "binary/unknown"


def inspect_zip(zip_path: Path, instrument: str) -> list[ZipMemberInventory]:
    rows: list[ZipMemberInventory] = []
    with zipfile.ZipFile(zip_path) as zf:
        for info in zf.infolist():
            sample = b""
            if not info.is_dir() and info.file_size:
                with zf.open(info) as fh:
                    sample_size = info.file_size if info.filename.lower().endswith(".gz") else 256
                    sample = fh.read(sample_size)
            rows.append(
                ZipMemberInventory(
                    instrument=instrument,
                    zip_file=zip_path.name,
                    member=info.filename,
                    size_bytes=info.file_size,
                    extension=_compound_suffix(info.filename),
                    detected_format=detect_format(info.filename, sample, info.is_dir()),
                    magic_hex=sample[:16].hex(" ").upper(),
                    magic_ascii=_printable_ascii(sample[:16]),
                )
            )
    return rows


def build_inventory() -> list[ZipMemberInventory]:
    rows: list[ZipMemberInventory] = []
    for instrument, folder in [("SoLEXS", SOLEXS_RAW_ZIP_DIR), ("HEL1OS", HEL1OS_RAW_ZIP_DIR)]:
        for zip_path in sorted(folder.glob("*.zip")):
            rows.extend(inspect_zip(zip_path, instrument))
    return rows


def write_inventory(rows: list[ZipMemberInventory], output_path: Path = ZIP_INVENTORY_PATH) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    lines = [
        "SuryaWatch AI ZIP file inventory",
        "Generated from real ZIP files staged under data/raw_zips.",
        "",
        "instrument\tzip_file\tmember\textension\tsize_bytes\tdetected_format\tmagic_hex\tmagic_ascii",
    ]
    for row in rows:
        lines.append(
            "\t".join(
                [
                    row.instrument,
                    row.zip_file,
                    row.member,
                    row.extension,
                    str(row.size_bytes),
                    row.detected_format,
                    row.magic_hex,
                    row.magic_ascii,
                ]
            )
        )
    output_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    rows = build_inventory()
    write_inventory(rows)
    print(f"Wrote {ZIP_INVENTORY_PATH} with {len(rows)} ZIP members.")


if __name__ == "__main__":
    main()


