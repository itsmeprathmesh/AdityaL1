[CmdletBinding()]
param(
    [int]$Port = 8502
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$env:PYTHONDONTWRITEBYTECODE = "1"

function Assert-LastCommandSucceeded {
    param([string]$Step)

    if ($LASTEXITCODE -ne 0) {
        throw "$Step failed with exit code $LASTEXITCODE."
    }
}

function New-ProjectVenv {
    if (Get-Command py -ErrorAction SilentlyContinue) {
        & py -3.11 --version *> $null
        if ($LASTEXITCODE -eq 0) {
            & py -3.11 -m venv .venv
            if (Test-Path ".\.venv\Scripts\python.exe") {
                return
            }
        }

        & py -3 --version *> $null
        if ($LASTEXITCODE -eq 0) {
            & py -3 -m venv .venv
            if (Test-Path ".\.venv\Scripts\python.exe") {
                return
            }
        }
    }

    if (Get-Command python -ErrorAction SilentlyContinue) {
        & python -m venv .venv
        if (Test-Path ".\.venv\Scripts\python.exe") {
            return
        }
    }

    throw "Python 3.10 or newer is required to create .venv."
}

if (-not (Test-Path ".\.venv\Scripts\python.exe")) {
    New-ProjectVenv
}

$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"

& $python -c "import setuptools" *> $null
if ($LASTEXITCODE -ne 0) {
    & $python -m pip install setuptools
    Assert-LastCommandSucceeded "Installing build backend"
}

& $python -m pip install --no-build-isolation -e .
Assert-LastCommandSucceeded "Installing project"

$pythonFiles = @(
    "app\streamlit_app.py",
    "src\suryawatch_ai\config.py",
    "src\suryawatch_ai\extract.py",
    "src\suryawatch_ai\features.py",
    "src\suryawatch_ai\inventory.py",
    "src\suryawatch_ai\pipeline.py",
    "src\suryawatch_ai\readers.py",
    "src\suryawatch_ai\train_model.py"
)

& $python -B -m py_compile @pythonFiles
Assert-LastCommandSucceeded "Checking Python syntax"
Write-Host "Python syntax OK"

& $python -m suryawatch_ai.pipeline
Assert-LastCommandSucceeded "Running pipeline"

$env:HOME = $PSScriptRoot
$env:USERPROFILE = $PSScriptRoot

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
