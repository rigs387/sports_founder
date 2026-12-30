import geometryFile from "../../../../assets/map/world.json";
import configText from "../../../../content/config.yaml?raw";
import settingsText from "../../../../content/map.yaml?raw";
import { loadFandomLevels } from "../../../content/fandom-levels";
import { loadMapSettings, mapGeometrySchema } from "../../../content/map";

export const mapSettings = loadMapSettings(settingsText);
/** The fandom map's color bands (config `fandomLevels`). */
export const heatBands = loadFandomLevels(configText);
const validationStart = performance.now();
export const geometry = mapGeometrySchema.parse(geometryFile);
performance.measure("map.geometry.validate", { start: validationStart, end: performance.now() });
