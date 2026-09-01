/**
 * 天地图数据 API（OGC WFS）水系图层工具。
 * 官方说明：http://lbs.tianditu.gov.cn/data/dataapi.html
 * 服务地址：https://gisserver.tianditu.gov.cn/TDTService/wfs
 */

var WFS_ENDPOINT = "https://gisserver.tianditu.gov.cn/TDTService/wfs";

var RIVER_LAYERS = {
  HYDL: {
    name: "HYDL",
    title: "水系（线）",
    desc: "单线河流、沟渠、河流结构线"
  },
  HYDA: {
    name: "HYDA",
    title: "水系（面）",
    desc: "湖泊、水库、双线河流和沟渠"
  },
  HYDP: {
    name: "HYDP",
    title: "水系（点）",
    desc: "泉、井等"
  }
};

var JSON_OUTPUT_FORMATS = [
  "application/json",
  "json",
  "application/vnd.geo+json"
];

var GEOMETRY_TAGS = {
  the_geom: true,
  geom: true,
  geometry: true,
  shape: true,
  msgeometry: true,
  wkb_geometry: true
};

function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === "";
}

function encodeQuery(params) {
  var keys = Object.keys(params);
  var parts = [];
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    var value = params[key];
    if (isBlank(value)) continue;
    parts.push(
      encodeURIComponent(key) + "=" + encodeURIComponent(String(value))
    );
  }
  return parts.join("&");
}

function parseBbox(input) {
  if (Array.isArray(input)) {
    if (input.length !== 4) {
      throw new Error("bbox 需要 4 个数字：minLng,minLat,maxLng,maxLat");
    }
    return input.map(Number);
  }
  var parts = String(input)
    .split(/[,，\s]+/)
    .filter(function(item) {
      return item !== "";
    });
  if (parts.length !== 4) {
    throw new Error("bbox 格式应为 minLng,minLat,maxLng,maxLat");
  }
  return parts.map(Number);
}

function buildNameFilter(nameLike, nameField) {
  if (isBlank(nameLike)) return "";
  var field = nameField || "NAME";
  var keyword = String(nameLike).trim();
  if (keyword.indexOf("*") === -1) {
    keyword = "*" + keyword + "*";
  }
  return (
    '<Filter xmlns="http://www.opengis.net/ogc">' +
    '<PropertyIsLike wildCard="*" singleChar="#" escapeChar="!">' +
    "<PropertyName>" +
    field +
    "</PropertyName>" +
    "<Literal>" +
    keyword +
    "</Literal>" +
    "</PropertyIsLike>" +
    "</Filter>"
  );
}

/**
 * 构造 WFS GetFeature 请求 URL。
 * @param {Object} options
 * @param {string} options.tk 天地图密钥
 * @param {string} [options.typeName=HYDL]
 * @param {string|number[]} [options.bbox]
 * @param {string} [options.srsName=EPSG:4326]
 * @param {number} [options.maxFeatures=500]
 * @param {string} [options.outputFormat=application/json]
 * @param {string} [options.nameLike]
 * @param {string} [options.nameField=NAME]
 * @param {string} [options.endpoint]
 */
function buildWfsGetFeatureUrl(options) {
  options = options || {};
  if (isBlank(options.tk)) {
    throw new Error(
      "缺少天地图 tk 密钥，请到 https://console.tianditu.gov.cn/ 申请"
    );
  }
  var typeName = options.typeName || "HYDL";
  var params = {
    tk: String(options.tk).trim(),
    service: "WFS",
    version: "1.1.0",
    request: "GetFeature",
    typeName: typeName,
    srsName: options.srsName || "EPSG:4326",
    maxFeatures: options.maxFeatures || 500,
    outputFormat: options.outputFormat || "application/json"
  };
  if (!isBlank(options.bbox)) {
    params.bbox = parseBbox(options.bbox).join(",");
  }
  var filter = buildNameFilter(options.nameLike, options.nameField);
  if (filter) {
    params.FILTER = filter;
  }
  var endpoint = options.endpoint || WFS_ENDPOINT;
  return endpoint + "?" + encodeQuery(params);
}

function stripXmlNamespaces(xml) {
  return String(xml)
    .replace(/<\?xml[^?]*\?>/i, "")
    .replace(/\sxmlns(:[A-Za-z0-9_.-]+)?="[^"]*"/g, "")
    .replace(/<\/?[A-Za-z0-9_.-]+:/g, function(tag) {
      return tag.replace(/[A-Za-z0-9_.-]+:/, "");
    });
}

function decodeXmlText(text) {
  return String(text)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

function parseNumberPairs(raw, pairSep, xySep) {
  var text = String(raw).trim();
  if (!text) return [];
  var pairs;
  if (xySep) {
    pairs = text.split(pairSep).filter(Boolean);
    return pairs.map(function(pair) {
      var xy = pair.split(xySep);
      return [Number(xy[0]), Number(xy[1])];
    });
  }
  var nums = text.split(/[\s,]+/).filter(function(item) {
    return item !== "";
  });
  var coords = [];
  for (var i = 0; i + 1 < nums.length; i += 2) {
    coords.push([Number(nums[i]), Number(nums[i + 1])]);
  }
  return coords;
}

function parsePosList(content) {
  return parseNumberPairs(content);
}

function parseCoordinates(content) {
  var text = String(content).trim();
  if (!text) return [];
  if (text.indexOf(",") !== -1 && /\d+\s+\d+/.test(text.replace(/,/g, " "))) {
    // "x,y x,y"
    return parseNumberPairs(text, /\s+/, ",");
  }
  return parseNumberPairs(text);
}

function firstTagContent(xml, tagName) {
  var re = new RegExp(
    "<" + tagName + "[^>]*>([\\s\\S]*?)</" + tagName + ">",
    "i"
  );
  var match = xml.match(re);
  return match ? match[1] : "";
}

function allTagBlocks(xml, tagName) {
  var re = new RegExp(
    "<" + tagName + "\\b[^>]*>[\\s\\S]*?</" + tagName + ">",
    "gi"
  );
  return xml.match(re) || [];
}

function coordsFromLineXml(xml) {
  var posList = firstTagContent(xml, "posList");
  if (posList) return parsePosList(posList);
  var coordinates = firstTagContent(xml, "coordinates");
  if (coordinates) return parseCoordinates(coordinates);
  var posBlocks = xml.match(/<pos\b[^>]*>[\s\S]*?<\/pos>/gi) || [];
  if (posBlocks.length) {
    var line = [];
    for (var i = 0; i < posBlocks.length; i++) {
      var pair = parsePosList(
        decodeXmlText(firstTagContent(posBlocks[i], "pos"))
      );
      if (pair[0]) line.push(pair[0]);
    }
    return line;
  }
  return [];
}

function ringFromLinearRing(xml) {
  return coordsFromLineXml(xml);
}

function geometryFromXml(xml) {
  if (/<Point\b/i.test(xml)) {
    var pointCoords = coordsFromLineXml(xml);
    if (pointCoords.length) {
      return { type: "Point", coordinates: pointCoords[0] };
    }
  }
  if (/<MultiPolygon\b|<MultiSurface\b/i.test(xml)) {
    var polygons = allTagBlocks(xml, "Polygon");
    if (!polygons.length) polygons = allTagBlocks(xml, "polygonMember");
    var multi = [];
    for (var p = 0; p < polygons.length; p++) {
      var polyGeom = geometryFromXml(polygons[p]);
      if (polyGeom && polyGeom.type === "Polygon")
        multi.push(polyGeom.coordinates);
    }
    if (multi.length) {
      return { type: "MultiPolygon", coordinates: multi };
    }
  }
  if (/<Polygon\b/i.test(xml)) {
    var exterior =
      firstTagContent(xml, "exterior") ||
      firstTagContent(xml, "outerBoundaryIs");
    var outer = ringFromLinearRing(exterior || xml);
    if (outer.length) {
      var rings = [outer];
      var interiors = allTagBlocks(xml, "interior").concat(
        allTagBlocks(xml, "innerBoundaryIs")
      );
      for (var r = 0; r < interiors.length; r++) {
        var hole = ringFromLinearRing(interiors[r]);
        if (hole.length) rings.push(hole);
      }
      return { type: "Polygon", coordinates: rings };
    }
  }
  if (/<MultiLineString\b|<MultiCurve\b/i.test(xml)) {
    var lines = allTagBlocks(xml, "LineString");
    var multiLine = [];
    for (var l = 0; l < lines.length; l++) {
      var lineCoords = coordsFromLineXml(lines[l]);
      if (lineCoords.length) multiLine.push(lineCoords);
    }
    if (multiLine.length === 1) {
      return { type: "LineString", coordinates: multiLine[0] };
    }
    if (multiLine.length > 1) {
      return { type: "MultiLineString", coordinates: multiLine };
    }
  }
  if (/<LineString\b/i.test(xml)) {
    var coords = coordsFromLineXml(xml);
    if (coords.length) {
      return { type: "LineString", coordinates: coords };
    }
  }
  return null;
}

function unwrapRoot(xml) {
  var text = String(xml).trim();
  var match = text.match(/^<([A-Za-z0-9_]+)([^>]*)>([\s\S]*)<\/\1>\s*$/);
  return match ? match[3] : text;
}

function propertiesFromFeatureXml(xml) {
  var props = {};
  var inner = unwrapRoot(xml);
  var re = /<([A-Za-z0-9_]+)(\s[^>]*)?>([\s\S]*?)<\/\1>/g;
  var match;
  while ((match = re.exec(inner))) {
    var tag = match[1];
    if (GEOMETRY_TAGS[tag.toLowerCase()]) continue;
    if (
      /^(Point|LineString|Polygon|MultiLineString|MultiPolygon|MultiCurve|MultiSurface|boundedBy)$/i.test(
        tag
      )
    ) {
      continue;
    }
    var value = match[3];
    if (/<[A-Za-z]/.test(value)) continue;
    props[tag] = decodeXmlText(value);
  }
  var idMatch =
    xml.match(/\b(?:gml:)?id="([^"]+)"/) || xml.match(/\bfid="([^"]+)"/);
  if (idMatch) props.id = idMatch[1];
  return props;
}

function extractFeatureXmlBlocks(xml) {
  var members = allTagBlocks(xml, "featureMember").concat(
    allTagBlocks(xml, "member")
  );
  if (members.length) {
    return members.map(function(block) {
      return unwrapRoot(block);
    });
  }
  var grouped = firstTagContent(xml, "featureMembers");
  if (grouped) {
    return grouped
      .split(/<(?=[A-Za-z0-9_]+[\s>])/)
      .filter(Boolean)
      .map(function(item) {
        return "<" + item;
      });
  }
  return [];
}

function extractExceptionMessage(text) {
  var stripped = stripXmlNamespaces(text);
  var exception =
    firstTagContent(stripped, "ServiceException") ||
    firstTagContent(stripped, "ExceptionText") ||
    firstTagContent(stripped, "Exception");
  if (exception) return decodeXmlText(exception);
  if (/访问被拦截|疑似攻击|CloudWAF/i.test(text)) {
    return "天地图 WAF 拦截了请求。请在本地网络使用有效 tk 重试，或改用 QGIS 连接 WFS。";
  }
  return "";
}

function gmlToGeoJSON(xml) {
  var stripped = stripXmlNamespaces(xml);
  var blocks = extractFeatureXmlBlocks(stripped);
  var features = [];
  for (var i = 0; i < blocks.length; i++) {
    var geom = geometryFromXml(blocks[i]);
    if (!geom) continue;
    features.push({
      type: "Feature",
      properties: propertiesFromFeatureXml(blocks[i]),
      geometry: geom
    });
  }
  return {
    type: "FeatureCollection",
    features: features
  };
}

function looksLikeGeoJSON(value) {
  return (
    value &&
    typeof value === "object" &&
    (value.type === "FeatureCollection" ||
      value.type === "Feature" ||
      (value.features && Array.isArray(value.features)))
  );
}

function normalizeGeoJSON(data) {
  if (data.type === "FeatureCollection") return data;
  if (data.type === "Feature") {
    return { type: "FeatureCollection", features: [data] };
  }
  if (Array.isArray(data.features)) {
    return { type: "FeatureCollection", features: data.features };
  }
  return { type: "FeatureCollection", features: [] };
}

/**
 * 将 WFS 响应（GeoJSON 或 GML）转为 GeoJSON FeatureCollection。
 */
function convertWfsToGeoJSON(text) {
  if (text == null) {
    throw new Error("WFS 响应为空");
  }
  var raw = String(text).trim();
  if (!raw) throw new Error("WFS 响应为空");

  var exception = extractExceptionMessage(raw);
  if (exception && raw.charAt(0) === "<") {
    var looksLikeCollection = /FeatureCollection/i.test(raw);
    if (!looksLikeCollection) {
      throw new Error(exception);
    }
  }
  if (/^<!DOCTYPE html/i.test(raw) || /<html[\s>]/i.test(raw)) {
    throw new Error(
      exception || "天地图返回了网页而不是 WFS 数据，通常是 WAF 拦截或 tk 无效"
    );
  }

  if (raw.charAt(0) === "{" || raw.charAt(0) === "[") {
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw new Error("WFS JSON 解析失败：" + err.message);
    }
    if (parsed && parsed.exception) {
      throw new Error(parsed.exception || "天地图 WFS 返回异常");
    }
    if (looksLikeGeoJSON(parsed)) {
      return normalizeGeoJSON(parsed);
    }
    throw new Error("JSON 响应不是 GeoJSON FeatureCollection");
  }

  if (raw.charAt(0) === "<") {
    var geojson = gmlToGeoJSON(raw);
    if (!geojson.features.length && exception) {
      throw new Error(exception);
    }
    return geojson;
  }

  throw new Error("无法识别的 WFS 响应格式");
}

function emptyFeatureCollection() {
  return { type: "FeatureCollection", features: [] };
}

function maskTkInUrl(url) {
  return String(url).replace(/([?&]tk=)[^&]*/i, "$1***");
}

module.exports = {
  WFS_ENDPOINT: WFS_ENDPOINT,
  RIVER_LAYERS: RIVER_LAYERS,
  JSON_OUTPUT_FORMATS: JSON_OUTPUT_FORMATS,
  buildWfsGetFeatureUrl: buildWfsGetFeatureUrl,
  parseBbox: parseBbox,
  convertWfsToGeoJSON: convertWfsToGeoJSON,
  gmlToGeoJSON: gmlToGeoJSON,
  emptyFeatureCollection: emptyFeatureCollection,
  maskTkInUrl: maskTkInUrl
};
