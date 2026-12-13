@echo off
setlocal
cd /d "%~dp0"

if not exist "dist\index.html" (
  echo Compilant l'aplicacio per primera vegada...
  call npm.cmd run build
  if errorlevel 1 (
    echo Error durant la compilacio.
    pause
    exit /b 1
  )
)

echo Obrint el navegador a http://localhost:4173 ...
start "" "http://localhost:4173"

echo Iniciant el servidor local del CRAI Bellissens...
echo (No tanquis aquesta finestra mentre facis servir l'aplicacio.)
call npm.cmd run preview -- --port 4173
