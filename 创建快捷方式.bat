@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Create-VSCodeApiShortcut.ps1" -InstallRestClient
if errorlevel 1 (
  echo 快捷方式创建失败。
  pause
  exit /b 1
)
echo.
echo 已自动创建快捷方式。可双击桌面上的「后台管理系统-API.lnk」。
pause
