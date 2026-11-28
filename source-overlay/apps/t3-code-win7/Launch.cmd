@echo off
setlocal
rem Isolate app data and the process PATH.
set "T3CODE_HOME=%LOCALAPPDATA%\T3 Code Win7\t3"
set "CODEX_HOME=%LOCALAPPDATA%\T3 Code Win7\codex"
set "T3CODE_DISABLE_AUTO_UPDATE=true"
set "PATH=%~dp0resources\runtime\bin;%~dp0resources\runtime\pwsh;%PATH%"
"%~dp0T3 Code Win7.exe" %*
exit /b %ERRORLEVEL%
