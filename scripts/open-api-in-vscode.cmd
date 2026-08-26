@echo off
setlocal
set "REPO=%~dp0.."
set "CODE=D:\软件\Microsoft VS Code\Code.exe"
if not exist "%CODE%" (
  where code >nul 2>nul
  if errorlevel 1 (
    echo 未找到 VS Code。请确认已安装，或修改本脚本中的 CODE 路径。
    exit /b 1
  )
  code "%REPO%\web-system-admin.code-workspace" "%REPO%\src\api\admin.http"
  exit /b 0
)
start "" "%CODE%" "%REPO%\web-system-admin.code-workspace" "%REPO%\src\api\admin.http"
