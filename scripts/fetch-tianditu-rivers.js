#!/usr/bin/env node
/**
 * 从天地图 WFS 拉取河流/水系 GeoJSON。
 *
 * 示例：
 *   TIANDITU_TK=你的密钥 node scripts/fetch-tianditu-rivers.js \
 *     --bbox 114.0,30.4,114.8,30.8 --layer HYDL --out rivers.geojson
 */

var fs = require("fs");
var https = require("https");
var http = require("http");
var path = require("path");
var lib = require("../src/utils/tiandituRiverWfs");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  var lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].trim();
    if (!line || line.charAt(0) === "#") continue;
    var idx = line.indexOf("=");
    if (idx === -1) continue;
    var key = line.slice(0, idx).trim();
    var val = line.slice(idx + 1).trim();
    if (
      (val.charAt(0) === '"' && val.charAt(val.length - 1) === '"') ||
      (val.charAt(0) === "'" && val.charAt(val.length - 1) === "'")
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.join(__dirname, "..", ".env.local"));

function printHelp() {
  console.log(
    [
      "从天地图数据 API（WFS）获取河流 GeoJSON",
      "",
      "用法:",
      "  node scripts/fetch-tianditu-rivers.js --tk <密钥> [选项]",
      "",
      "选项:",
      "  --tk           天地图密钥，也可使用环境变量 TIANDITU_TK",
      "  --layer        HYDL(线河,默认) | HYDA(面状水系) | HYDP(点)",
      "  --bbox         minLng,minLat,maxLng,maxLat",
      "  --name         按名称模糊过滤，例如 长江",
      "  --name-field   名称字段，默认 NAME",
      "  --max          最大要素数，默认 500",
      "  --out          输出文件，默认打印到 stdout",
      "  --format       application/json | gml",
      "  --print-url    只打印请求 URL，不发起请求",
      "  --help         显示帮助",
      "",
      "图层说明:",
      "  HYDL  单线河流、沟渠、河流结构线",
      "  HYDA  湖泊、水库、双线河流",
      "  HYDP  泉、井等点状水系",
      "",
      "密钥申请: https://console.tianditu.gov.cn/",
      "数据说明: http://lbs.tianditu.gov.cn/data/dataapi.html"
    ].join("\n")
  );
}

function parseArgs(argv) {
  var args = {};
  for (var i = 0; i < argv.length; i++) {
    var token = argv[i];
    if (token === "--help" || token === "-h") {
      args.help = true;
      continue;
    }
    if (token === "--print-url") {
      args.printUrl = true;
      continue;
    }
    if (token.indexOf("--") === 0) {
      var key = token.slice(2);
      var value = argv[i + 1];
      if (value && value.indexOf("--") !== 0) {
        args[key] = value;
        i++;
      } else {
        args[key] = true;
      }
    }
  }
  return args;
}

function requestText(url) {
  return new Promise(function(resolve, reject) {
    var client = url.indexOf("https:") === 0 ? https : http;
    var req = client.get(
      url,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; TiandituRiverGeoJSON/1.0; +https://www.tianditu.gov.cn/)",
          Accept: "application/json,application/xml,text/xml,*/*"
        }
      },
      function(res) {
        var chunks = [];
        res.on("data", function(chunk) {
          chunks.push(chunk);
        });
        res.on("end", function() {
          var body = Buffer.concat(chunks).toString("utf8");
          if (res.statusCode >= 400) {
            reject(
              new Error("HTTP " + res.statusCode + " " + body.slice(0, 300))
            );
            return;
          }
          resolve(body);
        });
      }
    );
    req.on("error", reject);
    req.setTimeout(60000, function() {
      req.destroy(new Error("请求超时"));
    });
  });
}

function tryFormats(options) {
  var formats =
    options.outputFormat === "gml"
      ? [""]
      : lib.JSON_OUTPUT_FORMATS.concat([""]);
  var lastError = null;
  var chain = Promise.resolve();
  var result = null;

  formats.forEach(function(format) {
    chain = chain.then(function() {
      if (result) return;
      var url = lib.buildWfsGetFeatureUrl(
        Object.assign({}, options, { outputFormat: format })
      );
      return requestText(url)
        .then(function(text) {
          result = {
            url: url,
            geojson: lib.convertWfsToGeoJSON(text)
          };
        })
        .catch(function(err) {
          lastError = err;
        });
    });
  });

  return chain.then(function() {
    if (result) return result;
    throw lastError || new Error("所有 outputFormat 均请求失败");
  });
}

function main() {
  var args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return Promise.resolve();
  }

  var tk = args.tk || process.env.TIANDITU_TK;
  var options = {
    tk: tk,
    typeName: (args.layer || "HYDL").toUpperCase(),
    bbox: args.bbox,
    nameLike: args.name,
    nameField: args["name-field"] || "NAME",
    maxFeatures: Number(args.max || 500),
    outputFormat: args.format || "application/json"
  };

  var url = lib.buildWfsGetFeatureUrl(options);
  if (args.printUrl) {
    console.log(url);
    return Promise.resolve();
  }

  return tryFormats(options).then(function(result) {
    var json = JSON.stringify(result.geojson, null, 2);
    if (args.out) {
      var outPath = path.resolve(process.cwd(), args.out);
      fs.writeFileSync(outPath, json, "utf8");
      console.error(
        "已写入 " + outPath + "，要素 " + result.geojson.features.length + " 个"
      );
    } else {
      process.stdout.write(json + "\n");
    }
  });
}

main().catch(function(err) {
  console.error(err.message || err);
  process.exit(1);
});
