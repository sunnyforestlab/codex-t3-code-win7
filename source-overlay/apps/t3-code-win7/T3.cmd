@echo off
setlocal
set "T3CODE_HOME=%LOCALAPPDATA%\T3 Code Win7\t3"
set "CODEX_HOME=%LOCALAPPDATA%\T3 Code Win7\codex"
set "T3CODE_DISABLE_AUTO_UPDATE=true"
set "PATH=%~dp0resources\runtime\bin;%~dp0resources\runtime\pwsh;%PATH%"
set "ELECTRON_RUN_AS_NODE=1"
"%~dp0T3 Code Win7.exe" "%~dp0resources\server.asar\apps\server\dist\bin.mjs" %*
exit /b %ERRORLEVEL%
