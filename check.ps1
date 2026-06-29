[CmdletBinding()]
param(
    [int]$Port = 8502
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$env:PYTHONDONTWRITEBYTECODE = "1"

if (-not (Test-Path ".\.venv\Scripts\python.exe")) {
    py -3.11 -m venv .venv
}

$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"

& $python -m pip install -e .

& $python -B -c @"
from pathlib import Path

files = [
    "app/streamlit_app.py",
    "src/suryawatch_ai/config.py",
    "src/suryawatch_ai/extract.py",
    "src/suryawatch_ai/features.py",
    "src/suryawatch_ai/inventory.py",
    "src/suryawatch_ai/pipeline.py",
    "src/suryawatch_ai/readers.py",
    "src/suryawatch_ai/train_model.py",
]

for file_name in files:
    source = Path(file_name).read_text(encoding="utf-8")
    compile(source, file_name, "exec")

print("Python syntax OK")
"@

& $python -m suryawatch_ai.pipeline

$process = Start-Process -FilePath $python `
    -ArgumentList @(
        "-m", "streamlit", "run", "app\streamlit_app.py",
        "--server.headless", "true",
        "--server.port", "$Port",
        "--server.address", "127.0.0.1",
        "--browser.gatherUsageStats", "false"
    ) `
    -PassThru `
    -WindowStyle Hidden

try {
    Start-Sleep -Seconds 10
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$Port" -UseBasicParsing -TimeoutSec 20
    if ($response.StatusCode -ne 200) {
        throw "Streamlit health check failed with HTTP $($response.StatusCode)."
    }
    Write-Host "Streamlit health check OK at http://127.0.0.1:$Port"
}
finally {
    if (-not $process.HasExited) {
        Stop-Process -Id $process.Id -Force
    }
}
