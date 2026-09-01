# web-system-admin

## 从天地图获取河流 GeoJSON

天地图**没有**单独的「按河名下载完整河网 GeoJSON」接口。河段线、双线河面来自[数据 API](http://lbs.tianditu.gov.cn/data/dataapi.html) 的 OGC WFS，数据源为 1:100 万基础地理框架（2017 版）。

| 图层 | 含义 | 适合做什么 |
| --- | --- | --- |
| `HYDL` | 水系（线） | 单线河流、沟渠、河流结构线 |
| `HYDA` | 水系（面） | 湖泊、水库、双线河流 |
| `HYDP` | 水系（点） | 泉、井 |

服务地址：

```
https://gisserver.tianditu.gov.cn/TDTService/wfs
```

地名搜索服务只能返回河流兴趣点，**不是**河网线，不能当 GeoJSON 河网用。

### 1. 申请密钥

1. 打开 [天地图控制台](https://console.tianditu.gov.cn/) 注册并创建应用。
2. 勾选「数据服务」。服务端密钥填 IP 白名单，浏览器端密钥填 Referer。
3. 复制 32 位 `tk`。

### 2. 命令行下载（推荐）

```bash
# 推荐：把密钥放进 .env.local（已 gitignore），不要写进仓库
cp .env.example .env.local
# 编辑 .env.local，填入 TIANDITU_TK=你的密钥

node scripts/fetch-tianditu-rivers.js \
  --bbox 114.0,30.4,114.8,30.8 \
  --layer HYDL \
  --name 长江 \
  --out rivers.geojson
```

只看请求、不下载：

```bash
node scripts/fetch-tianditu-rivers.js --print-url --bbox 114,30.4,114.8,30.8
```

手工拼 GetFeature（坐标系 EPSG:4326，bbox 为 `minLng,minLat,maxLng,maxLat`）：

```
https://gisserver.tianditu.gov.cn/TDTService/wfs?tk=你的密钥&service=WFS&version=1.1.0&request=GetFeature&typeName=HYDL&srsName=EPSG:4326&maxFeatures=500&outputFormat=application/json&bbox=114.0,30.4,114.8,30.8
```

若服务不支持 JSON，去掉 `outputFormat` 会返回 GML，可用本仓库的转换逻辑或 QGIS 另存为 GeoJSON。

### 3. 页面工具

开发服务器启动后打开 `http://localhost:8888/#/rivers`（登录页也有入口）。填写 `tk` 和范围即可预览并下载。开发环境会把 `/tdt-wfs` 代理到天地图，避免浏览器跨域。

### 4. 用 QGIS 导出

1. 图层 → 添加 WFS / OGC API - 要素图层。
2. URL 填写 `https://gisserver.tianditu.gov.cn/TDTService/wfs?tk=你的密钥`。
3. 连接后选择 `HYDL` 或 `HYDA`。
4. 右键图层 → 导出 → 要素另存为 → 格式选 GeoJSON。

范围很大时请先用 bbox 或行政边界裁剪。同一密钥有日调用限额。

### 5. 自测转换逻辑

```bash
npm run test:rivers
```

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
