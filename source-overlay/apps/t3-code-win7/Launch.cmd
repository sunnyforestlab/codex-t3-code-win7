@echo off
setlocal
rem Isolate app data and the process PATH.
set "T3CODE_HOME=%LOCALAPPDATA%\T3 Code Win7\t3"
set "CODEX_HOME=%LOCALAPPDATA%\T3 Code Win7\codex"
set "T3CODE_DISABLE_AUTO_UPDATE=true"
set "PATH=%~dp0resources\runtime\bin;%~dp0resources\runtime\pwsh;%PATH%"
if not exist "%CODEX_HOME%" mkdir "%CODEX_HOME%"
if not exist "%CODEX_HOME%" exit /b 1
rem T3 v0.1.10 uses this marker to skip first-launch CLI installation.
if not exist "%T3CODE_HOME%\userdata" mkdir "%T3CODE_HOME%\userdata"
if not exist "%T3CODE_HOME%\userdata\cli-command-first-launch" type nul > "%T3CODE_HOME%\userdata\cli-command-first-launch"
if not exist "%T3CODE_HOME%\userdata\cli-command-first-launch" exit /b 1
"%~dp0T3 Code Win7.exe" %*
exit /b %ERRORLEVEL%
