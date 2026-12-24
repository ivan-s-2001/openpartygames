@echo off
chcp 65001 >nul
setlocal DisableDelayedExpansion
cd /d "%~dp0"
echo === OpenPartyGames: локальный запуск ===
where git >nul 2>nul || (echo Установи Git for Windows с git-scm.com. & goto :fail)
where node >nul 2>nul || (echo Установи Node.js 24 LTS с nodejs.org. & goto :fail)
node -e "if(Math.min(Number(process.versions.node.split('.')[0]),24)!==24)process.exit(1)"
if errorlevel 1 (echo Нужен Node.js версии 24 или новее. & goto :fail)

where corepack >nul 2>nul
if errorlevel 1 (
  set "PNPM=npx --yes pnpm@10.28.1"
  set "RUNPNPM=npx --offline --yes pnpm@10.28.1"
) else (
  set "PNPM=corepack pnpm"
  set "RUNPNPM=corepack pnpm"
)

if exist "pnpm-workspace.yaml" if exist "apps\worker\wrangler.jsonc" goto :inrepo
if not exist "openpartygames\.git" (
  git clone --depth 1 https://github.com/ivan-s-2001/openpartygames.git openpartygames
  if errorlevel 1 goto :fail
)
cd /d "openpartygames"
:inrepo
set "WRANGLER_SEND_METRICS=false"
set "COREPACK_ENABLE_DOWNLOAD_PROMPT=0"
set "NO_UPDATE_NOTIFIER=1"

if /i "%~1"=="update" (
  git pull --ff-only
  if errorlevel 1 goto :fail
)

for /f "delims=" %%S in ('git rev-parse HEAD') do set "HEAD_SHA=%%S"
if not defined HEAD_SHA goto :fail
set "PREPARED_SHA="
if exist ".party-local-ready" set /p PREPARED_SHA=<".party-local-ready"
if not "%PREPARED_SHA%"=="%HEAD_SHA%" goto :prepare
if not exist "node_modules" goto :prepare
if not exist "apps\web\dist\index.html" goto :prepare
if not exist "apps\worker\.wrangler\state" goto :prepare
if /i "%~1"=="prepare" goto :prepare
goto :serve

:prepare
echo Первый запуск: установка зависимостей, сборка и локальная база.
echo На этом этапе нужен интернет.
call %PNPM% install --frozen-lockfile
if errorlevel 1 goto :fail
call %PNPM% build
if errorlevel 1 goto :fail
call %PNPM% --filter @opg/worker db:migrate:local
if errorlevel 1 goto :fail
call %PNPM% --filter @opg/worker db:seed:local
if errorlevel 1 goto :fail
>".party-local-ready" echo %HEAD_SHA%

:serve
set "LAN_IP=%~1"
if /i "%LAN_IP%"=="prepare" set "LAN_IP="
if /i "%LAN_IP%"=="update" set "LAN_IP="
if defined LAN_IP goto :validate_ip
rem Prefer a physical adapter with an IPv4 gateway. No VPN/Hyper-V guesses.
for /f "delims=" %%I in ('powershell -NoProfile -Command "$physical=@(Get-NetAdapter -Physical -ErrorAction SilentlyContinue); $cfg=@(Get-NetIPConfiguration); foreach($c in $cfg){ if($c.IPv4DefaultGateway -and $c.IPv4Address -and ($physical.ifIndex -contains $c.InterfaceIndex)){ $c.IPv4Address[0].IPAddress; break } }"') do set "LAN_IP=%%I"
if defined LAN_IP goto :validate_ip
echo Не удалось определить адрес домашней сети автоматически.
echo Введите IPv4 активного Wi-Fi/Ethernet из ipconfig, например 192.168.1.123.
set /p "LAN_IP=IPv4: "
:validate_ip
set "PARTY_LAN_IP=%LAN_IP%"
node -e "const ip=process.env.PARTY_LAN_IP; if(require('node:net').isIPv4(ip)===false || ip.startsWith('127.') || ip.startsWith('169.254.') || !require('node:os').networkInterfaces || !Object.values(require('node:os').networkInterfaces()).flat().some(x=>x.address===ip && !x.internal))process.exit(1)"
if errorlevel 1 (
  echo Адрес должен принадлежать этому ПК и не быть 127.0.0.1.
  set "LAN_IP="
  set /p "LAN_IP=Укажите IPv4: "
  goto :validate_ip
)
node -e "require('node:fs').writeFileSync('apps/web/dist/lan-config.json',JSON.stringify({ip:process.env.PARTY_LAN_IP}))"
if errorlevel 1 goto :fail
echo.
echo Экран ТВ: http://%LAN_IP%:8787
echo Телефоны должны быть в той же домашней сети Wi-Fi.
echo Если Windows спросит разрешение брандмауэра, разреши только частные сети.
echo Для остановки игры нажми Ctrl+C.
echo.
start "" powershell -NoProfile -Command "$u='http://%LAN_IP%:8787'; for($i=0;$i -lt 90;$i++){ try{ $r=Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 ($u+'/api/health'); if($r.StatusCode -eq 200){Start-Process $u; exit} }catch{}; Start-Sleep 1 }; Write-Host ('Не удалось открыть сервер по сети: '+$u); Read-Host 'Enter'"
call %RUNPNPM% --filter @opg/worker exec wrangler dev --local --ip 0.0.0.0 --port 8787
if errorlevel 1 goto :fail
exit /b 0

:fail
echo.
echo Запуск остановился. Сохрани этот вывод или пришли скриншот ошибки.
pause
exit /b 1
