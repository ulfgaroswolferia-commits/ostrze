# Uruchamia skrypt Pythona w Blenderze w tle (działa zarówno z katalogu głównego ostrze, jak i z tools/blender).
#   .\tools\blender\run.ps1 build_wilk.py --szybko
#   .\tools\blender\run.ps1 tests\run_tests.py potok_kamera
param(
    [Parameter(Mandatory = $true, Position = 0)][string]$Skrypt,
    [Parameter(ValueFromRemainingArguments = $true)]$Reszta
)
$blender = if ($env:BLENDER) { $env:BLENDER } else { 'C:\Users\jgorski\Downloads\blender-5.3.0-windows-x64\blender-5.3.0-windows-x64\blender.exe' }

$skryptSciezka = if (Test-Path $Skrypt) {
    (Resolve-Path $Skrypt).Path
} elseif (Test-Path (Join-Path $PSScriptRoot $Skrypt)) {
    (Resolve-Path (Join-Path $PSScriptRoot $Skrypt)).Path
} else {
    $Skrypt
}

$staryPythonPath = $env:PYTHONPATH
$env:PYTHONPATH = if ($staryPythonPath) { "$PSScriptRoot;$staryPythonPath" } else { $PSScriptRoot }

$argumenty = @('--background', '--factory-startup', '--python-exit-code', '1', '--python', $skryptSciezka)
$reszta = @($Reszta | Where-Object { $_ -ne '--' })
if ($reszta.Count -gt 0) { $argumenty += '--'; $argumenty += $reszta }

try {
    & $blender @argumenty
    $kod = $LASTEXITCODE
} finally {
    $env:PYTHONPATH = $staryPythonPath
}
exit $kod
