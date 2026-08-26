# 把本仓库的 API（REST Client .http）写进 Visual Studio Code.lnk
# 用法（在项目根目录的 Windows PowerShell 中）：
#   powershell -ExecutionPolicy Bypass -File .\scripts\Create-VSCodeApiShortcut.ps1
#   powershell -ExecutionPolicy Bypass -File .\scripts\Create-VSCodeApiShortcut.ps1 -InstallRestClient

param(
    [string]$CodeExe = 'D:\软件\Microsoft VS Code\Code.exe',
    [string]$ShortcutName = 'Visual Studio Code.lnk',
    [string]$DesktopShortcutName = '后台管理系统-API.lnk',
    [switch]$InstallRestClient,
    [switch]$Quiet
)

$ErrorActionPreference = 'Stop'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ApiFile = Join-Path $RepoRoot 'src\api\admin.http'
$WorkspaceFile = Join-Path $RepoRoot 'web-system-admin.code-workspace'

if (-not (Test-Path -LiteralPath $ApiFile)) {
    throw "找不到 API 文件: $ApiFile"
}

$candidates = @(
    $CodeExe,
    (Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\Code.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft VS Code\Code.exe')
)

$codeCmd = Get-Command code -ErrorAction SilentlyContinue
if ($codeCmd) {
    $candidates += $codeCmd.Source
}

$CodeExe = $candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
if (-not $CodeExe) {
    $message = "未找到 VS Code。请用 -CodeExe 指定 Code.exe 路径。"
    if ($Quiet) {
        Write-Warning $message
        exit 0
    }
    throw $message
}

$arguments = '"{0}" "{1}"' -f $WorkspaceFile, $ApiFile
$desktop = [Environment]::GetFolderPath('Desktop')
$destinations = @(
    (Join-Path $RepoRoot $ShortcutName),
    (Join-Path $desktop $DesktopShortcutName)
) | Select-Object -Unique

$wsh = New-Object -ComObject WScript.Shell
foreach ($dest in $destinations) {
    $shortcut = $wsh.CreateShortcut($dest)
    $shortcut.TargetPath = $CodeExe
    $shortcut.Arguments = $arguments
    $shortcut.WorkingDirectory = $RepoRoot
    $shortcut.WindowStyle = 1
    $shortcut.Description = '后台管理系统 API - Visual Studio Code REST Client'
    $shortcut.IconLocation = "$CodeExe,0"
    $shortcut.Save()
    Write-Host "已写入快捷方式: $dest"
}

if ($InstallRestClient) {
    Write-Host "正在安装 REST Client 扩展 humao.rest-client ..."
    & $CodeExe --install-extension humao.rest-client
}
