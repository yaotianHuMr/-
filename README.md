# web-system-admin

## 在 Visual Studio Code 中调用 API

本仓库已把后台 API 做成 VS Code REST Client 文件，并提供把接口写进 `Visual Studio Code.lnk` 的脚本。

1. 安装推荐扩展 [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client)（打开仓库时 VS Code 会提示）。
2. 打开 `src/api/admin.http`，用 `Ctrl+Alt+E` 选择 `remote`（`http://120.53.31.103:84/api`）或 `local`（`npm run serve` 的 `/dev-api` 代理）。
3. 点击请求上方 **Send Request**，或使用 `Ctrl+Alt+R`。

打开本仓库时会**自动执行**快捷方式脚本（VS Code 任务 `自动创建 VS Code API 快捷方式`，`runOn: folderOpen`）。第一次若弹出 “Allow automatic tasks”，选允许即可。

也可以双击根目录的 `创建快捷方式.bat`，或在项目根目录执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\Create-VSCodeApiShortcut.ps1 -InstallRestClient
```

脚本会在项目根目录生成 `Visual Studio Code.lnk`，并在桌面生成 `后台管理系统-API.lnk`（避免覆盖原来的 VS Code 快捷方式）。目标仍是你的 `Code.exe`，参数会打开本仓库工作区并自动打开 `src/api/admin.http`。

## Project setup
```
npm install
```

### Compiles and hot-reloads for development
```
npm run serve
```

### Compiles and minifies for production
```
npm run build
```

### Lints and fixes files
```
npm run lint
```

### Customize configuration
See [Configuration Reference](https://cli.vuejs.org/config/).
