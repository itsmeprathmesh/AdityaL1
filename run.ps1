[CmdletBinding()]
param(
    [switch]$SkipPipeline,
    [int]$Port = 8501
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$env:PYTHONDONTWRITEBYTECODE = "1"

if (-not (Test-Path ".\.venv\Scripts\python.exe")) {
    py -3.11 -m venv .venv
}

$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"

& $python -m pip install --upgrade pip
& $python -m pip install -e .

if (-not $SkipPipeline) {
    & $python -m suryawatch_ai.pipeline
}

& $python -m streamlit run "app\streamlit_app.py" `
    --server.port $Port `
    --server.address "0.0.0.0" `
    --server.headless true `
    --browser.gatherUsageStats false
