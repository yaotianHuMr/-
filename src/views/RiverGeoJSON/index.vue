<template>
  <div class="river-page">
    <div class="river-page__inner">
      <div class="river-page__header">
        <h1>从天地图获取河流 GeoJSON</h1>
        <p>
          使用天地图数据 API 的 OGC WFS 水系图层。线状河流选
          <strong>HYDL</strong>，双线河/湖泊选 <strong>HYDA</strong>。
        </p>
      </div>

      <el-alert
        title="需要天地图开发者密钥（tk）"
        type="info"
        show-icon
        :closable="false"
        class="mb-16"
      >
        <span>
          到
          <a
            href="https://console.tianditu.gov.cn/"
            target="_blank"
            rel="noopener"
            >天地图控制台</a
          >
          申请服务端或浏览器端密钥，并勾选「数据服务」。全国 1:100
          万水系数据服务地址为
          <code>https://gisserver.tianditu.gov.cn/TDTService/wfs</code>
        </span>
      </el-alert>

      <el-form :model="form" label-width="110px" class="river-form">
        <el-form-item label="天地图 tk">
          <el-input
            v-model="form.tk"
            placeholder="32 位密钥，仅保存在本机浏览器"
            show-password
            clearable
          />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="水系图层">
              <el-select v-model="form.layer" style="width: 100%">
                <el-option
                  v-for="item in layers"
                  :key="item.name"
                  :label="item.name + ' · ' + item.title"
                  :value="item.name"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="最大要素">
              <el-input-number
                v-model="form.maxFeatures"
                :min="1"
                :max="5000"
                :step="50"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="名称过滤">
              <el-input
                v-model="form.nameLike"
                placeholder="可选，如 长江"
                clearable
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="查询范围">
          <el-row :gutter="8">
            <el-col :span="6">
              <el-input v-model="form.minLng" placeholder="最小经度" />
            </el-col>
            <el-col :span="6">
              <el-input v-model="form.minLat" placeholder="最小纬度" />
            </el-col>
            <el-col :span="6">
              <el-input v-model="form.maxLng" placeholder="最大经度" />
            </el-col>
            <el-col :span="6">
              <el-input v-model="form.maxLat" placeholder="最大纬度" />
            </el-col>
          </el-row>
          <div class="hint">
            bbox 采用 WGS84 /
            CGCS2000：minLng,minLat,maxLng,maxLat。范围过大会很慢，建议先裁小范围。
          </div>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="loading" @click="fetchData"
            >请求 WFS 并转为 GeoJSON</el-button
          >
          <el-button @click="copyUrl">复制请求 URL</el-button>
          <el-button @click="loadSample">加载示例数据</el-button>
          <el-button
            type="success"
            :disabled="!geojson.features.length"
            @click="downloadGeoJSON"
            >下载 GeoJSON</el-button
          >
        </el-form-item>
      </el-form>

      <el-alert
        v-if="requestUrl"
        :title="'当前 WFS 请求：' + displayRequestUrl"
        type="success"
        :closable="false"
        class="mb-16 url-alert"
      />
      <el-alert
        v-if="error"
        :title="error"
        type="error"
        show-icon
        :closable="false"
        class="mb-16"
      />

      <el-row :gutter="16">
        <el-col :span="12">
          <div class="panel">
            <div class="panel__title">
              几何预览（{{ geojson.features.length }} 个要素）
            </div>
            <div class="map-wrap">
              <svg
                v-if="svgPaths.length"
                viewBox="0 0 400 280"
                class="map-svg"
                preserveAspectRatio="xMidYMid meet"
              >
                <rect width="400" height="280" fill="#eef6ff" />
                <path
                  v-for="(item, index) in svgPaths"
                  :key="index"
                  :d="item.d"
                  :fill="item.fill"
                  :stroke="item.stroke"
                  :stroke-width="item.width"
                />
              </svg>
              <div v-else class="empty">暂无几何，先请求或加载示例</div>
            </div>
          </div>
        </el-col>
        <el-col :span="12">
          <div class="panel">
            <div class="panel__title">GeoJSON</div>
            <pre class="json-view">{{ prettyJson }}</pre>
          </div>
        </el-col>
      </el-row>

      <div class="howto">
        <h3>三种常用取数方式</h3>
        <ol>
          <li>
            <strong>本页 / 命令行：</strong>填写 tk 与 bbox，直接拿
            GeoJSON。命令行：
            <code
              >TIANDITU_TK=密钥 node scripts/fetch-tianditu-rivers.js --bbox
              114,30.4,114.8,30.8 --layer HYDL --out rivers.geojson</code
            >
          </li>
          <li>
            <strong>QGIS：</strong>图层 → 添加 WFS 图层，URL 填
            <code
              >https://gisserver.tianditu.gov.cn/TDTService/wfs?tk=你的密钥</code
            >
            ，选择 HYDL / HYDA，导出为 GeoJSON。
          </li>
          <li>
            <strong>不要用搜索服务当河网：</strong
            >地名搜索只能返回河流兴趣点，不是河段线。河网几何必须走上面的数据
            API / WFS。
          </li>
        </ol>
      </div>
    </div>
  </div>
</template>

<script>
import { fetchRiverGeoJSON, buildRiverWfsUrl } from "@/api/tianditu";
import riverWfs from "@/utils/tiandituRiverWfs";

var RIVER_LAYERS = riverWfs.RIVER_LAYERS;
var convertWfsToGeoJSON = riverWfs.convertWfsToGeoJSON;
var emptyFeatureCollection = riverWfs.emptyFeatureCollection;
var maskTkInUrl = riverWfs.maskTkInUrl;

var SAMPLE_GML = [
  '<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs" xmlns:gml="http://www.opengis.net/gml">',
  "<gml:featureMember><HYDL><NAME>长江</NAME><the_geom><gml:LineString>",
  "<gml:posList>114.20 30.55 114.30 30.56 114.40 30.57 114.52 30.58</gml:posList>",
  "</gml:LineString></the_geom></HYDL></gml:featureMember>",
  "<gml:featureMember><HYDL><NAME>汉江</NAME><the_geom><gml:LineString>",
  "<gml:posList>114.22 30.62 114.28 30.59 114.36 30.57</gml:posList>",
  "</gml:LineString></the_geom></HYDL></gml:featureMember>",
  "</wfs:FeatureCollection>"
].join("");

export default {
  name: "RiverGeoJSON",
  data: function() {
    return {
      form: {
        tk: window.localStorage.getItem("tianditu_tk") || "",
        layer: "HYDL",
        maxFeatures: 300,
        nameLike: "",
        minLng: "114.05",
        minLat: "30.40",
        maxLng: "114.70",
        maxLat: "30.80"
      },
      layers: [RIVER_LAYERS.HYDL, RIVER_LAYERS.HYDA, RIVER_LAYERS.HYDP],
      loading: false,
      error: "",
      requestUrl: "",
      geojson: emptyFeatureCollection()
    };
  },
  computed: {
    prettyJson: function() {
      return JSON.stringify(this.geojson, null, 2);
    },
    displayRequestUrl: function() {
      return maskTkInUrl(this.requestUrl);
    },
    svgPaths: function() {
      return this.buildSvgPaths(this.geojson);
    },
    proxyEndpoint: function() {
      if (process.env.NODE_ENV === "development") {
        return "/tdt-wfs";
      }
      return "https://gisserver.tianditu.gov.cn/TDTService/wfs";
    }
  },
  watch: {
    "form.tk": function(value) {
      if (value) {
        window.localStorage.setItem("tianditu_tk", value);
      }
    }
  },
  methods: {
    currentOptions: function() {
      return {
        tk: this.form.tk,
        typeName: this.form.layer,
        bbox: [
          this.form.minLng,
          this.form.minLat,
          this.form.maxLng,
          this.form.maxLat
        ],
        maxFeatures: this.form.maxFeatures,
        nameLike: this.form.nameLike,
        endpoint: this.proxyEndpoint
      };
    },
    fetchData: function() {
      var self = this;
      this.error = "";
      try {
        this.requestUrl = buildRiverWfsUrl(this.currentOptions());
      } catch (err) {
        this.error = err.message;
        return;
      }
      this.loading = true;
      fetchRiverGeoJSON(this.currentOptions())
        .then(function(result) {
          self.geojson = result.geojson;
          self.requestUrl = result.url;
          if (!result.geojson.features.length) {
            self.error =
              "请求成功但没有要素。可扩大 bbox、去掉名称过滤，或改用 HYDA。";
          }
        })
        .catch(function(err) {
          var message = err.message || "请求失败";
          if (err.response && err.response.data) {
            try {
              convertWfsToGeoJSON(err.response.data);
            } catch (parseErr) {
              message = parseErr.message;
            }
          }
          self.error = message;
        })
        .finally(function() {
          self.loading = false;
        });
    },
    copyUrl: function() {
      try {
        this.requestUrl = buildRiverWfsUrl(
          Object.assign({}, this.currentOptions(), {
            endpoint: "https://gisserver.tianditu.gov.cn/TDTService/wfs"
          })
        );
      } catch (err) {
        this.error = err.message;
        return;
      }
      var url = this.requestUrl;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(
          function() {},
          function() {
            window.prompt("复制下面的 WFS 地址", url);
          }
        );
      } else {
        window.prompt("复制下面的 WFS 地址", url);
      }
      this.$message.success("已生成完整 WFS 地址，可粘贴到 QGIS 或浏览器");
    },
    loadSample: function() {
      this.error = "";
      this.requestUrl = "（本地示例，未请求天地图）";
      this.geojson = convertWfsToGeoJSON(SAMPLE_GML);
    },
    downloadGeoJSON: function() {
      var blob = new Blob([JSON.stringify(this.geojson, null, 2)], {
        type: "application/geo+json;charset=utf-8"
      });
      var link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = this.form.layer.toLowerCase() + "-rivers.geojson";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    },
    featureBounds: function(geojson) {
      var minX = Infinity;
      var minY = Infinity;
      var maxX = -Infinity;
      var maxY = -Infinity;
      function walk(coords) {
        if (typeof coords[0] === "number") {
          minX = Math.min(minX, coords[0]);
          maxX = Math.max(maxX, coords[0]);
          minY = Math.min(minY, coords[1]);
          maxY = Math.max(maxY, coords[1]);
          return;
        }
        for (var i = 0; i < coords.length; i++) walk(coords[i]);
      }
      var features = geojson.features || [];
      for (var i = 0; i < features.length; i++) {
        if (features[i].geometry && features[i].geometry.coordinates) {
          walk(features[i].geometry.coordinates);
        }
      }
      if (!isFinite(minX)) {
        return null;
      }
      return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
    },
    buildSvgPaths: function(geojson) {
      var bounds = this.featureBounds(geojson);
      if (!bounds) return [];
      var pad = 16;
      var width = 400 - pad * 2;
      var height = 280 - pad * 2;
      var dx = bounds.maxX - bounds.minX || 0.001;
      var dy = bounds.maxY - bounds.minY || 0.001;
      function project(pt) {
        var x = pad + ((pt[0] - bounds.minX) / dx) * width;
        var y = pad + (1 - (pt[1] - bounds.minY) / dy) * height;
        return x.toFixed(1) + " " + y.toFixed(1);
      }
      function linePath(line) {
        if (!line.length) return "";
        var d = "M " + project(line[0]);
        for (var i = 1; i < line.length; i++) d += " L " + project(line[i]);
        return d;
      }
      var paths = [];
      var features = geojson.features || [];
      for (var i = 0; i < features.length; i++) {
        var geom = features[i].geometry;
        if (!geom) continue;
        if (geom.type === "LineString") {
          paths.push({
            d: linePath(geom.coordinates),
            fill: "none",
            stroke: "#1d4ed8",
            width: 2
          });
        } else if (geom.type === "MultiLineString") {
          for (var m = 0; m < geom.coordinates.length; m++) {
            paths.push({
              d: linePath(geom.coordinates[m]),
              fill: "none",
              stroke: "#1d4ed8",
              width: 2
            });
          }
        } else if (geom.type === "Polygon") {
          paths.push({
            d: linePath(geom.coordinates[0]) + " Z",
            fill: "rgba(14,165,233,.35)",
            stroke: "#0369a1",
            width: 1.2
          });
        } else if (geom.type === "MultiPolygon") {
          for (var p = 0; p < geom.coordinates.length; p++) {
            paths.push({
              d: linePath(geom.coordinates[p][0]) + " Z",
              fill: "rgba(14,165,233,.35)",
              stroke: "#0369a1",
              width: 1.2
            });
          }
        } else if (geom.type === "Point") {
          var c = project(geom.coordinates).split(" ");
          paths.push({
            d:
              "M " +
              c[0] +
              " " +
              c[1] +
              " m -3 0 a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0",
            fill: "#b45309",
            stroke: "#92400e",
            width: 1
          });
        }
      }
      return paths;
    }
  }
};
</script>

<style scoped>
.river-page {
  min-height: 100%;
  background: #f4f7fb;
  padding: 24px;
  box-sizing: border-box;
  text-align: left;
}
.river-page__inner {
  max-width: 1100px;
  margin: 0 auto;
  background: #fff;
  border-radius: 8px;
  padding: 24px 28px 32px;
  box-shadow: 0 8px 24px rgba(31, 64, 122, 0.08);
}
.river-page__header h1 {
  margin: 0 0 8px;
  font-size: 24px;
  color: #1e3a8a;
}
.river-page__header p {
  margin: 0 0 16px;
  color: #475569;
}
.mb-16 {
  margin-bottom: 16px;
}
.hint,
.howto {
  color: #64748b;
  font-size: 13px;
  line-height: 1.7;
}
.howto {
  margin-top: 20px;
}
.howto code,
.url-alert {
  word-break: break-all;
}
.panel {
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 12px;
}
.panel__title {
  padding: 8px 12px;
  background: #f8fafc;
  font-weight: 600;
  color: #334155;
}
.map-wrap,
.json-view {
  height: 280px;
}
.map-svg {
  width: 100%;
  height: 280px;
  display: block;
}
.empty {
  height: 280px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
}
.json-view {
  margin: 0;
  padding: 12px;
  overflow: auto;
  font-size: 12px;
  background: #0f172a;
  color: #e2e8f0;
}
</style>
