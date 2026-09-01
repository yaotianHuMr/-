var assert = require("assert");
var lib = require("../src/utils/tiandituRiverWfs");

function sampleGml() {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs" xmlns:gml="http://www.opengis.net/gml" xmlns:tdt="http://www.tianditu.gov.cn">',
    "  <gml:featureMember>",
    '    <tdt:HYDL gml:id="HYDL.1">',
    "      <tdt:NAME>长江</tdt:NAME>",
    "      <tdt:GB>210101</tdt:GB>",
    "      <tdt:the_geom>",
    '        <gml:MultiLineString srsName="EPSG:4326">',
    "          <gml:lineStringMember>",
    "            <gml:LineString>",
    '              <gml:posList srsDimension="2">114.20 30.55 114.30 30.56 114.40 30.57</gml:posList>',
    "            </gml:LineString>",
    "          </gml:lineStringMember>",
    "        </gml:MultiLineString>",
    "      </tdt:the_geom>",
    "    </tdt:HYDL>",
    "  </gml:featureMember>",
    "  <gml:featureMember>",
    '    <tdt:HYDA fid="HYDA.2">',
    "      <tdt:NAME>东湖</tdt:NAME>",
    "      <tdt:the_geom>",
    "        <gml:Polygon>",
    "          <gml:outerBoundaryIs>",
    "            <gml:LinearRing>",
    "              <gml:coordinates>114.41,30.55 114.45,30.55 114.45,30.58 114.41,30.58 114.41,30.55</gml:coordinates>",
    "            </gml:LinearRing>",
    "          </gml:outerBoundaryIs>",
    "        </gml:Polygon>",
    "      </tdt:the_geom>",
    "    </tdt:HYDA>",
    "  </gml:featureMember>",
    "</wfs:FeatureCollection>"
  ].join("\n");
}

function testUrlBuilder() {
  var url = lib.buildWfsGetFeatureUrl({
    tk: "abc123",
    typeName: "HYDL",
    bbox: "114,30.4,114.8,30.8",
    maxFeatures: 20,
    nameLike: "长江"
  });
  assert.ok(
    url.indexOf("https://gisserver.tianditu.gov.cn/TDTService/wfs?") === 0
  );
  assert.ok(url.indexOf("tk=abc123") !== -1);
  assert.ok(url.indexOf("typeName=HYDL") !== -1);
  assert.ok(url.indexOf("bbox=114%2C30.4%2C114.8%2C30.8") !== -1);
  assert.ok(url.indexOf("FILTER=") !== -1);
  assert.ok(url.indexOf("%E9%95%BF%E6%B1%9F") !== -1);
}

function testRejectEmptyTk() {
  var threw = false;
  try {
    lib.buildWfsGetFeatureUrl({ typeName: "HYDL" });
  } catch (err) {
    threw = true;
    assert.ok(/tk/.test(err.message));
  }
  assert.ok(threw, "缺少 tk 时应抛错");
}

function testGmlConvert() {
  var geojson = lib.convertWfsToGeoJSON(sampleGml());
  assert.equal(geojson.type, "FeatureCollection");
  assert.equal(geojson.features.length, 2);
  assert.equal(geojson.features[0].properties.NAME, "长江");
  assert.equal(geojson.features[0].geometry.type, "LineString");
  assert.deepStrictEqual(geojson.features[0].geometry.coordinates[0], [
    114.2,
    30.55
  ]);
  assert.equal(geojson.features[1].geometry.type, "Polygon");
  assert.equal(geojson.features[1].properties.NAME, "东湖");
}

function testGeoJsonPassthrough() {
  var input = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { NAME: "汉江" },
        geometry: {
          type: "LineString",
          coordinates: [
            [114.1, 30.6],
            [114.2, 30.61]
          ]
        }
      }
    ]
  };
  var geojson = lib.convertWfsToGeoJSON(JSON.stringify(input));
  assert.equal(geojson.features[0].properties.NAME, "汉江");
}

function testException() {
  var xml =
    "<ServiceExceptionReport><ServiceException>tk invalid</ServiceException></ServiceExceptionReport>";
  var threw = false;
  try {
    lib.convertWfsToGeoJSON(xml);
  } catch (err) {
    threw = true;
    assert.ok(/tk invalid/.test(err.message));
  }
  assert.ok(threw);
}

function testWafHtml() {
  var html =
    "<!DOCTYPE html><html><body>您的请求疑似攻击行为！CloudWAF</body></html>";
  var threw = false;
  try {
    lib.convertWfsToGeoJSON(html);
  } catch (err) {
    threw = true;
    assert.ok(/WAF/.test(err.message));
  }
  assert.ok(threw);
}

function testMaskTk() {
  var masked = lib.maskTkInUrl(
    "https://gisserver.tianditu.gov.cn/TDTService/wfs?tk=secret123&typeName=HYDL"
  );
  assert.ok(masked.indexOf("secret123") === -1);
  assert.ok(masked.indexOf("tk=***") !== -1);
}

testUrlBuilder();
testRejectEmptyTk();
testGmlConvert();
testGeoJsonPassthrough();
testException();
testWafHtml();
testMaskTk();
console.log("tianditu river wfs tests passed");
