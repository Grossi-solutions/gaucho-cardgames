@echo off
setlocal
chcp 65001 >nul
title Galpão das Cartas - sessão de testes
cd /d "%~dp0"

rem Porta: iniciar.bat 3000  (padrão 8080)
set "PORT=%~1"
if "%PORT%"=="" set "PORT=8080"

echo.
echo   ==========================================
echo     Galpão das Cartas - sessão de testes
echo   ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 goto semnode

for /f "delims=" %%v in ('node --version') do echo   Node.js %%v encontrado.
echo   Iniciando o servidor na porta %PORT%...
echo   Para jogar com outros aparelhos, use o endereço "Na rede" abaixo (mesmo Wi-Fi).
echo   Para encerrar: feche esta janela ou aperte Ctrl+C.
echo.

rem Abre o navegador depois que o servidor sobe (defina NO_BROWSER=1 para não abrir)
if not "%NO_BROWSER%"=="1" start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:%PORT%/"

node server.js
echo.
echo   O servidor parou. Se apareceu EADDRINUSE, a porta %PORT% já está em uso:
echo   feche a outra janela do servidor ou rode:  iniciar.bat 3000
echo.
pause
exit /b

:semnode
echo   Node.js não foi encontrado neste computador.
echo   Abrindo o jogo em modo offline (só contra bots)...
echo   Para jogar online com amigos, instale o Node.js: https://nodejs.org
echo.
start "" "%~dp0index.html"
pause
exit /b
