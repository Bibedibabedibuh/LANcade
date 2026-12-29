@echo off
setlocal
node "%~dp0play.mjs" --open
if errorlevel 1 pause
