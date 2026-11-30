@echo off
setlocal
cd /d "%~dp0"
node -e "fetch('http://127.0.0.1:3000/health',{signal:AbortSignal.timeout(2000)}).then(r=>r.ok?r.json():Promise.reject()).then(x=>process.exit(x.status==='ok'?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  start "" http://localhost:3000
  exit /b 0
)
where npm.cmd >nul 2>&1 || (echo Install Node.js 20 or use Docker Compose. & pause & exit /b 1)
if not exist node_modules\better-sqlite3\build\Release\better_sqlite3.node (
  call npx.cmd --yes --package=node@20 --package=npm@10 -c "npm ci --omit=dev" || (pause & exit /b 1)
)
echo Opening HAAZRI DIARY on http://localhost:3000
start "" /b powershell -NoProfile -Command "foreach ($try in 1..90) { try { if ((Invoke-RestMethod 'http://127.0.0.1:3000/health' -TimeoutSec 1).status -eq 'ok') { Start-Process 'http://localhost:3000'; break } } catch {}; Start-Sleep -Seconds 1 }"
call npx.cmd --yes --package=node@20 -c "node src/server.js"
if errorlevel 1 pause
