@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Ostrze 2.5D - launcher

where node >nul 2>nul
if errorlevel 1 (
    echo Nie znaleziono Node.js. Zainstaluj Node.js LTS i uruchom ten plik ponownie.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo Nie znaleziono npm. Zainstaluj Node.js LTS z npm i uruchom ten plik ponownie.
    pause
    exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
    echo Brak zaleznosci projektu. Uruchom w tym katalogu polecenie: npm ci
    pause
    exit /b 1
)

echo Budowanie gry produkcyjnej do katalogu dist...
call npm run build
if errorlevel 1 (
    echo.
    echo Budowanie nie powiodlo sie. Gra nie zostala uruchomiona.
    pause
    exit /b 1
)

echo Uruchamianie serwera w tle i otwieranie gry...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$port = 5174; " ^
  "Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }; " ^
  "Start-Process -FilePath 'node' -ArgumentList 'node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','5174','--strictPort' -WorkingDirectory '%CD%' -WindowStyle Hidden; " ^
  "for ($i = 0; $i -lt 30; $i++) { try { $null = Invoke-WebRequest -Uri 'http://127.0.0.1:5174/' -UseBasicParsing -TimeoutSec 1; break } catch { Start-Sleep -Milliseconds 250 } }"

start "" "http://127.0.0.1:5174/?devTeleport=1"
endlocal
exit
