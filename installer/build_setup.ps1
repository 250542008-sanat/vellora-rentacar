param(
    [ValidateSet("win-x64", "win-arm64")]
    [string]$Runtime = "win-x64",
    [switch]$FrameworkDependent
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$ProjPath = Join-Path $RepoRoot "Vellora.Desktop\Vellora.Desktop.csproj"
$PublishDir = Join-Path $RepoRoot "Vellora.Desktop\bin\Release\net8.0-windows\$Runtime\publish"
$ImagesSrc = Join-Path $RepoRoot "rentacar-site\images"
$ImagesDst = Join-Path $PublishDir "images"
$IssPath = Join-Path $PSScriptRoot "VelloraSetup.iss"
$OutputDir = Join-Path $PSScriptRoot "output"

$SelfContained = if ($FrameworkDependent) { "false" } else { "true" }

Write-Host "==> 1/3 Vellora.Desktop yayımlanıyor ($Runtime, self-contained=$SelfContained)..." -ForegroundColor Cyan
dotnet publish $ProjPath -c Release -r $Runtime --self-contained $SelfContained -o $PublishDir
if ($LASTEXITCODE -ne 0) {
    throw "dotnet publish başarısız oldu (kod: $LASTEXITCODE). DevExpress yerel NuGet kaynağının ve .NET 8 SDK'nın kurulu olduğundan emin olun."
}

Write-Host "==> 2/3 Araç görselleri kopyalanıyor..." -ForegroundColor Cyan
if (Test-Path $ImagesDst) { Remove-Item -Recurse -Force $ImagesDst }
Copy-Item -Recurse -Force $ImagesSrc $ImagesDst

Write-Host "==> 3/3 Inno Setup (Vellora_Setup.exe) aranıyor..." -ForegroundColor Cyan
$Iscc = (Get-Command ISCC.exe -ErrorAction SilentlyContinue).Source
if (-not $Iscc) {
    $candidates = @(
        "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
        "${env:ProgramFiles}\Inno Setup 6\ISCC.exe",
        "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe"
    )
    $Iscc = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}

if (-not $Iscc) {
    Write-Warning "Inno Setup 6 bulunamadı. Çalıştırılabilir klasör hazır: $PublishDir"
    Write-Host "Setup.exe üretmek için şu komutu çalıştırıp bu betiği tekrar başlatın:" -ForegroundColor Yellow
    Write-Host "  winget install --id JRSoftware.InnoSetup -e" -ForegroundColor White
    exit 0
}

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
& $Iscc "/DPublishDir=$PublishDir" $IssPath
if ($LASTEXITCODE -ne 0) {
    throw "Inno Setup derlemesi başarısız oldu (kod: $LASTEXITCODE)."
}

Write-Host ""
Write-Host "TAMAMLANDI! Kurulum dosyası hazır:" -ForegroundColor Green
Write-Host "  $(Join-Path $OutputDir 'Vellora_Setup.exe')" -ForegroundColor White
