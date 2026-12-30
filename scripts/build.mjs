import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import buildVersion from "./build-version.mjs";
import cardSource from "./card-source.cjs";
const root = new URL("../", import.meta.url);

const dev = process.argv.includes("--dev");
const final = process.argv.includes("--release");
if (dev && final)
  throw new Error("A build cannot be both development and final release");
const checkFormatting = process.env.CI && process.env.CI !== "false";
execFileSync(
  process.execPath,
  [
    fileURLToPath(new URL("node_modules/prettier/bin/prettier.cjs", root)),
    ...(checkFormatting ? ["--check"] : ["--write", "--list-different"]),
    ".",
  ],
  { cwd: fileURLToPath(root), stdio: "inherit" },
);

const source = cardSource.loadCardSource(fileURLToPath(root));
const panelSource = readFileSync(
  new URL("src/wiser-controls-panel.js", root),
  "utf8",
);
// Shared artwork is owned and served by the Wiser integration.
const deviceImages = {
  Controller: "/wiser/images/devices/controller-1f2289b1e069.png",
  RoomStat: "/wiser/images/devices/room-thermostat-96a0282302ff.png",
  SmartPlug: "/wiser/images/devices/smart-plug-d70ea0a5c8fa.png",
  TemperatureHumiditySensor:
    "/wiser/images/devices/temperature-humidity-e0a65cbbbe69.png",
  iTRV: "/wiser/images/devices/radiator-thermostat-8b46c87057f5.png",
  UnderFloorHeating:
    "/wiser/images/devices/underfloor-heating-294496f73e30.png",
  HeatingActuator: "/wiser/images/devices/heating-actuator-76cee27af6b3.png",
  DimmableLight: "/wiser/images/devices/dimmer-158e00808b07.png",
  OnOffLight: "/wiser/images/devices/power-ad92e028d8ca.png",
  Shutter: "/wiser/images/devices/shutter-d6e8c363b825.png",
  SmokeAlarmDevice: "/wiser/images/devices/smoke-22b35580503d.png",
  WaterLeakageSensor: "/wiser/images/devices/leak-50a4b1483b20.png",
  MotionLightSensor: "/wiser/images/devices/motion-97f49730b2a3.png",
  WindowDoorSensor: "/wiser/images/devices/window-ca6e66633d95.png",
  CFMT: "/wiser/images/devices/cfmt-6e3d9891e456.png",
  PowerTagE: "/wiser/images/devices/powertag-07b451795175.png",
  ButtonPanel: "/wiser/images/devices/button-abf82a54f634.png",
  BoilerInterface: "/wiser/images/devices/boiler-258054e2342d.png",
  EVSE: "/wiser/images/devices/evse-41d09e76a4be.png",
};
const localizeSource = readFileSync(
  new URL("src/localize/localize.js", root),
  "utf8",
);
const translations = Object.fromEntries(
  [
    "da",
    "de",
    "en-GB",
    "en-US",
    "es",
    "fi",
    "fr",
    "hu",
    "nb",
    "nl",
    "pt",
    "sv",
  ].map((language) => [
    language,
    JSON.parse(
      readFileSync(
        new URL(`src/localize/languages/${language}.json`, root),
        "utf8",
      ),
    ),
  ]),
);
const build = buildVersion({
  dev,
  final,
  root: fileURLToPath(root),
  releaseTag: process.env.RELEASE_TAG,
});
const versionToken = "__WISER_CARD_VERSION__";
const translationsToken = "__WISER_ROOMS_TRANSLATIONS__";
const deviceImageToken = (model) =>
  `__WISER_DEVICE_IMAGE_${model.replaceAll(/[^A-Za-z0-9]/g, "_").toUpperCase()}__`;
if (!source.includes(versionToken))
  throw new Error(`Missing ${versionToken} source token`);
if (!localizeSource.includes(translationsToken))
  throw new Error(`Missing ${translationsToken} source token`);
for (const model of Object.keys(deviceImages)) {
  const token = deviceImageToken(model);
  if (!panelSource.includes(token))
    throw new Error(`Missing ${token} source token`);
}
const output = new URL("dist/", root);
mkdirSync(output, { recursive: true });
const localize = localizeSource.replace(
  translationsToken,
  JSON.stringify(translations),
);
const sharedPanelSource = Object.entries(deviceImages).reduce(
  (panel, [model, url]) => {
    return panel.replaceAll(deviceImageToken(model), url);
  },
  panelSource.replaceAll(versionToken, build.version),
);
const body = `${localize}\n${source.replaceAll(versionToken, build.version)}\n${sharedPanelSource}`;
const bundle = `/*! WISER-CARD-VERSION wiser-controls-card ${build.version} */\n${body}`;
const legacyBundle = `/*! WISER-CARD-VERSION wiser-rooms-card ${build.version} */\n${body}`;
writeFileSync(new URL("wiser-controls-card.js", output), bundle);
writeFileSync(new URL("wiser-rooms-card.js", output), legacyBundle);
build.complete(fileURLToPath(output));
console.log(`Built wiser-controls-card ${build.version}`);
console.log(`Dashboard resource: ${build.resourceUrl}`);
