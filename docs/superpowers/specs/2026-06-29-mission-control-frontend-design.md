# Mission Control Frontend Design

## Goal

Build a premium React/Next.js mission-control dashboard for the ISRO Hackathon PS15 solar flare forecasting project, while preserving the existing Python pipeline and generated CSV outputs.

## Scope

The new frontend lives in `frontend/`. It reads generated files from `outputs/` and never changes the backend/science logic. The existing Streamlit app remains available as a fallback.

## Experience

The first screen is an immersive dark mission-control surface with a deep-space background, animated star particles, a glowing solar visualization, Aditya-L1 spacecraft illustration, and the headline "AI Powered Solar Flare Forecasting". The rest of the page presents a dense, professional dashboard: telemetry cards, X-ray flux charts, prediction confidence, flare risk, alert state, Earth impact indicators, and the processing timeline.

## Data

The frontend consumes:

- `outputs/combined_xray_timeseries.csv`
- `outputs/solexs_timeseries.csv`
- `outputs/hel1os_timeseries.csv`
- `outputs/flare_catalog.csv`
- `outputs/parser_warnings.txt`
- `outputs/zip_file_inventory.txt`

Empty files produce mission-control empty states. The UI does not fabricate science measurements.

## Visual System

Palette: `#05070D`, `#071330`, `#FF8C00`, `#00E5FF`, `#2979FF`, `#00E676`, `#FFD600`, `#F8F9FA`.

Typography: Orbitron-style display fallback for mission titles and Inter/Poppins-style sans fallback for dashboard text.

Components use dark glass panels, restrained glow, crisp borders, animated status lights, and responsive grid layouts.

## Technical Direction

Use Next.js App Router, React, Tailwind CSS, Framer Motion, Three.js, Recharts, Lucide icons, and React Icons. Use a server API route to read CSV/text outputs and a small tested telemetry parser for predictable data shaping.

