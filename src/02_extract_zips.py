from __future__ import annotations

from suryawatch_ai.config import ensure_project_dirs
from suryawatch_ai.extract import extract_all


def main() -> None:
    ensure_project_dirs()
    extract_all()


if __name__ == "__main__":
    main()
