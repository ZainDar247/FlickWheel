# Gets a PC ready to build productivity.larp from its source code, then builds and starts it. Run it through start.cmd.
# Missing tools come from winget, the package manager that is part of Windows 10 and 11.
# -Check only says what is missing.
param([switch]$Check)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)

function Update-Path {
    # tools installed a moment ago are on the PATH in the registry, but not yet in this window
    $env:Path = $env:Path, [Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User') -join ';'
}
function Test-Dotnet { [bool]((Get-Command dotnet -ErrorAction SilentlyContinue) -and (dotnet --list-sdks | Where-Object { $_ -match '^(\d+)\.' -and [int]$Matches[1] -ge 10 })) }
function Test-Node { [bool]((Get-Command node -ErrorAction SilentlyContinue) -and (Get-Command npm -ErrorAction SilentlyContinue) -and ((node --version) -match '^v(\d+)\.') -and [int]$Matches[1] -ge 20) }

$tools = @(
    @{ Name = '.NET 10 SDK'; Id = 'Microsoft.DotNet.SDK.10'; Test = { Test-Dotnet }; Url = 'https://dotnet.microsoft.com/download' }
    @{ Name = 'Node.js'; Id = 'OpenJS.NodeJS.LTS'; Test = { Test-Node }; Url = 'https://nodejs.org' }
)

try {
    Update-Path
    foreach ($tool in $tools) {
        if (& $tool.Test) { Write-Host "$($tool.Name): found"; continue }
        if ($Check) { Write-Host "$($tool.Name): missing"; continue }
        Write-Host "$($tool.Name): missing, installing it now. Windows may ask for your permission."
        if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw "This PC has no winget. Install $($tool.Name) from $($tool.Url), then run start.cmd again." }
        winget install --exact --id $tool.Id --source winget --silent --accept-source-agreements --accept-package-agreements
        Update-Path
        if (-not (& $tool.Test)) { throw "$($tool.Name) could not be installed. Install it from $($tool.Url), then run start.cmd again." }
    }
    if ($Check) { exit 0 }

    npm install --no-fund --no-audit
    if ($LASTEXITCODE -ne 0) { throw 'Downloading the project''s packages failed. Check your internet connection and run start.cmd again.' }
    npm run app
    if ($LASTEXITCODE -ne 0) { throw 'The app could not be built; the reason is shown above.' }
}
catch {
    Write-Host "`n$($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
