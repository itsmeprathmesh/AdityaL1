from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = PROJECT_ROOT / "data"
RAW_ZIP_DIR = DATA_DIR / "raw_zips"
EXTRACTED_DIR = DATA_DIR / "extracted"
OUTPUT_DIR = PROJECT_ROOT / "outputs"
MODEL_DIR = PROJECT_ROOT / "models"
PUBLIC_DIR = PROJECT_ROOT / "public"
PUBLIC_DATA_DIR = PUBLIC_DIR / "data"
FRONTEND_PUBLIC_DATA_DIR = PROJECT_ROOT / "frontend" / "public" / "data"

SOLEXS_RAW_ZIP_DIR = RAW_ZIP_DIR / "solexs"
HEL1OS_RAW_ZIP_DIR = RAW_ZIP_DIR / "hel1os"
SOLEXS_EXTRACTED_DIR = EXTRACTED_DIR / "solexs"
HEL1OS_EXTRACTED_DIR = EXTRACTED_DIR / "hel1os"

FILE_INVENTORY_PATH = OUTPUT_DIR / "file_inventory.txt"
ZIP_INVENTORY_PATH = OUTPUT_DIR / "zip_file_inventory.txt"
PARSER_WARNINGS_PATH = OUTPUT_DIR / "parser_warnings.txt"
SOLEXS_TIMESERIES_PATH = OUTPUT_DIR / "solexs_timeseries.csv"
HEL1OS_TIMESERIES_PATH = OUTPUT_DIR / "hel1os_timeseries.csv"
COMBINED_TIMESERIES_PATH = OUTPUT_DIR / "combined_xray_timeseries.csv"
COMBINED_FEATURES_PATH = OUTPUT_DIR / "combined_xray_features.csv"
FLARE_CATALOG_PATH = OUTPUT_DIR / "flare_catalog.csv"
RF_MODEL_PATH = MODEL_DIR / "random_forest_flare_probability.joblib"


def ensure_project_dirs() -> None:
    for path in [
        SOLEXS_RAW_ZIP_DIR,
        HEL1OS_RAW_ZIP_DIR,
        SOLEXS_EXTRACTED_DIR,
        HEL1OS_EXTRACTED_DIR,
        OUTPUT_DIR,
        MODEL_DIR,
        PUBLIC_DATA_DIR,
        FRONTEND_PUBLIC_DATA_DIR,
    ]:
        path.mkdir(parents=True, exist_ok=True)
