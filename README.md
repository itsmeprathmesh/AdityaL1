# SuryaWatch AI

SuryaWatch AI is an ISRO Bharatiya Antariksh Hackathon 2026 PS15 prototype for nowcasting and forecasting solar flares using combined Aditya-L1 SoLEXS Level-1 soft X-ray data and HEL1OS Level-1 hard X-ray data.

Raw mission ZIP/FITS/CDF/HDF/NetCDF files stay local. The pipeline extracts and processes them on your machine, then exports small dashboard-ready JSON files under `public/data/` and `frontend/public/data/`.

## Project Structure

```text
data/
  raw_zips/
    solexs/
    hel1os/
  extracted/
    solexs/
    hel1os/
  processed/
public/data/
  combined_xray_features.json
  flare_catalog.json
  metadata.json
src/
  01_inspect_files.py
  02_extract_zips.py
  03_read_solexs.py
  04_read_hel1os.py
  05_align_signals.py
  06_create_features.py
  07_rule_detector.py
  08_export_public_data.py
  09_generate_report.py
  suryawatch_ai/
app/
  streamlit_app.py
frontend/
  app/
  components/
```

## Windows PowerShell Setup

From this repository:

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install pandas numpy scipy scikit-learn joblib astropy cdflib plotly streamlit
```

For editable package imports during development:

```powershell
pip install -e .
```

## Add Raw Aditya-L1 Files

Place downloaded PRADAN ZIP files here:

```text
data/raw_zips/solexs/
data/raw_zips/hel1os/
```

Do not commit those files. `.gitignore` excludes raw ZIPs, extracted science files, FITS/CDF/HDF/NetCDF products, and frontend build dependencies.

## Run the Local Processing Pipeline

```powershell
python src/01_inspect_files.py
python src/02_extract_zips.py
python src/03_read_solexs.py
python src/04_read_hel1os.py
python src/05_align_signals.py
python src/06_create_features.py
python src/07_rule_detector.py
python src/08_export_public_data.py
```

Optional report:

```powershell
python src/09_generate_report.py
```

The pipeline writes local CSV products into `outputs/` and deployable JSON into:

```text
public/data/
frontend/public/data/
```

`frontend/public/data/` lets the Next.js dashboard load `/data/combined_xray_features.json`, `/data/flare_catalog.json`, and `/data/metadata.json` on Vercel without local raw data.

## Launch Dashboards

Streamlit:

```powershell
streamlit run app/streamlit_app.py
```

Next.js:

```powershell
cd frontend
npm install
npm run dev
```

Open the printed localhost URL. The Next.js app reads only optimized public JSON files.

## Push to GitHub

After regenerating public outputs:

```powershell
git add .
git commit -m "Add PS15 SuryaWatch AI processed Aditya-L1 data dashboard"
git push -u origin main
```

Before pushing, check that no raw files are staged:

```powershell
git status --short
```

## Deploy on Vercel

Recommended: use the `frontend` directory as the Vercel project root.

Build settings:

```text
Framework Preset: Next.js
Root Directory: frontend
Build Command: npm run build
Output Directory: .next
```

If Vercel is already connected with the repository root as the root directory, keep the included root `package.json` and `vercel.json`. They delegate Vercel install/build to `frontend` so Vercel can still detect the Next.js dependency and produce `frontend/.next`.

Commit `frontend/public/data/*.json` before deployment. Vercel will serve those files at `/data/*.json`.

## Add New SoLEXS/HEL1OS Dates Later

1. Download new SoLEXS and HEL1OS Level-1 ZIPs locally.
2. Put them into `data/raw_zips/solexs/` and `data/raw_zips/hel1os/`.
3. Re-run scripts `01` through `08`.
4. Review `outputs/file_inventory.txt` and `outputs/parser_warnings.txt`.
5. Commit only code and processed `public/data` / `frontend/public/data` outputs.

## Scientific Limits

This is a prototype, not an operational alert system. Automatic FITS/CDF variable detection chooses calibrated flux when it can identify it; otherwise it uses count-rate or total-count style columns as prototype signals and records unmapped files in parser warnings. The flare probability is rule-based unless you add validated labels and train the optional RandomForest model.
