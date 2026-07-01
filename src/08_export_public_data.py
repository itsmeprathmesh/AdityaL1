from __future__ import annotations

from suryawatch_ai.config import ensure_project_dirs
from suryawatch_ai.export_public import export_public_data


def main() -> None:
    ensure_project_dirs()
    export_public_data()


if __name__ == "__main__":
    main()
