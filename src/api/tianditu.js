import axios from "axios";
import riverWfs from "@/utils/tiandituRiverWfs";

var buildWfsGetFeatureUrl = riverWfs.buildWfsGetFeatureUrl;
var convertWfsToGeoJSON = riverWfs.convertWfsToGeoJSON;

function wfsClient() {
  return axios.create({
    timeout: 60000,
    responseType: "text",
    transformResponse: [
      function(data) {
        return data;
      }
    ]
  });
}

export function buildRiverWfsUrl(options) {
  return buildWfsGetFeatureUrl(options);
}

export function fetchRiverGeoJSON(options) {
  var url = buildWfsGetFeatureUrl(options);
  return wfsClient()
    .get(url)
    .then(function(res) {
      return {
        url: url,
        geojson: convertWfsToGeoJSON(res.data)
      };
    });
}
