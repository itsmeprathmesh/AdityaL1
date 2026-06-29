[CmdletBinding()]
param(
    [switch]$SkipPipeline,
    [switch]$SkipDataStage,
    [switch]$MissionControl,
    [switch]$Streamlit,
    [int]$Port = 3000,
    [int]$StreamlitPort = 8501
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

function Copy-MissionZip {
    param(
        [Parameter(Mandatory = $true)][string]$Source,
        [Parameter(Mandatory = $true)][string]$DestinationDir
    )

    $fileName = [System.IO.Path]::GetFileName($Source)
    $destinationPath = Join-Path $DestinationDir $fileName

    if (-not (Test-Path -LiteralPath $Source)) {
        Write-Warning "Mission ZIP not found: $Source"
        return $false
    }

    $sourceItem = Get-Item -LiteralPath $Source
    if (Test-Path -LiteralPath $destinationPath) {
        $destinationItem = Get-Item -LiteralPath $destinationPath
        if ($destinationItem.Length -eq $sourceItem.Length) {
            Write-Host "Data already staged: $fileName"
            return $true
        }
    }

    Copy-Item -LiteralPath $Source -Destination $destinationPath -Force
    Write-Host "Staged mission ZIP: $fileName"
    return $true
}

function Stage-MissionData {
    $solexsDir = Join-Path $PSScriptRoot "data\raw_zips\solexs"
    $hel1osDir = Join-Path $PSScriptRoot "data\raw_zips\hel1os"
    New-Item -ItemType Directory -Force -Path $solexsDir, $hel1osDir | Out-Null

    $solexsSources = @(
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260110_v1.0.zip",
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260111_v1.0.zip",
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260112_v1.0.zip",
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260118_v1.0.zip",
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260119_v1.0.zip",
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260120_v1.0.zip",
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260201_v1.0.zip",
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260202_v1.0.zip",
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260424_v1.0.zip",
        "C:\Users\anony\OneDrive\Documents\Isro Data\SoleXs\AL1_SLX_L1_20260603_v1.0.zip"
    )
    $hel1osSources = @(
        "G:\Isro Data\Helosx\HLS_20260118_000008_43176sec_lev1_V111.zip",
        "G:\Isro Data\Helosx\HLS_20260118_120000_43193sec_lev1_V111.zip",
        "G:\Isro Data\Helosx\HLS_20260119_000008_43190sec_lev1_V111.zip"
    )

    $staged = 0
    foreach ($source in $solexsSources) {
        if (Copy-MissionZip -Source $source -DestinationDir $solexsDir) {
            $staged += 1
        }
    }
    foreach ($source in $hel1osSources) {
        if (Copy-MissionZip -Source $source -DestinationDir $hel1osDir) {
            $staged += 1
        }
    }

    Write-Host "Mission ZIP staging complete. Available files: $staged."
}

function Ensure-FrontendDependencies {
    $frontendDir = Join-Path $PSScriptRoot "frontend"
    if (-not (Test-Path -LiteralPath $frontendDir)) {
        throw "Next.js frontend folder is missing: $frontendDir"
    }

    $nextBin = Join-Path $frontendDir "node_modules\.bin\next.cmd"
    if (Test-Path -LiteralPath $nextBin) {
        return
    }

    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
        throw "Node.js/npm is required to run the mission-control frontend."
    }

    Push-Location $frontendDir
    try {
        & npm install
        Assert-LastCommandSucceeded "Installing frontend dependencies"
    }
    finally {
        Pop-Location
    }
}

function Test-LocalPortInUse {
    param([Parameter(Mandatory = $true)][int]$Port)

    $listener = $null
    try {
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Parse("127.0.0.1"), $Port)
        $listener.Start()
        return $false
    }
    catch {
        return $true
    }
    finally {
        if ($null -ne $listener) {
            $listener.Stop()
        }
    }
}

function Resolve-AvailablePort {
    param(
        [Parameter(Mandatory = $true)][int]$PreferredPort,
        [int]$Attempts = 20
    )

    for ($candidate = $PreferredPort; $candidate -lt ($PreferredPort + $Attempts); $candidate += 1) {
        if (-not (Test-LocalPortInUse -Port $candidate)) {
            if ($candidate -ne $PreferredPort) {
                Write-Warning "Port $PreferredPort is already in use. Using http://127.0.0.1:$candidate instead."
            }
            return $candidate
        }
    }

    throw "No available localhost port found from $PreferredPort to $($PreferredPort + $Attempts - 1). Close an existing dev server or pass -Port with a free port."
}

if (-not (Test-Path ".\.venv\Scripts\python.exe")) {
    New-ProjectVenv
}

$python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"

& $python -c "import pip, setuptools" *> $null
if ($LASTEXITCODE -ne 0) {
    & $python -m pip install setuptools
    Assert-LastCommandSucceeded "Installing build backend"
}
& $python -m pip install --no-build-isolation -e .
Assert-LastCommandSucceeded "Installing project"

if (-not $SkipDataStage) {
    Stage-MissionData
}

if (-not $SkipPipeline) {
    & $python -m suryawatch_ai.pipeline
    Assert-LastCommandSucceeded "Running pipeline"
}

$env:HOME = $PSScriptRoot
$env:USERPROFILE = $PSScriptRoot

if ($Streamlit -or -not $MissionControl) {
    $StreamlitPort = Resolve-AvailablePort -PreferredPort $StreamlitPort
    Write-Host "Starting SuryaWatch legacy UI at http://127.0.0.1:$StreamlitPort"
    & $python -m streamlit run "app\streamlit_app.py" `
        --server.port $StreamlitPort `
        --server.address "0.0.0.0" `
        --server.headless true `
        --browser.gatherUsageStats false
    exit $LASTEXITCODE
}

Ensure-FrontendDependencies

$frontendDir = Join-Path $PSScriptRoot "frontend"
$Port = Resolve-AvailablePort -PreferredPort $Port
Write-Host "Starting SuryaWatch Mission Control at http://127.0.0.1:$Port"
Push-Location $frontendDir
try {
    & npm run dev -- --hostname "127.0.0.1" --port "$Port"
    Assert-LastCommandSucceeded "Starting Next.js frontend"
}
finally {
    Pop-Location
}
