# SuryaWatch AI

SuryaWatch AI is a beginner-friendly working prototype for ISRO BAH 2026 PS15: solar flare nowcasting and forecasting using real Aditya-L1 SoLEXS Level-1 and HEL1OS Level-1 files from PRADAN.

This project does not create fake science data. It inspects the ZIP files, extracts real files, maps time and signal columns where possible, and writes parser warnings with TODO placeholders when a file cannot be mapped automatically.

## Folder Structure

```text
SuryaWatch AI/
  app/
    streamlit_app.py
  data/
    raw_zips/
      solexs/
      hel1os/
    extracted/
      solexs/
      hel1os/
  models/
  outputs/
  src/
    suryawatch_ai/
```

## Data Used

The prototype was staged with these real downloaded files:

```text
data/raw_zips/solexs/AL1_SLX_L1_20260118_v1.0.zip
data/raw_zips/hel1os/HLS_20260118_000008_43176sec_lev1_V111.zip
data/raw_zips/hel1os/HLS_20260118_120000_43193sec_lev1_V111.zip
data/raw_zips/hel1os/HLS_20260119_000008_43190sec_lev1_V111.zip
```

Detected formats so far:

- HEL1OS ZIPs contain FITS lightcurve, spectra, GTI, housekeeping, and small TXT files.
- SoLEXS ZIP contains gzip-compressed OGIP/FITS products such as `.lc.gz`, `.pi.gz`, and `.gti.gz`.

## Quick Run

From this project folder:

```powershell
cd "C:\Users\HP\OneDrive\Desktop\PS 15"
.\run.bat
```

This creates `.venv` if needed, installs the Python project, stages the known Aditya-L1 ZIP files into `data/raw_zips`, runs the data pipeline, and starts the legacy Streamlit UI at `http://localhost:8501`. If port `8501` is already busy, the launcher automatically uses the next available localhost port and prints the exact URL.

Useful options:

```powershell
.\run.ps1 -SkipPipeline
.\run.ps1 -SkipDataStage
.\run.ps1 -StreamlitPort 8502
.\run.ps1 -MissionControl
.\run.ps1 -MissionControl -Port 3001
.\check.ps1
```

`.\run.ps1 -MissionControl` starts the newer React/Next.js Mission Control dashboard at `http://127.0.0.1:3000`. `check.ps1` performs a syntax check without writing Python bytecode, runs the pipeline, starts Streamlit on a test port, verifies HTTP 200, and then stops the test server.

## Deployment

For Streamlit Community Cloud, use `app/streamlit_app.py` as the legacy app entry file. The included `.streamlit/config.toml` disables usage stats and runs headless.

For platforms that support a `Procfile` such as Render, Railway, or Heroku-style deploys, the included `Procfile` starts Streamlit with the platform `PORT` environment variable.

Important: real mission ZIP files and generated CSV outputs are intentionally ignored by git because they can be large. Stage the ZIP files under `data/raw_zips/solexs` and `data/raw_zips/hel1os`, then run the pipeline before demoing with real data.`r`n`r`n## Windows PowerShell Setup

From this project folder:

```powershell
cd "C:\Users\HP\OneDrive\Desktop\PS 15"
```

If Python is not installed:

```powershell
winget install -e --id Python.Python.3.11
```

Restart PowerShell after installing Python, then run:

```powershell
cd "C:\Users\HP\OneDrive\Desktop\PS 15"
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -e .
```

If the ZIPs need to be staged again:

```powershell
.\run.ps1 -SkipPipeline
```

The launcher copies the known SoLEXS files from `C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs` and HEL1OS files from `G:\Isro Data\Helosx` when those files are available.

## Run the Pipeline

```powershell
python -m suryawatch_ai.pipeline
```

This writes:

```text
outputs/zip_file_inventory.txt
outputs/solexs_timeseries.csv
outputs/hel1os_timeseries.csv
outputs/combined_xray_timeseries.csv
outputs/flare_catalog.csv
outputs/parser_warnings.txt
```

To reuse already extracted files:

```powershell
python -m suryawatch_ai.pipeline --skip-extract
```

## Optional RandomForest Prototype

The first version uses rule-based flare detection. A RandomForestClassifier script is included, but it should be treated as a prototype unless expert labels are supplied.

For real labels, create:

```text
outputs/flare_labels.csv
```

with:

```text
timestamp,label
2026-01-18T12:34:00,1
2026-01-18T12:50:00,0
```

Then run:

```powershell
python -m suryawatch_ai.train_model
python -m suryawatch_ai.features
```

If no label file exists, the training script uses weak labels from the rule-based detector and prints that label source.

## Launch Dashboard

```powershell
.\run.bat
```

If the CSV outputs are already current and you only want to restart the dashboard:

```powershell
.\run.ps1 -SkipPipeline
```

The default dashboard is the legacy Streamlit UI. To open the newer React/Next.js Mission Control interface with the animated hero, 3D-style Sun visualization, prediction panel, alerts, Earth impact view, mission timeline, charts, source status, flare catalog, parser warnings, and live telemetry loaded from the generated `outputs` files, run `.\run.ps1 -MissionControl`.

## Current Scientific Limits

- This is a prototype, not an operational flare alert system.
- The rule-based detector estimates flare risk from soft X-ray rise above background plus hard X-ray spike behavior.
- The RandomForest model is not scientifically validated unless trained with expert flare labels.
- If a Level-1 file has columns that cannot be mapped automatically, the pipeline records the file in `outputs/parser_warnings.txt` and does not fabricate a signal.


