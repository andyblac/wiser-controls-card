const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const { resolve } = require("node:path");
const vm = require("node:vm");
const configuredEntityIds = (card) =>
  Array.from(card.config.entities, (item) =>
    typeof item === "string" ? item : item.entity,
  );

function setup() {
  const translations = {
    heating: "Heating",
    hot_water: "Hot water",
    plugs: "Appliances",
    lights: "Lights",
    shutters: "Shutters",
    panel_title: "Controls",
    panel_menu: "Toggle sidebar",
    panel_hubs: "Wiser hubs",
    panel_view: "Controls view",
    panel_device_types: "Device types",
    panel_device_details: "Device details",
    panel_overview: "Overview",
    panel_devices: "Devices",
    panel_default_view: "Default view",
    panel_back_to_devices: "Back to devices",
    panel_detail_control: "Control",
    panel_detail_heating: "Heating",
    panel_detail_hot_water: "Hot water",
    panel_detail_appliance: "Appliance",
    panel_detail_light: "Light",
    panel_detail_shutter: "Shutter",
    panel_detail_states: "States",
    panel_detail_settings: "Settings",
    panel_detail_identification: "Identification",
    panel_detail_activity: "Activity",
    panel_detail_empty: "No information is available for this device.",
    panel_device_manufacturer: "Manufacturer",
    panel_device_model: "Model",
    panel_device_serial: "Serial number",
    panel_device_software: "Software version",
    panel_device_hardware: "Hardware version",
    panel_identification: "Identification",
    panel_zigbee: "Zigbee",
    panel_positions: "Positions",
    panel_power: "Power",
    panel_schedule: "Schedule",
    panel_parameters: "Parameters",
    panel_modes: "Modes",
    panel_room_settings: "Room settings",
    panel_seasonal_comfort: "Seasonal comfort",
    panel_device_equipment: "Equipment",
    panel_device_reference: "Reference",
    panel_device_firmware: "Firmware",
    panel_product_type: "Product type",
    panel_hub_route: "Hub route",
    panel_zigbee_channel: "Zigbee channel",
    panel_signal_quality: "Signal quality",
    panel_device_reception: "Device reception",
    panel_device_reception_details: "Device reception",
    panel_controller_reception: "Controller reception",
    panel_controller_reception_details: "Controller reception",
    panel_zigbee_route: "Route",
    panel_zigbee_node: "Node ID",
    panel_zigbee_uuid: "UUID",
    panel_settings: "Panel settings",
    panel_settings_for_hub: "{hub} - Panel settings",
    panel_edit_settings: "Edit controls card settings",
    panel_loading: "Loading Wiser controls…",
    panel_cancel: "Cancel",
    panel_save: "Save",
    panel_retry: "Retry",
    panel_editor_error:
      "Unable to open the editor. Close this dialog and try again.",
    panel_save_error:
      "Unable to save settings to Home Assistant. Please try again.",
    panel_load_error: "Unable to load Wiser controls. Please try again.",
    panel_version_error:
      "Wiser Controls needs its matching controls card build. Update the card resource and refresh the browser.",
    panel_yaml_fix: "Fix the YAML errors before saving.",
    panel_feature_yaml_fix: "Fix the feature YAML errors before saving.",
    panel_yaml_load_error: "Unable to load the YAML editor.",
    panel_feature_yaml_load_error: "Unable to load the feature YAML editor.",
    panel_feature_editor_error: "Unable to load the feature editor.",
    panel_yaml_label: "YAML configuration for {hub}",
    panel_preview_label: "Preview for {hub}",
  };
  Object.assign(
    translations,
    Object.fromEntries(
      Object.entries(
        JSON.parse(
          readFileSync(
            resolve(__dirname, "../src/localize/languages/en-US.json"),
            "utf8",
          ),
        ),
      ).filter(([key]) => key.startsWith("panel_comfort_")),
    ),
    {
      on: "On",
      off: "Off",
      unknown: "Unknown",
      unavailable: "Unavailable",
      no_override: "No override",
    },
  );
  const localize = (_hass, key, values = {}) =>
    (translations[key] || key).replace(/\{(\w+)\}/g, (token, name) =>
      String(values[name] ?? token),
    );
  class Element {
    constructor() {
      this.listeners = {};
      this.attributes = {};
      this.children = [];
      this.hidden = false;
      this.dataset = {};
    }
    addEventListener(name, listener) {
      this.listeners[name] = listener;
    }
    setAttribute(name, value = "") {
      this.attributes[name] = String(value);
    }
    removeAttribute(name) {
      delete this.attributes[name];
    }
    toggleAttribute(name, force) {
      if (force) this.setAttribute(name, "");
      else this.removeAttribute(name);
    }
    append(...children) {
      this.children.push(...children);
    }
    replaceChildren(...children) {
      this.children = children;
    }
    setConfig(config) {
      this.config = config;
      this.hassWhenConfigured = this.hass;
    }
    focus() {}
    attachShadow() {
      const main = new Element(),
        elements = new Map();
      elements.set("overview-view", main);
      const viewButtons = ["overview", "devices"].map((view) => {
        const button = new Element();
        button.dataset = { view };
        return button;
      });
      this.shadowRoot = {
        innerHTML: "",
        querySelector: (selector) => (selector === "main" ? main : null),
        querySelectorAll: (selector) =>
          selector === ".view-button" ? viewButtons : [],
        getElementById: (id) => {
          if (!elements.has(id)) elements.set(id, new Element());
          return elements.get(id);
        },
      };
    }
  }
  class Card extends Element {
    static panelApiVersion = 1;
    static orderConfig(config) {
      const legacy = {
        room_columns: "device_columns",
        mobile_room_columns: "mobile_device_columns",
        room_types: "device_types",
        room_order: "device_order",
        room_configuration: "device_configuration",
        room_options: "device_options",
      };
      config = { ...config };
      for (const [oldKey, newKey] of Object.entries(legacy)) {
        if (!Object.hasOwn(config, newKey) && Object.hasOwn(config, oldKey))
          config[newKey] = config[oldKey];
        delete config[oldKey];
      }
      if (config.type === "custom:wiser-rooms-card")
        config.type = "custom:wiser-controls-card";
      const order = [
        "type",
        "title",
        "device_columns",
        "mobile_device_columns",
        "hubs",
        "device_types",
      ];
      return Object.fromEntries([
        ...order
          .filter((key) => Object.hasOwn(config, key))
          .map((key) => [key, config[key]]),
        ...Object.keys(config)
          .filter((key) => !order.includes(key))
          .map((key) => [key, config[key]]),
      ]);
    }
    static async getConfigElement() {
      return new Element();
    }
  }
  class Feature extends Element {
    static async getConfigElement() {
      return new Element();
    }
  }
  const registry = new Map([
    ["wiser-controls-card", Card],
    ["ha-yaml-editor", Element],
    ["wiser-test-feature", Feature],
  ]);
  const media = {
    matches: false,
    listeners: {},
    addEventListener(name, listener) {
      this.listeners[name] = listener;
    },
    removeEventListener(name, listener) {
      if (this.listeners[name] === listener) delete this.listeners[name];
    },
  };
  const sessionValues = new Map();
  const sessionStorage = {
    getItem: (key) => sessionValues.get(key),
    setItem: (key, value) => sessionValues.set(key, String(value)),
  };
  const frames = [];
  const diagnostics = [];
  const createElement = (name) => {
    const element = name === "wiser-controls-card" ? new Card() : new Element();
    element.localName = name;
    return element;
  };
  const context = vm.createContext({
    HTMLElement: Element,
    window: {
      WiserRoomsLocalize: { localize },
      loadCardHelpers: async () => ({
        createCardElement: (config) => {
          const card = createElement("hui-card");
          card.setConfig(config);
          return card;
        },
      }),
      matchMedia: () => media,
      requestAnimationFrame: (callback) => {
        frames.push(callback);
        return frames.length;
      },
      cancelAnimationFrame() {},
      sessionStorage,
    },
    setTimeout,
    clearTimeout,
    CustomEvent: class {
      constructor(type, options) {
        Object.assign(this, { type }, options);
      }
    },
    customElements: {
      get: (key) => registry.get(key),
      define: (key, value) => registry.set(key, value),
    },
    document: { createElement },
    console: { error: (...args) => diagnostics.push(args) },
  });
  const languages = Object.fromEntries(
    readdirSync(resolve(__dirname, "../src/localize/languages"))
      .filter((file) => file.endsWith(".json"))
      .map((file) => [
        file.slice(0, -5),
        JSON.parse(
          readFileSync(
            resolve(__dirname, "../src/localize/languages", file),
            "utf8",
          ),
        ),
      ]),
  );
  vm.runInContext(
    readFileSync(
      resolve(__dirname, "../src/localize/localize.js"),
      "utf8",
    ).replace("__WISER_ROOMS_TRANSLATIONS__", JSON.stringify(languages)),
    context,
  );
  vm.runInContext(
    readFileSync(resolve(__dirname, "../src/wiser-controls-panel.js"), "utf8"),
    context,
  );
  const panel = new (registry.get("wiser-controls-panel"))();
  const nativeNames = {
    respect_seasonal_comfort: "Respect seasonal comfort",
    respect_summer_comfort: "Respect summer comfort",
    room_temperature_name: "Temperature reference room",
    room_with_temperature_sensor: "Temperature reference room",
    use_average_temperature: "Use average temperature",
    covering_type: "Covering type",
    facade: "Facade",
    seasonal_target_lift: "Seasonal target position",
    summer_comfort_lift: "Summer target position",
    summer_comfort_tilt: "Summer target tilt",
    seasonal_derogation_utc_timestamp: "Manual override until",
  };
  panel._testNativeFormatters = {
    localize: (key) =>
      ({
        "ui.panel.config.devices.caption": "Devices",
        "ui.panel.config.helpers.types.schedule": "Schedule",
        "ui.card.alarm_control_panel.modes_label": "Modes",
        "ui.dialogs.entity_registry.editor.device_classes.binary_sensor.power":
          "Power",
        "panel.home": "Overview",
        "ui.panel.config.developer-tools.tabs.states.title": "States",
        "ui.dialogs.entity_registry.settings": "Settings",
        "ui.dialogs.more_info_control.logbook": "Activity",
      })[key] || "",
    formatEntityAttributeName: (_state, key) =>
      nativeNames[key] ||
      key
        .replaceAll("_", " ")
        .replace(/\bid\b/g, "ID")
        .replace(/^./, (c) => c.toUpperCase()),
    formatEntityAttributeValue: (_state, key, value) => {
      if (key === "facade")
        return (
          {
            E: "East",
            e: "East",
            East: "East",
            east: "East",
            NE: "North-east",
            ne: "North-east",
            "South West": "South-west",
            south_west: "South-west",
            Unknown: "Unknown",
            unknown: "Unknown",
          }[value] || String(value)
        );
      if (key === "covering_type")
        return (
          {
            window: "Window",
            door: "Door",
            Window: "Window",
            Door: "Door",
            unknown: "Unknown",
            Unknown: "Unknown",
          }[value] || String(value)
        );
      return String(value);
    },
    formatEntityState: (state) =>
      ({ unknown: "Unknown", unavailable: "Unavailable" })[state.state] ||
      state.state,
  };
  panel._testWindow = context.window;
  panel._testDiagnostics = diagnostics;
  panel._testMedia = media;
  panel._testFrames = frames;
  panel._testCreatePanel = () => {
    const replacement = new (registry.get("wiser-controls-panel"))();
    replacement._testMedia = media;
    replacement._testFrames = frames;
    replacement._testWindow = context.window;
    replacement.connectedCallback();
    return replacement;
  };
  panel.connectedCallback();
  return panel;
}

test("rooms panel creates one filtered card per hub", () => {
  const panel = setup();
  const hass = { user: { is_admin: true } };
  Object.assign(hass, panel._testNativeFormatters);
  panel.hass = hass;
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Downstairs", "Upstairs"],
      hub_ids: { Downstairs: "entry-a", Upstairs: "entry-b" },
      card_configs: { Upstairs: { device_columns: 3 } },
    },
  };
  const cards = panel.shadowRoot.querySelector("main").children;
  assert.equal(cards.length, 2);
  assert.deepEqual(Array.from(cards[0].config.hubs), ["entry-a"]);
  assert.equal(cards[0].config._panel_hide_title, true);
  assert.equal(cards[0].config._panel_card_click, true);
  assert.deepEqual(Array.from(cards[1].config.hubs), ["entry-b"]);
  assert.equal(cards[1].config.device_columns, 3);
  assert.equal(cards[0].hass, hass);
  assert.equal(cards[0].hassWhenConfigured, hass);
});

test("controls panel exposes Overview and Devices views with a configurable default", async () => {
  const panel = setup(),
    calls = [];
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    callWS: async (message) => calls.push(message),
  };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: { Home: { default_view: "devices" } },
    },
  };

  assert.equal(panel._activeView, "devices");
  assert.equal(
    panel.shadowRoot.getElementById("view-title").textContent,
    "Devices",
  );
  assert.equal(panel.shadowRoot.getElementById("overview-view").hidden, true);
  assert.equal(panel.shadowRoot.getElementById("devices-view").hidden, false);
  assert.equal(panel._cards[0].config.default_view, undefined);
  assert.match(
    readFileSync(resolve(__dirname, "../src/wiser-controls-panel.js"), "utf8"),
    /\.device-tab\s*\{[^}]*font-size:\s*17px/s,
  );
  assert.match(
    readFileSync(resolve(__dirname, "../src/wiser-controls-panel.js"), "utf8"),
    /\.detail-column\s*\{[^}]*min-width:\s*0;[^}]*overflow:\s*hidden/s,
  );

  const buttons = panel.shadowRoot.querySelectorAll(".view-button");
  buttons[0].listeners.click();
  assert.equal(panel._activeView, "overview");
  assert.equal(buttons[0].attributes["aria-pressed"], "true");
  assert.equal(buttons[1].attributes["aria-pressed"], "false");

  await panel._openEditor();
  const entry = panel._editorEntries[0];
  assert.equal(entry.defaultView.value, "devices");
  entry.defaultView.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: "overview" },
  });
  await panel._saveEditor();
  assert.equal(calls[0].configs.Home.default_view, "overview");
  assert.equal(calls[0].configs.Home._panel_hide_title, undefined);
  assert.equal(calls[0].configs.Home._panel_card_click, undefined);
});

test("Devices tabs render and save independent settings per device type", async () => {
  const panel = setup(),
    calls = [];
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    callWS: async (message) => calls.push(message),
  };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: {
        Home: {
          default_view: "devices",
          device_columns: 5,
          admin_only_header_controls: true,
          header_button_style: "icon_only",
          device_view_configs: {
            heating: { device_columns: 2 },
            plugs: {
              device_columns: 3,
              admin_only_header_controls: false,
              header_button_style: "icon_text",
            },
          },
        },
      },
    },
  };

  assert.deepEqual(Array.from(panel._deviceCards[0].config.device_types), [
    "heating",
  ]);
  assert.equal(panel._deviceCards[0].config.device_columns, 2);
  assert.equal(panel._deviceCards[0].config.admin_only_header_controls, true);
  assert.equal(panel._deviceCards[0].config.header_button_style, "icon_only");
  panel._selectDeviceType("plugs");
  assert.deepEqual(Array.from(panel._deviceCards[0].config.device_types), [
    "plugs",
  ]);
  assert.equal(panel._deviceCards[0].config.device_columns, 3);
  assert.equal(panel._deviceCards[0].config.header_button_style, "icon_only");

  await panel._openEditor();
  const entry = panel._editorEntries[0];
  assert.equal(entry.editor.hideDeviceTypes, true);
  assert.equal(entry.editor.hideVisibilityControl, true);
  assert.equal(entry.editor.hideHeaderControlSettings, true);
  assert.deepEqual(Array.from(panel._drafts.Home.device_types), ["plugs"]);
  entry.columns.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { device_columns: 4 } },
  });
  await panel._saveEditor();

  const saved = calls[0].configs.Home;
  assert.equal(saved.device_columns, 5);
  assert.equal(saved.device_view_configs.heating.device_columns, 2);
  assert.equal(saved.device_view_configs.plugs.device_columns, 4);
  assert.deepEqual(Array.from(saved.device_view_configs.plugs.device_types), [
    "plugs",
  ]);
  assert.equal(saved.device_view_configs.plugs._panel_hide_title, undefined);
  assert.equal(saved.device_view_configs.plugs._panel_card_click, undefined);
  assert.equal(panel._activeView, "devices");
  assert.equal(panel._activeDeviceType, "plugs");

  const replacement = panel._testCreatePanel();
  replacement.hass = panel._hass;
  replacement.panel = { config: panel._config };
  assert.equal(replacement._activeView, "devices");
  assert.equal(replacement._activeDeviceType, "plugs");
  assert.equal(
    replacement.shadowRoot.getElementById("overview-view").hidden,
    true,
  );
  assert.equal(
    replacement.shadowRoot.getElementById("devices-view").hidden,
    false,
  );
});

test("clicking a device opens registry-backed control, states, settings, identification, and activity tabs", async () => {
  const panel = setup();
  const states = {
    "switch.socket": {
      entity_id: "switch.socket",
      state: "on",
      attributes: {
        friendly_name: "Wiser Kitchen plug",
        product_identifier: "NHPB/PLUG/1",
        product_type: "SmartPlug",
        product_model: "SmartPlug",
        serial_number: "ABC123",
        firmware: "1.2.3",
      },
    },
    "sensor.socket_power": {
      entity_id: "sensor.socket_power",
      state: "12",
      attributes: { friendly_name: "Power" },
    },
    "binary_sensor.socket_controllable": {
      entity_id: "binary_sensor.socket_controllable",
      state: "on",
      attributes: { friendly_name: "Controllable" },
    },
    "select.socket_mode": {
      entity_id: "select.socket_mode",
      state: "auto",
      attributes: { friendly_name: "Wiser Smart Plug Mode" },
    },
    "sensor.socket_signal": {
      entity_id: "sensor.socket_signal",
      state: "good",
      attributes: {
        friendly_name: "Signal",
        zigbee_channel: 20,
        displayed_signal_strength: "VeryGood",
        node_id: 31,
        device_reception_percent: 90,
        device_reception_RSSI: -50,
        device_reception_LQI: 100,
        controller_reception_percent: 100,
        controller_reception_RSSI: -45,
        controller_reception_LQI: 110,
        hub_route: "direct",
        uuid: "00ABC",
      },
    },
    "sensor.kitchen_temperature": {
      entity_id: "sensor.kitchen_temperature",
      state: "20",
      attributes: {
        friendly_name: "Kitchen temperature",
        device_class: "temperature",
      },
    },
    "switch.kitchen_seasonal_comfort": {
      entity_id: "switch.kitchen_seasonal_comfort",
      state: "on",
      attributes: { friendly_name: "Seasonal comfort" },
    },
    "sensor.lounge_temperature": {
      entity_id: "sensor.lounge_temperature",
      state: "19",
      attributes: { friendly_name: "Lounge temperature" },
    },
    "update.kitchen_light_firmware": {
      entity_id: "update.kitchen_light_firmware",
      state: "on",
      attributes: { friendly_name: "Kitchen light firmware" },
    },
  };
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    states,
    entities: {
      "switch.socket": {
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "sensor.socket_power": {
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "binary_sensor.socket_controllable": {
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "select.socket_mode": {
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "config",
      },
      "sensor.socket_signal": {
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "diagnostic",
      },
      "sensor.kitchen_temperature": {
        device_id: "device-b",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "switch.kitchen_seasonal_comfort": {
        device_id: "device-b",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "config",
      },
      "sensor.lounge_temperature": {
        device_id: "device-c",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "update.kitchen_light_firmware": {
        device_id: "device-d",
        platform: "mqtt",
        entity_category: "config",
      },
    },
    devices: {
      "device-a": {
        area_id: "kitchen",
        config_entries: ["entry-a"],
        manufacturer: "Drayton Wiser",
        model: "Smart Plug",
        name: "Wiser Smart Plug",
        serial_number: "ABC123",
        sw_version: "1.2.3",
      },
      "device-b": {
        area_id: "kitchen",
        config_entries: ["entry-a"],
        manufacturer: "Drayton Wiser",
        model: "Room",
      },
      "device-c": {
        area_id: "lounge",
        config_entries: ["entry-a"],
        manufacturer: "Drayton Wiser",
        model: "Room Sensor",
      },
      "device-d": {
        area_id: "kitchen",
        config_entries: ["mqtt-a"],
        manufacturer: "Other",
        model: "Light",
      },
    },
    formatEntityName: (state) => state.attributes.friendly_name,
    callWS: async () => [],
  };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: { Home: { default_view: "devices" } },
    },
  };

  await panel._openDeviceDetail("switch.socket");
  assert.equal(
    panel.shadowRoot.getElementById("view-title").textContent,
    "Kitchen plug",
  );
  assert.equal(panel.shadowRoot.getElementById("devices-view").hidden, true);
  assert.equal(panel.shadowRoot.getElementById("device-detail").hidden, false);
  assert.equal(panel.shadowRoot.getElementById("detail-tabs").hidden, false);
  assert.deepEqual(
    Array.from(panel._detailTabs).map((tab) => tab.textContent),
    ["Appliance", "States", "Settings", "Identification", "Activity"],
  );
  assert.deepEqual(Array.from(panel._detailCards[0].config.entities), [
    "switch.socket",
  ]);
  assert.equal(
    panel._deviceCardConfig("Home", "plugs")._panel_card_click,
    true,
  );
  assert.equal(panel._detailCards[0].config._panel_card_click, false);
  const summary =
    panel.shadowRoot.getElementById("device-detail").children[0].children[0];
  assert.equal(summary.children.length, 2);
  assert.equal(summary.children[0].localName, "img");
  assert.equal(summary.children[0].src, "__WISER_DEVICE_IMAGE_SMARTPLUG__");
  assert.equal(summary.children[1].localName, "ha-state-icon");
  assert.equal(summary.children[1].hidden, true);
  summary.children[0].listeners.error();
  assert.equal(summary.children[0].hidden, true);
  assert.equal(summary.children[1].hidden, false);

  states["switch.socket"].attributes.entity_picture =
    "/api/image/serve/custom-plug";
  const configuredSummary = panel._detailSummary(
    "switch.socket",
    panel._hass.devices["device-a"],
  );
  assert.equal(
    configuredSummary.children[0].src,
    "/api/image/serve/custom-plug",
  );
  delete states["switch.socket"].attributes.entity_picture;
  const imageModels = {
    Controller: "CONTROLLER",
    RoomStat: "ROOMSTAT",
    SmartPlug: "SMARTPLUG",
    TemperatureHumiditySensor: "TEMPERATUREHUMIDITYSENSOR",
    iTRV: "ITRV",
    UnderFloorHeating: "UNDERFLOORHEATING",
    HeatingActuator: "HEATINGACTUATOR",
    DimmableLight: "DIMMABLELIGHT",
    OnOffLight: "ONOFFLIGHT",
    LoadControl: "ONOFFLIGHT",
    Shutter: "SHUTTER",
    SmokeAlarmDevice: "SMOKEALARMDEVICE",
    WaterLeakageSensor: "WATERLEAKAGESENSOR",
    MotionLightSensor: "MOTIONLIGHTSENSOR",
    WindowDoorSensor: "WINDOWDOORSENSOR",
    CFMT: "CFMT",
    PowerTagE: "POWERTAGE",
    ButtonPanel: "BUTTONPANEL",
    BoilerInterface: "BOILERINTERFACE",
    EVSE: "EVSE",
  };
  for (const [model, token] of Object.entries(imageModels)) {
    assert.equal(
      panel._detailProductImage({ attributes: {} }, { model }),
      `__WISER_DEVICE_IMAGE_${token}__`,
    );
  }
  assert.equal(
    panel._detailProductImage({ attributes: {} }, { model: "Smart Plug" }),
    "__WISER_DEVICE_IMAGE_SMARTPLUG__",
  );
  for (const model of ["Schneider Charge", "EVSCKT/OUTLET/1", "EVH5A22N2S"]) {
    assert.equal(
      panel._detailProductImage({ attributes: {} }, { model }),
      "__WISER_DEVICE_IMAGE_EVSE__",
    );
  }
  assert.equal(
    panel._detailProductImage({ attributes: {} }, { model: "CCTFR6311G2" }),
    "__WISER_DEVICE_IMAGE_CONTROLLER__",
  );

  await panel._selectDetailTab("states");
  assert.equal(panel._detailCards[0].config.type, "entities");
  assert.deepEqual(configuredEntityIds(panel._detailCards[0]), [
    "binary_sensor.socket_controllable",
  ]);
  assert.deepEqual(configuredEntityIds(panel._detailCards[1]), [
    "sensor.socket_power",
  ]);
  const plugStatus = panel.shadowRoot.getElementById("device-detail");
  assert.equal(
    plugStatus.children[0].className,
    "detail-columns three-column status",
  );
  assert.equal(
    plugStatus.children[0].children[0].children[0].textContent,
    "States",
  );
  assert.equal(
    plugStatus.children[0].children[1].children[0].textContent,
    "Modes",
  );
  assert.equal(
    plugStatus.children[0].children[2].children[0].textContent,
    "Schedule",
  );
  assert.equal(
    plugStatus.children[0].children[2].children[2].textContent,
    "Power",
  );

  await panel._selectDetailTab("settings");
  assert.deepEqual(configuredEntityIds(panel._detailCards[0]), [
    "select.socket_mode",
  ]);
  assert.equal(panel._detailCards.length, 1);
  const plugSettings = panel.shadowRoot.getElementById("device-detail");
  assert.equal(
    plugSettings.children[0].children[0].children[0].textContent,
    "Parameters",
  );
  assert.equal(
    plugSettings.children[0].children[1].children[0].textContent,
    "Settings",
  );
  assert.equal(
    plugSettings.children[0].children[1].children[1].textContent,
    "Smart Plug",
  );
  assert.equal(panel._detailCards[0].config.entities[0].name, "Mode");

  await panel._selectDetailTab("identification");
  const identification = panel.shadowRoot.getElementById("device-detail");
  const identityRows = identification.children[0].children[0].children[1];
  const zigbeeRows = identification.children[0].children[1].children[1];
  assert.equal(
    identityRows.children[0].children[1].children[0].textContent,
    "Equipment = NHPB/PLUG/1",
  );
  assert.equal(
    identityRows.children[0].children[1].children[1].textContent,
    "Product type = SmartPlug",
  );
  assert.equal(
    identityRows.children[1].children[1].children[0].textContent,
    "Reference = SmartPlug",
  );
  assert.equal(
    zigbeeRows.children[0].children[1].children[0].textContent,
    "Zigbee channel = 20",
  );
  assert.equal(
    zigbeeRows.children[2].children[1].children[0].textContent,
    "Device reception = 90",
  );
  assert.equal(
    zigbeeRows.children[2].children[1].children[1].textContent,
    "Device reception = -50 RSSI · 100 LQI",
  );
  assert.equal(panel._detailCards.length, 0);

  await panel._selectDetailTab("activity");
  assert.equal(panel._detailCards[0].config.type, "logbook");
  assert.deepEqual(Array.from(panel._detailCards[0].config.entities), [
    "switch.socket",
    "sensor.socket_power",
    "binary_sensor.socket_controllable",
    "select.socket_mode",
  ]);
  assert.equal(panel._detailCards[0].config.hours_to_show, 24);

  panel._closeDeviceDetail();
  assert.equal(panel.shadowRoot.getElementById("devices-view").hidden, false);
  assert.equal(panel.shadowRoot.getElementById("device-detail").hidden, true);

  await panel._openDeviceDetail("switch.socket");
  assert.ok(panel.shadowRoot.getElementById("device-detail").children.length);
  panel._selectView("overview");
  assert.equal(
    panel.shadowRoot.getElementById("overview-view").listeners[
      "hass-more-info"
    ],
    undefined,
  );
  assert.equal(panel._activeView, "overview");
  assert.equal(panel.shadowRoot.getElementById("device-detail").hidden, true);
  assert.equal(
    panel.shadowRoot.getElementById("device-detail").children.length,
    0,
  );
  assert.equal(panel.shadowRoot.getElementById("overview-view").hidden, false);
  assert.match(
    readFileSync(resolve(__dirname, "../src/wiser-controls-panel.js"), "utf8"),
    /#view-navigation\[hidden\],[\s\S]*?#device-detail\[hidden\][\s\S]*?display:\s*none/,
  );
});

test("late startup registry data refreshes open states and settings tabs without a state change", async () => {
  for (const tabName of ["states", "settings"]) {
    const panel = setup();
    const primary = {
      entity_id: "switch.socket",
      state: "on",
      attributes: { friendly_name: "Socket" },
    };
    const registryEntries = [
      {
        entity_id: "switch.socket",
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      {
        entity_id: "binary_sensor.socket_controllable",
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      {
        entity_id: "select.socket_mode",
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "config",
      },
    ];
    let entityRegistryCalls = 0;
    panel.hass = {
      ...panel._testNativeFormatters,
      user: { is_admin: true },
      states: {
        "switch.socket": primary,
        "binary_sensor.socket_controllable": {
          entity_id: "binary_sensor.socket_controllable",
          state: "on",
          attributes: { friendly_name: "Controllable" },
        },
        "select.socket_mode": {
          entity_id: "select.socket_mode",
          state: "auto",
          attributes: { friendly_name: "Mode" },
        },
      },
      entities: {},
      devices: {},
      formatEntityName: (state) => state.attributes.friendly_name,
      callWS: async (message) =>
        message.type === "config/entity_registry/list"
          ? ++entityRegistryCalls === 1
            ? []
            : registryEntries
          : message.type === "config/device_registry/list"
            ? [
                {
                  id: "device-a",
                  config_entries: ["entry-a"],
                  model: "Smart Plug",
                },
              ]
            : [],
    };
    panel.panel = {
      config: {
        panel_id: `startup-${tabName}`,
        hubs: ["Home"],
        hub_ids: { Home: "entry-a" },
        card_configs: { Home: { default_view: "devices" } },
      },
    };

    await panel._openDeviceDetail("switch.socket");
    await panel._selectDetailTab(tabName);
    assert.equal(panel._detailCards.length, 0);
    assert.equal(panel._detailNeedsHydration, true);

    await new Promise((resolve) => setTimeout(resolve, 350));

    assert.equal(panel._detailNeedsHydration, false);
    assert.equal(entityRegistryCalls, 2);
    assert.equal(panel._detailCards.length, 1);
    assert.deepEqual(configuredEntityIds(panel._detailCards[0]), [
      tabName === "states"
        ? "binary_sensor.socket_controllable"
        : "select.socket_mode",
    ]);
  }
});

test("states and settings render when Home Assistant card helpers are unavailable", async () => {
  const panel = setup();
  delete panel._testWindow.loadCardHelpers;
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    states: {
      "switch.socket": {
        entity_id: "switch.socket",
        state: "on",
        attributes: { friendly_name: "Socket" },
      },
      "sensor.socket_power": {
        entity_id: "sensor.socket_power",
        state: "12",
        attributes: { friendly_name: "Power" },
      },
      "select.socket_mode": {
        entity_id: "select.socket_mode",
        state: "auto",
        attributes: { friendly_name: "Mode", options: ["auto", "manual"] },
      },
    },
    entities: {
      "switch.socket": {
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "sensor.socket_power": {
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "select.socket_mode": {
        device_id: "device-a",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "config",
      },
    },
    devices: {
      "device-a": {
        id: "device-a",
        config_entries: ["entry-a"],
        model: "Smart Plug",
      },
    },
    formatEntityName: (state) => state.attributes.friendly_name,
    callWS: async () => [],
    callService: async () => {},
  };
  panel.panel = {
    config: {
      panel_id: "no-card-helpers",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: { Home: { default_view: "devices" } },
    },
  };
  await panel._openDeviceDetail("switch.socket");

  await panel._selectDetailTab("states");
  assert.equal(panel._detailCards.length, 1);
  assert.equal(panel._detailCards[0].className, "detail-entity-card");
  assert.deepEqual(configuredEntityIds(panel._detailCards[0]), [
    "sensor.socket_power",
  ]);

  await panel._selectDetailTab("settings");
  assert.equal(panel._detailCards.length, 1);
  assert.equal(panel._detailCards[0].className, "detail-entity-card");
  assert.deepEqual(configuredEntityIds(panel._detailCards[0]), [
    "select.socket_mode",
  ]);
  assert.equal(
    panel._detailCards[0].children[0].children[2].localName,
    "select",
  );

  await panel._selectDetailTab("activity");
  assert.equal(panel._detailCards.length, 0);
  assert.equal(
    panel.shadowRoot.getElementById("device-detail").children[0].className,
    "detail-empty",
  );
});

test("climate details include the room climate, thermostat and every iTRV", async () => {
  const panel = setup();
  const states = {
    "climate.kitchen": {
      entity_id: "climate.kitchen",
      state: "heat",
      attributes: {
        name: "Kitchen",
        schedule_id: 2,
        schedule_name: "Kitchen",
        is_heating: false,
        heating_rate: 1200,
        percentage_demand: 0,
        current_humidity: 78,
        heating_type: "Unknown",
        number_of_heating_actuators: 0,
        target_temperature_origin: "FromSchedule",
        control_direction: "Heat",
        heating_supported: true,
        cooling_supported: false,
      },
    },
    "sensor.kitchen_temperature": {
      entity_id: "sensor.kitchen_temperature",
      state: "20",
      attributes: { friendly_name: "Kitchen temperature" },
    },
    "switch.kitchen_passive": {
      entity_id: "switch.kitchen_passive",
      state: "off",
      attributes: { friendly_name: "Kitchen passive mode" },
    },
    "sensor.thermostat_temperature": {
      entity_id: "sensor.thermostat_temperature",
      state: "20.1",
      attributes: {
        friendly_name: "Thermostat temperature",
        device_class: "temperature",
      },
    },
    "sensor.thermostat_battery": {
      entity_id: "sensor.thermostat_battery",
      state: "90",
      attributes: {
        friendly_name: "Thermostat battery",
        device_class: "battery",
      },
    },
    "switch.thermostat_lock": {
      entity_id: "switch.thermostat_lock",
      state: "off",
      attributes: { friendly_name: "Wiser Thermostat lock" },
    },
    "sensor.thermostat_signal": {
      entity_id: "sensor.thermostat_signal",
      state: "VeryGood",
      attributes: {
        zigbee_channel: 20,
        displayed_signal_strength: "VeryGood",
        product_identifier: "NHPB/ROOMSTAT/1",
        product_type: "RoomStat",
        product_model: "RoomStat",
        serial_number: "STAT1",
        firmware: "1.0",
        hub_route: "direct",
      },
    },
    "sensor.itrv_temperature": {
      entity_id: "sensor.itrv_temperature",
      state: "19.8",
      attributes: {
        friendly_name: "iTRV temperature",
        device_class: "temperature",
      },
    },
    "sensor.itrv_battery": {
      entity_id: "sensor.itrv_battery",
      state: "80",
      attributes: { friendly_name: "iTRV battery", device_class: "battery" },
    },
    "switch.itrv_lock": {
      entity_id: "switch.itrv_lock",
      state: "off",
      attributes: { friendly_name: "iTRV lock" },
    },
    "sensor.itrv_signal": {
      entity_id: "sensor.itrv_signal",
      state: "Good",
      attributes: {
        zigbee_channel: 20,
        displayed_signal_strength: "Good",
        product_identifier: "NHPB/ITRV/1",
        product_type: "iTRV",
        product_model: "iTRV",
        serial_number: "TRV1",
        firmware: "2.0",
        hub_route: "direct",
      },
    },
    "sensor.other_temperature": {
      entity_id: "sensor.other_temperature",
      state: "18",
      attributes: { friendly_name: "Other temperature" },
    },
  };
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    states,
    entities: {
      "climate.kitchen": {
        device_id: "room",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "sensor.kitchen_temperature": {
        device_id: "room",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "switch.kitchen_passive": {
        device_id: "room",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "config",
      },
      "sensor.thermostat_temperature": {
        device_id: "stat",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "sensor.thermostat_battery": {
        device_id: "stat",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "switch.thermostat_lock": {
        device_id: "stat",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "config",
      },
      "sensor.thermostat_signal": {
        device_id: "stat",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "diagnostic",
      },
      "sensor.itrv_temperature": {
        device_id: "itrv",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "sensor.itrv_battery": {
        device_id: "itrv",
        config_entry_id: "entry-a",
        platform: "wiser",
      },
      "switch.itrv_lock": {
        device_id: "itrv",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "config",
      },
      "sensor.itrv_signal": {
        device_id: "itrv",
        config_entry_id: "entry-a",
        platform: "wiser",
        entity_category: "diagnostic",
      },
      "sensor.other_temperature": {
        device_id: "other",
        config_entry_id: "mqtt",
        platform: "mqtt",
      },
    },
    devices: {
      room: {
        area_id: "kitchen",
        config_entries: ["entry-a"],
        model: "Room",
        name: "Kitchen",
      },
      stat: {
        area_id: "kitchen",
        config_entries: ["entry-a"],
        model: "RoomStat",
        name: "Wiser Thermostat",
      },
      itrv: {
        area_id: "kitchen",
        config_entries: ["entry-a"],
        model: "iTRV",
        name: "Wiser iTRV",
      },
      other: {
        area_id: "kitchen",
        config_entries: ["mqtt"],
        model: "Sensor",
        name: "Other",
      },
    },
    formatEntityName: (state) =>
      state.attributes.friendly_name || state.attributes.name,
    callWS: async () => [],
  };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: { Home: { default_view: "devices" } },
    },
  };

  await panel._openDeviceDetail("climate.kitchen");
  assert.deepEqual(Array.from(panel._detailCards[0].config.entities), [
    "climate.kitchen",
  ]);
  assert.equal(panel._detailCards.length, 1);
  const climateSummary =
    panel.shadowRoot.getElementById("device-detail").children[0].children[0];
  assert.equal(
    climateSummary.children[0].src,
    "__WISER_DEVICE_IMAGE_ROOMSTAT__",
  );
  assert.equal(climateSummary.children[0].alt, "RoomStat");
  assert.equal(
    panel._climateProductDevice({
      physicalDevices: [
        { model: "iTRV" },
        { model: "TemperatureHumiditySensor" },
      ],
    }).model,
    "TemperatureHumiditySensor",
  );
  assert.equal(
    panel._climateProductDevice({ physicalDevices: [{ model: "iTRV" }] }).model,
    "iTRV",
  );

  await panel._selectDetailTab("states");
  assert.deepEqual(configuredEntityIds(panel._detailCards[0]), [
    "sensor.kitchen_temperature",
  ]);
  assert.deepEqual(configuredEntityIds(panel._detailCards[1]), [
    "sensor.thermostat_temperature",
    "sensor.thermostat_battery",
  ]);
  assert.deepEqual(configuredEntityIds(panel._detailCards[2]), [
    "sensor.itrv_temperature",
    "sensor.itrv_battery",
  ]);
  const statusDetail = panel.shadowRoot.getElementById("device-detail");
  assert.equal(
    statusDetail.children[0].className,
    "detail-columns three-column status",
  );
  assert.equal(
    statusDetail.children[0].children[0].children[0].textContent,
    "States",
  );
  assert.equal(
    statusDetail.children[0].children[1].children[0].textContent,
    "Devices",
  );
  assert.equal(
    statusDetail.children[0].children[1].children[1].textContent,
    "Kitchen",
  );
  assert.equal(
    statusDetail.children[0].children[1].children[3].textContent,
    "Thermostat",
  );
  assert.equal(
    statusDetail.children[0].children[1].children[5].textContent,
    "iTRV",
  );
  assert.equal(
    statusDetail.children[0].children[2].children[0].textContent,
    "Schedule",
  );
  const scheduleRows =
    statusDetail.children[0].children[2].children[1].children[0];
  assert.equal(scheduleRows.children[0].children[1].textContent, "Schedule ID");
  assert.equal(scheduleRows.children[0].children[2].textContent, "2");
  assert.equal(
    scheduleRows.children[1].children[1].textContent,
    "Schedule name",
  );
  assert.equal(scheduleRows.children[1].children[2].textContent, "Kitchen");

  await panel._selectDetailTab("settings");
  assert.deepEqual(configuredEntityIds(panel._detailCards[0]), [
    "switch.thermostat_lock",
  ]);
  assert.equal(panel._detailCards[0].config.entities[0].name, "Lock");
  assert.deepEqual(configuredEntityIds(panel._detailCards[1]), [
    "switch.itrv_lock",
  ]);
  assert.equal(panel._detailCards[1].config.entities[0].name, "Lock");
  assert.deepEqual(configuredEntityIds(panel._detailCards[2]), [
    "switch.kitchen_passive",
  ]);
  const settingsDetail = panel.shadowRoot.getElementById("device-detail");
  assert.equal(
    settingsDetail.children[0].className,
    "detail-columns three-column settings",
  );
  assert.equal(settingsDetail.children[0].children.length, 3);
  assert.equal(
    settingsDetail.children[0].children[0].children[0].textContent,
    "Parameters",
  );
  assert.equal(
    settingsDetail.children[0].children[0].className,
    "detail-column",
  );
  assert.equal(
    settingsDetail.children[0].children[1].children[0].textContent,
    "Settings",
  );
  assert.equal(
    settingsDetail.children[0].children[1].children[1].textContent,
    "Thermostat",
  );
  assert.equal(
    settingsDetail.children[0].children[1].children[3].textContent,
    "iTRV",
  );
  assert.equal(
    settingsDetail.children[0].children[2].children[0].textContent,
    "Seasonal comfort",
  );

  await panel._selectDetailTab("identification");
  const detail = panel.shadowRoot.getElementById("device-detail");
  const identityList = detail.children[0].children[0].children[1];
  const zigbeeList = detail.children[0].children[1].children[1];
  assert.equal(identityList.children[0].textContent, "Thermostat");
  assert.equal(identityList.children[4].textContent, "iTRV");
  assert.equal(zigbeeList.children[0].textContent, "Thermostat");
  assert.equal(zigbeeList.children[3].textContent, "iTRV");

  await panel._selectDetailTab("activity");
  assert.deepEqual(Array.from(panel._detailCards[0].config.entities), [
    "climate.kitchen",
    "sensor.kitchen_temperature",
    "switch.kitchen_passive",
    "sensor.thermostat_temperature",
    "sensor.thermostat_battery",
    "switch.thermostat_lock",
    "sensor.itrv_temperature",
    "sensor.itrv_battery",
    "switch.itrv_lock",
  ]);
});

test("controls panel migrates legacy room settings before rendering", () => {
  const panel = setup();
  panel.hass = { ...panel._testNativeFormatters, user: { is_admin: true } };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: {
        Home: {
          room_columns: 4,
          mobile_room_columns: 2,
          room_types: ["heating"],
        },
      },
    },
  };
  const config = panel._storedCardConfig("Home");
  assert.equal(config.type, "custom:wiser-controls-card");
  assert.equal(config.device_columns, 4);
  assert.equal(config.mobile_device_columns, 2);
  assert.deepEqual(Array.from(config.device_types), ["heating"]);
  assert.equal(config.room_columns, undefined);
});

test("controls panel ignores stale room options while preserving valid settings", () => {
  const panel = setup();
  panel.hass = { ...panel._testNativeFormatters, user: { is_admin: true } };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: {
        Home: {
          room_options: {
            "sensor.removed_battery": { color: "red" },
            "light.kitchen": { color: "green" },
            "light.invalid": null,
          },
        },
      },
    },
  };
  const config = panel._storedCardConfig("Home");
  assert.deepEqual(Object.keys(config.device_options), ["light.kitchen"]);
  assert.equal(config.device_options["light.kitchen"].color, "green");
});

test("controls panel ignores malformed options in saved device views", () => {
  const panel = setup();
  panel.hass = { ...panel._testNativeFormatters, user: { is_admin: true } };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: {
        Home: {
          device_view_configs: { lights: { device_options: null } },
        },
      },
    },
  };
  const config = panel._storedDeviceCardConfig("Home", "lights");
  assert.equal(config.device_options, undefined);
});

test("rooms panel defaults mobile layouts to one device per row", () => {
  const panel = setup();
  panel._testMedia.matches = true;
  panel.hass = { ...panel._testNativeFormatters, user: { is_admin: true } };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: { Home: { device_columns: 5 } },
    },
  };
  const card = panel.shadowRoot.querySelector("main").children[0];
  assert.equal(card.config.device_columns, 1);
  assert.equal(card.config.mobile_device_columns, undefined);
});

test("controls panel preserves mobile scroll across Home Assistant updates", () => {
  const panel = setup();
  panel.hass = { ...panel._testNativeFormatters, user: { is_admin: true } };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: {},
    },
  };
  const card = panel.shadowRoot.querySelector("main").children[0];
  Object.defineProperty(card, "hass", {
    set() {
      panel.scrollTop = 0;
    },
  });
  panel.scrollTop = 420;
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    states: {},
  };
  assert.equal(panel.scrollTop, 420);
  panel.scrollTop = 0;
  panel._testFrames.at(-1)();
  assert.equal(panel.scrollTop, 420);
});

test("rooms panel reapplies the mobile default when startup misses the media change", async () => {
  const panel = setup();
  panel.hass = { ...panel._testNativeFormatters, user: { is_admin: true } };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: { Home: { device_columns: 5 } },
    },
  };
  const card = panel.shadowRoot.querySelector("main").children[0];
  assert.equal(card.config.device_columns, 5);

  panel._testMedia.matches = true;
  panel.connectedCallback();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(card.config.device_columns, 1);
});

test("rooms panel removes obsolete room_type and releases its media listener", async () => {
  const panel = setup();
  panel.hass = { ...panel._testNativeFormatters, user: { is_admin: true } };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: { Home: { room_type: "all" } },
    },
  };
  assert.equal(
    panel.shadowRoot.querySelector("main").children[0].config.room_type,
    undefined,
  );
  await panel._openEditor();
  assert.equal(panel._drafts.Home.room_type, undefined);
  assert.equal(typeof panel._testMedia.listeners.change, "function");
  panel.disconnectedCallback();
  assert.equal(panel._testMedia.listeners.change, undefined);
});

test("rooms panel editor saves settings through the integration", async () => {
  const panel = setup(),
    calls = [];
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    callWS: async (message) => calls.push(message),
  };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: {},
    },
  };
  await panel._openEditor();
  assert.equal(panel._editors[0].hideHubSelector, true);
  assert.equal(panel._editors[0].hideTitle, true);
  assert.equal(panel._editors[0].hideRoomColumns, true);
  assert.equal(panel._previews.length, 1);
  assert.equal(panel._previews[0].hass, panel._hass);
  assert.equal(panel._previews[0].attributes["editor-preview"], "");
  panel._editorEntries[0].columns.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { device_columns: 4 } },
  });
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(panel._previews[0].config.device_columns, 4);
  assert.deepEqual(Array.from(panel._previews[0].config.hubs), ["entry-a"]);
  await panel._saveEditor();
  assert.equal(calls[0].type, "wiser/panel/configure");
  assert.equal(calls[0].panel_id, "registry-panel");
  assert.deepEqual(Array.from(calls[0].configs.Home.hubs), ["entry-a"]);
  assert.equal(calls[0].configs.Home.device_columns, 4);
});

test("panel settings edit only the hub selected by the panel tabs", async () => {
  const panel = setup();
  panel.hass = { ...panel._testNativeFormatters, user: { is_admin: true } };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Downstairs", "Upstairs"],
      hub_ids: { Downstairs: "entry-a", Upstairs: "entry-b" },
      card_configs: {
        Downstairs: { device_columns: 5 },
        Upstairs: { device_columns: 2 },
      },
    },
  };
  panel._activeHub = "Upstairs";
  await panel._openEditor();
  assert.equal(panel._editorEntries.length, 1);
  const dialog = panel.shadowRoot.getElementById("editor-dialog");
  assert.equal(dialog.heading, "Upstairs - Panel settings");
  assert.equal(dialog.headerTitle, "Upstairs - Panel settings");
  assert.equal(dialog.attributes["header-title"], "Upstairs - Panel settings");
  panel._localizeControls();
  assert.equal(dialog.heading, "Upstairs - Panel settings");
  assert.equal(dialog.headerTitle, "Upstairs - Panel settings");
  assert.equal(dialog.attributes["header-title"], "Upstairs - Panel settings");
  const [upstairs] = panel._editorEntries;
  assert.equal(upstairs.hub, "Upstairs");
  assert.equal(upstairs.section.hidden, false);
  assert.equal(upstairs.hubTabs, undefined);
  assert.equal(upstairs.columns.data.device_columns, 2);
  assert.equal(upstairs.section.attributes["aria-label"], "Upstairs");
  assert.equal(upstairs.section.attributes["aria-labelledby"], undefined);
});

test("saving panel settings preserves the selected hub tab", async () => {
  const panel = setup();
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    callWS: async () => {},
  };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Downstairs", "Upstairs"],
      hub_ids: { Downstairs: "entry-a", Upstairs: "entry-b" },
      card_configs: {
        Downstairs: { device_columns: 5 },
        Upstairs: { device_columns: 2 },
      },
    },
  };
  panel._selectHub("Upstairs");
  await panel._openEditor();
  panel._editorEntries[0].columns.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { device_columns: 3 } },
  });
  await panel._saveEditor();
  assert.equal(panel._activeHub, "Upstairs");
  assert.equal(panel._cards[0].hidden, true);
  assert.equal(panel._cards[1].hidden, false);
  assert.equal(panel._tabs[1].attributes["aria-selected"], "true");

  const replacement = panel._testCreatePanel();
  replacement.hass = panel._hass;
  replacement.panel = { config: panel._config };
  assert.equal(replacement._activeHub, "Upstairs");
  assert.equal(replacement._cards[0].hidden, true);
  assert.equal(replacement._cards[1].hidden, false);
});

test("rooms panel uses separate desktop and mobile column counts", async () => {
  const panel = setup();
  panel.hass = { ...panel._testNativeFormatters, user: { is_admin: true } };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: { Home: { device_columns: 4, mobile_device_columns: 2 } },
    },
  };
  const card = panel.shadowRoot.querySelector("main").children[0];
  assert.equal(card.config.device_columns, 4);
  assert.equal(card.config.mobile_device_columns, undefined);

  panel._testMedia.matches = true;
  panel._testMedia.listeners.change();
  assert.equal(card.config.device_columns, 2);
  assert.equal(card.config.mobile_device_columns, undefined);

  panel._testMedia.matches = false;
  panel._testMedia.listeners.change();
  await panel._openEditor();
  const entry = panel._editorEntries[0];
  assert.equal(entry.columns.data.device_columns, 4);
  assert.equal(entry.columns.data.mobile_device_columns, undefined);
  assert.equal(entry.columns.schema[0].name, "device_columns");

  panel._testMedia.matches = true;
  panel._testMedia.listeners.change();
  assert.equal(entry.columns.data.device_columns, undefined);
  assert.equal(entry.columns.data.mobile_device_columns, 2);
  assert.equal(entry.columns.schema[0].name, "mobile_device_columns");
  entry.columns.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { mobile_device_columns: 1 } },
  });
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(panel._drafts.Home.device_columns, 4);
  assert.equal(panel._drafts.Home.mobile_device_columns, 1);
  assert.equal(entry.preview.config.device_columns, 1);
  assert.equal(entry.preview.config.mobile_device_columns, undefined);
});

test("rooms panel editor switches between visual and YAML modes", async () => {
  const panel = setup();
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    localize: (key) =>
      key.endsWith("show_code_editor")
        ? "Show code editor"
        : "Show visual editor",
  };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: {},
    },
  };
  await panel._openEditor();

  await panel._toggleEditorMode();
  const entry = panel._editorEntries[0];
  const yaml = entry.yaml.children[0];
  assert.equal(entry.visual.hidden, true);
  assert.equal(entry.yaml.hidden, false);
  assert.equal(yaml.defaultValue.type, "custom:wiser-controls-card");
  assert.deepEqual(Object.keys(yaml.defaultValue).slice(0, 4), [
    "type",
    "title",
    "mobile_device_columns",
    "hubs",
  ]);
  assert.equal(yaml.defaultValue._panel_hide_title, undefined);

  yaml.listeners["value-changed"]({
    stopPropagation() {},
    detail: { isValid: true, value: { device_columns: 2, hubs: ["wrong"] } },
  });
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(panel._drafts.Home.device_columns, 2);
  assert.deepEqual(Array.from(panel._drafts.Home.hubs), ["entry-a"]);
  assert.equal(panel._previews[0].config.device_columns, 2);

  yaml.listeners["value-changed"]({
    stopPropagation() {},
    detail: { isValid: false },
  });
  assert.equal(panel.shadowRoot.getElementById("save").disabled, true);

  await panel._toggleEditorMode();
  assert.equal(entry.visual.hidden, false);
  assert.equal(entry.yaml.hidden, true);
  assert.equal(entry.editor.config.device_columns, 2);
  assert.equal(panel.shadowRoot.getElementById("save").disabled, false);
});

test("controls panel opens and saves feature detail editors", async () => {
  const panel = setup();
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    localize: (key) =>
      key.endsWith(".back")
        ? "Back"
        : key.endsWith(".feature")
          ? "Feature"
          : "",
  };
  panel.panel = {
    config: {
      panel_id: "registry-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: {},
    },
  };
  await panel._openEditor();
  const entry = panel._editorEntries[0];
  let saved;
  entry.editor.listeners["edit-sub-element"]({
    stopPropagation() {},
    detail: {
      type: "feature",
      config: { type: "custom:wiser-test-feature", state_content: ["state"] },
      context: { entity_id: "climate.lounge" },
      saveConfig: (config) => {
        saved = config;
      },
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(entry.columns.hidden, true);
  assert.equal(entry.editor.hidden, true);
  assert.equal(entry.featureDetail.hidden, false);
  const featureEditor = entry.featureState.featureEditor;
  assert.equal(featureEditor.hass, panel._hass);
  assert.equal(featureEditor.context.entity_id, "climate.lounge");
  assert.equal(featureEditor.config.type, "custom:wiser-test-feature");
  featureEditor.listeners["config-changed"]({
    stopPropagation() {},
    detail: {
      config: {
        type: "custom:wiser-test-feature",
        state_content: ["temperature"],
      },
    },
  });
  assert.deepEqual(saved.state_content, ["temperature"]);
  entry.featureState.mode.listeners.click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(entry.featureState.visual.hidden, true);
  assert.equal(entry.featureState.code.hidden, false);
  assert.equal(
    entry.featureState.yaml.defaultValue.type,
    "custom:wiser-test-feature",
  );
  entry.featureState.yaml.listeners["value-changed"]({
    stopPropagation() {},
    detail: {
      isValid: true,
      config: undefined,
      value: {
        type: "custom:wiser-test-feature",
        state_content: ["current_temperature"],
      },
    },
  });
  assert.deepEqual(saved.state_content, ["current_temperature"]);
  entry.featureState.mode.listeners.click();
  assert.equal(entry.featureState.visual.hidden, false);
  assert.equal(entry.featureState.code.hidden, true);
  featureEditor.listeners["config-changed"]({
    stopPropagation() {},
    detail: {
      config: {
        type: "custom:wiser-test-feature",
        state_content: ["temperature"],
      },
    },
  });
  entry.featureState.mode.listeners.click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(entry.featureState.yaml.defaultValue.state_content, [
    "temperature",
  ]);
  entry.featureDetail.children[0].children[0].listeners.click();
  assert.equal(entry.featureDetail.hidden, true);
  assert.equal(entry.columns.hidden, false);
  assert.equal(entry.editor.hidden, false);
});

function shutterDetailFixture() {
  const panel = setup();
  const state = (entity_id, state, attributes = {}) => ({
    entity_id,
    state,
    attributes,
  });
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    language: "en-GB",
    config: { time_zone: "Europe/London" },
    states: {
      "cover.living": state("cover.living", "open", {
        friendly_name: "Living room shutter",
        product_type: "Shutter",
        lift_position: 75,
        schedule_id: 3,
      }),
      "switch.wrong_hub": state("switch.wrong_hub", "on", {
        respect_seasonal_comfort: true,
        room_temperature_name: "Wrong hub",
        facade: "West",
      }),
      "switch.disabled": state("switch.disabled", "on", {
        respect_seasonal_comfort: true,
        room_temperature_name: "Disabled",
      }),
      "switch.renamed_seasonal": state("switch.renamed_seasonal", "on", {
        respect_seasonal_comfort: false,
        room_with_temperature_sensor: 7,
        room_temperature_name: "Lounge",
        use_average_temperature: false,
        covering_type: "Door",
        facade: "East",
        seasonal_target_lift: 0,
        seasonal_derogation_utc_timestamp: 0,
      }),
      "switch.renamed_summer": state("switch.renamed_summer", "off", {
        summer_comfort_lift: 50,
        summer_comfort_tilt: 0,
      }),
      "switch.other_device": state("switch.other_device", "on", {
        respect_seasonal_comfort: true,
        room_temperature_name: "Other shutter",
      }),
    },
    entities: {
      "cover.living": {
        platform: "wiser",
        config_entry_id: "entry-a",
        device_id: "shutter-a",
      },
      "switch.wrong_hub": {
        platform: "wiser",
        config_entry_id: "entry-b",
        device_id: "shutter-a",
        translation_key: "respect_seasonal_comfort",
        entity_category: "config",
      },
      "switch.disabled": {
        platform: "wiser",
        config_entry_id: "entry-a",
        device_id: "shutter-a",
        translation_key: "respect_seasonal_comfort",
        disabled_by: "user",
      },
      "switch.renamed_seasonal": {
        platform: "wiser",
        config_entry_id: "entry-a",
        device_id: "shutter-a",
        translation_key: "respect_seasonal_comfort",
        entity_category: "config",
      },
      "switch.renamed_summer": {
        platform: "wiser",
        config_entry_id: "entry-a",
        device_id: "shutter-a",
        translation_key: "respect_summer_comfort",
        entity_category: "config",
      },
      "switch.other_device": {
        platform: "wiser",
        config_entry_id: "entry-a",
        device_id: "shutter-b",
        translation_key: "respect_seasonal_comfort",
        entity_category: "config",
      },
    },
    devices: {
      "shutter-a": {
        area_id: "living",
        config_entries: ["entry-a"],
        model: "Shutter",
        name: "Living room shutter",
      },
      "shutter-b": {
        area_id: "living",
        config_entries: ["entry-a"],
        model: "Shutter",
        name: "Other shutter",
      },
    },
    formatEntityName: (state) =>
      state.attributes.friendly_name || state.entity_id,
    callWS: async () => [],
    callService: async () => {
      throw Error("Read-only details must not call services");
    },
  };
  panel.panel = {
    config: {
      panel_id: "shutters-panel",
      hubs: ["Home"],
      hub_ids: { Home: "entry-a" },
      card_configs: { Home: { default_view: "devices" } },
    },
  };
  return panel;
}

function comfortSection(panel) {
  const find = (node) => {
    if (
      node?.className === "detail-identification-section" &&
      node.children?.[0]?.textContent === "Seasonal comfort"
    )
      return node;
    for (const child of node?.children || []) {
      const found = find(child);
      if (found) return found;
    }
  };
  return find(panel.shadowRoot.getElementById("device-detail"));
}

function comfortRows(panel) {
  const section = comfortSection(panel);
  return section
    ? Object.fromEntries(
        section.children[1].children.map((row) => [
          row.children[1].textContent,
          row.children[2].textContent,
        ]),
      )
    : {};
}

test("shutter States reads seasonal comfort from same-device switches after entity renaming", async () => {
  const panel = shutterDetailFixture();
  await panel._openDeviceDetail("cover.living");
  await panel._selectDetailTab("states");
  assert.deepEqual(comfortRows(panel), {
    "Respect seasonal comfort": "true",
    "Respect summer comfort": "false",
    "Temperature reference room": "Lounge",
    "Use average temperature": "false",
    "Covering type": "Door",
    Facade: "East",
    "Seasonal target position": "0 %",
    "Summer target position": "50 %",
    "Summer target tilt": "0 %",
    "Manual override until": "No override",
  });
  const detail = panel.shadowRoot.getElementById("device-detail");
  assert.equal(
    detail.children[0].className,
    "detail-columns three-column status",
  );
  assert.equal(detail.children[0].children.length, 3);
  assert.deepEqual(
    Array.from(
      panel._positionAttributeKeys({
        lift_position: 75,
        seasonal_target_lift: 0,
        summer_comfort_lift: 50,
      }),
    ),
    ["lift_position"],
  );
  await panel._selectDetailTab("settings");
  const ids = panel._detailCards.flatMap((card) => configuredEntityIds(card));
  assert.ok(ids.includes("switch.renamed_seasonal"));
  assert.ok(ids.includes("switch.renamed_summer"));
});

test("shutter comfort accepts older cover attributes and omits empty sections", async () => {
  const panel = shutterDetailFixture();
  for (const id of Object.keys(panel._hass.entities))
    if (id.startsWith("switch.")) delete panel._hass.entities[id];
  panel._hass.states["cover.living"].attributes = {
    respect_seasonal_comfort: false,
    room_with_temperature_sensor: 0,
    covering_type: "Window",
    seasonal_target_lift: 0,
  };
  await panel._openDeviceDetail("cover.living");
  await panel._selectDetailTab("states");
  assert.deepEqual(comfortRows(panel), {
    "Respect seasonal comfort": "false",
    "Temperature reference room": "Not assigned",
    "Covering type": "Window",
    "Seasonal target position": "0 %",
  });
  panel._hass.states["cover.living"].attributes = {};
  await panel._renderDeviceDetail();
  assert.equal(comfortSection(panel), undefined);
});

test("unavailable shutter comfort switches do not expose stale attributes", async () => {
  const panel = shutterDetailFixture();
  panel._hass.states["switch.renamed_seasonal"].state = "unavailable";
  await panel._openDeviceDetail("cover.living");
  await panel._selectDetailTab("states");
  const rows = comfortRows(panel);
  assert.equal(rows["Respect seasonal comfort"], "Unavailable");
  assert.equal(rows["Temperature reference room"], undefined);
  assert.equal(rows["Facade"], undefined);
  assert.equal(rows["Summer target position"], "50 %");
});

test("shutter comfort falls back to reported attributes without registry translation keys", async () => {
  const panel = shutterDetailFixture();
  delete panel._hass.entities["switch.renamed_seasonal"].translation_key;
  await panel._openDeviceDetail("cover.living");
  await panel._selectDetailTab("states");
  assert.equal(comfortRows(panel)["Temperature reference room"], "Lounge");
});

test("shutter override timestamps use HA timezone and handle inactive or invalid values", () => {
  const panel = shutterDetailFixture();
  panel._hass.config.time_zone = "Asia/Tokyo";
  const timestamp = Date.UTC(2099, 0, 1, 0, 30) / 1000;
  assert.match(panel._shutterComfortOverrideUntil(timestamp), /09:30/);
  assert.equal(
    panel._shutterComfortOverrideUntil(timestamp),
    panel._shutterComfortOverrideUntil(timestamp * 1000),
  );
  for (const value of [false, 0, "0", Date.UTC(2000, 0, 1) / 1000])
    assert.equal(panel._shutterComfortOverrideUntil(value), "No override");
  for (const value of [true, "invalid", Infinity, NaN, -1, 1e20])
    assert.equal(panel._shutterComfortOverrideUntil(value), undefined);
});

test("shutter comfort refreshes from related switches without a cover state change", async () => {
  const panel = shutterDetailFixture();
  await panel._openDeviceDetail("cover.living");
  await panel._selectDetailTab("states");
  const cover = panel._hass.states["cover.living"];
  panel.hass = {
    ...panel._testNativeFormatters,
    ...panel._hass,
    states: {
      ...panel._hass.states,
      "switch.renamed_seasonal": {
        ...panel._hass.states["switch.renamed_seasonal"],
        state: "off",
        attributes: {
          seasonal_target_lift: 40,
          room_temperature_name: "Kitchen",
        },
      },
    },
  };
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(panel._hass.states["cover.living"], cover);
  assert.equal(comfortRows(panel)["Respect seasonal comfort"], "false");
  assert.equal(comfortRows(panel)["Temperature reference room"], "Kitchen");
  assert.equal(comfortRows(panel)["Seasonal target position"], "40 %");
});

test("shutter comfort appears when its registry entry arrives after opening States", async () => {
  const panel = shutterDetailFixture();
  const entities = panel._hass.entities;
  const sources = Object.fromEntries(
    Object.entries(entities).filter(([id]) => id.startsWith("switch.")),
  );
  panel._hass.entities = { "cover.living": entities["cover.living"] };
  await panel._openDeviceDetail("cover.living");
  await panel._selectDetailTab("states");
  assert.equal(comfortSection(panel), undefined);
  panel.hass = {
    ...panel._testNativeFormatters,
    ...panel._hass,
    entities: { ...panel._hass.entities, ...sources },
  };
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(comfortRows(panel)["Temperature reference room"], "Lounge");
});

test("shutter facade directions are translated and custom facade names are retained", async () => {
  const panel = shutterDetailFixture();
  await panel._openDeviceDetail("cover.living");
  await panel._selectDetailTab("states");
  for (const [value, expected] of [
    ["NE", "North-east"],
    ["South West", "South-west"],
    ["Garden wall", "Garden wall"],
    ["Unknown", "Unknown"],
  ]) {
    panel._hass.states["switch.renamed_seasonal"].attributes.facade = value;
    await panel._renderDeviceDetail();
    assert.equal(comfortRows(panel)["Facade"], expected);
  }
});

test("detail attributes delegate names and values to HA with their original entity", () => {
  const panel = setup();
  const state = {
    entity_id: "cover.living",
    state: "closed",
    attributes: { is_closed: true, control_source: "from_seasonal_comfort" },
  };
  const calls = [];
  panel._hass = {
    locale: { language: "fr" },
    states: { [state.entity_id]: state },
    formatEntityAttributeName: (source, key) => {
      assert.equal(source, state);
      calls.push(["name", key]);
      return `HA name: ${key}`;
    },
    formatEntityAttributeValue: (source, key, value) => {
      assert.equal(source, state);
      calls.push(["value", key, value]);
      return `HA value: ${key}`;
    },
  };
  const rows = panel._detailAttributeRows(
    state.attributes,
    Object.keys(state.attributes),
  );
  assert.equal(rows[0][1], "HA name: is_closed");
  assert.equal(rows[0][2], "HA value: is_closed");
  assert.equal(calls.filter((call) => call[0] === "value")[0][2], true);
});

test("native entity translation resources load once per language and retry failed loads", async () => {
  const panel = setup();
  const calls = [];
  panel._hass = {
    locale: { language: "fr" },
    loadBackendTranslation: async (...args) => calls.push(args),
  };
  await panel._ensureEntityTranslations();
  await panel._ensureEntityTranslations();
  assert.equal(calls.length, 2);
  assert.equal(calls[0][0], "entity_component");
  assert.ok(calls[0][1].includes("binary_sensor"));
  assert.equal(calls[1][0], "entity");
  panel._hass.locale.language = "de";
  await panel._ensureEntityTranslations();
  assert.equal(calls.length, 4);
  let attempts = 0;
  panel._hass = {
    locale: { language: "nl" },
    loadBackendTranslation: async () => {
      attempts++;
      throw Error("offline");
    },
  };
  await panel._ensureEntityTranslations();
  await panel._ensureEntityTranslations();
  assert.equal(attempts, 4);
});

test("device detail native cards use translated defaults from full registry entries", async () => {
  const panel = setup();
  let reads = 0;
  const entry = {
    entity_id: "sensor.battery",
    platform: "wiser",
    original_name: "Battery",
    name: null,
  };
  panel._hass = {
    language: "fr",
    entities: { "sensor.battery": { platform: "wiser", name: "Battery" } },
    states: {
      "sensor.battery": {
        entity_id: "sensor.battery",
        state: "90",
        attributes: { friendly_name: "Battery", device_class: "battery" },
      },
    },
    localize: (key) =>
      key === "component.sensor.entity_component.battery.name"
        ? "Batterie"
        : "",
    callWS: async () => {
      reads++;
      return [entry];
    },
  };
  await panel._registryEntries();
  await panel._registryEntries();
  assert.equal(reads, 1);
  assert.equal(panel._entityName(entry.entity_id), "Batterie");
  const configs = [];
  panel._nativeCard = async (config) => {
    configs.push(config);
    return {};
  };
  await panel._detailEntityCards([[entry]]);
  assert.equal(configs[0].entities[0].name, "Batterie");
  entry.name = "My battery";
  assert.equal(panel._entityName(entry.entity_id), "My battery");
});

test("unknown climate readings are shown through HA instead of hidden or English sentinels", () => {
  const panel = setup();
  const state = {
    entity_id: "climate.room",
    state: "auto",
    attributes: { floor_sensor_state: null, control_output_state: null },
  };
  panel._hass = {
    states: { [state.entity_id]: state },
    formatEntityAttributeName: (_state, key) =>
      key === "floor_sensor_state"
        ? "État du capteur de sol"
        : "Sortie de commande",
    formatEntityAttributeValue: () => "Inconnu",
  };
  const rows = panel._detailAttributeRows(
    state.attributes,
    Object.keys(state.attributes),
  );
  assert.equal(rows.length, 2);
  assert.ok(rows.every((row) => row[2] === "Inconnu"));
});

test("shutter override deadlines delegate to HA and respect time and timezone preferences in every language", () => {
  const panel = shutterDetailFixture();
  const date = new Date("2099-01-01T00:30:00Z");
  for (const language of [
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
  ]) {
    for (const time_format of ["12", "24"])
      for (const time_zone of ["server", "local"]) {
        panel._hass.locale = { language, time_format, time_zone };
        panel._hass.config.time_zone = "Asia/Tokyo";
        const options = {
          dateStyle: "short",
          timeStyle: "short",
          hourCycle: time_format === "12" ? "h12" : "h23",
          ...(time_zone === "server" ? { timeZone: "Asia/Tokyo" } : {}),
        };
        const expected = new Intl.DateTimeFormat(language, options).format(
          date,
        );
        panel._hass.formatEntityState = (state) => {
          assert.equal(state.attributes.device_class, "timestamp");
          assert.equal(state.state, date.toISOString());
          return `native:${expected}`;
        };
        assert.equal(
          panel._shutterComfortOverrideUntil(date.getTime()),
          `native:${expected}`,
        );
        panel._hass.formatEntityState = undefined;
        assert.equal(
          panel._shutterComfortOverrideUntil(date.getTime() / 1000),
          expected,
        );
      }
  }
});

test("version mismatch displays localized text and logs its English cause only once in every language", async () => {
  const panel = setup();
  const logs = panel._testDiagnostics;
  const translations = Object.fromEntries(
    readdirSync(resolve(__dirname, "../src/localize/languages"))
      .filter((name) => name.endsWith(".json"))
      .map((file) => [
        file.slice(0, -5),
        JSON.parse(
          readFileSync(
            resolve(__dirname, "../src/localize/languages", file),
            "utf8",
          ),
        ),
      ]),
  );
  const context = vm.createContext({
    window: {},
    console: { error: (...args) => logs.push(args) },
  });
  vm.runInContext(
    readFileSync(
      resolve(__dirname, "../src/localize/localize.js"),
      "utf8",
    ).replace("__WISER_ROOMS_TRANSLATIONS__", JSON.stringify(translations)),
    context,
  );
  panel._testWindow.WiserRoomsLocalize.errorMessage =
    context.window.WiserRoomsLocalize.errorMessage;
  panel._hass = {};
  panel.panel = { config: { panel_id: "test", hubs: ["one"] } };
  panel._cards[0].constructor.panelApiVersion = 0;
  for (const language of Object.keys(translations)) {
    panel._hass = { locale: { language } };
    panel._t = (key) =>
      context.window.WiserRoomsLocalize.localize(panel._hass, key);
    const count = logs.length;
    await panel._loadCards();
    const message =
      panel.shadowRoot.getElementById("overview-view").children[0].textContent;
    assert.equal(
      message,
      context.window.WiserRoomsLocalize.localize(
        panel._hass,
        "panel_version_error",
      ),
    );
    assert.equal(logs.length, count + 1);
    assert.equal(
      logs.at(-1).at(-1).message,
      "Wiser Controls requires its matching controls card build",
    );
  }
});

test("identification reception readings use native attribute formatting in every language", () => {
  const languages = readdirSync(resolve(__dirname, "../src/localize/languages"))
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -5));
  for (const language of languages) {
    for (const legacy of [false, true]) {
      for (const numberFormat of ["language", "none"]) {
        const panel = setup();
        const attributes = {
          device_reception_percent: 87.5,
          controller_reception_percent: 0,
        };
        for (const [key, value] of Object.entries({
          device_reception_rssi: -52.75,
          device_reception_lqi: 99.5,
          controller_reception_rssi: -60.25,
          controller_reception_lqi: 0,
        })) {
          attributes[
            legacy ? key.replace(/rssi|lqi/, (part) => part.toUpperCase()) : key
          ] = value;
        }
        const state = {
          entity_id: "sensor.socket_signal",
          state: "good",
          attributes,
        };
        const original = JSON.stringify(state);
        const calls = [];
        const format = (value) =>
          numberFormat === "none"
            ? String(value)
            : new Intl.NumberFormat(language).format(value);
        panel._hass = {
          locale: { language, number_format: numberFormat },
          states: { [state.entity_id]: state },
          formatEntityAttributeValue: (source, key, value) => {
            assert.equal(source, state);
            assert.equal(value, attributes[key]);
            calls.push(key);
            return `native:${format(value)}`;
          },
        };
        const cards = panel._deviceIdentificationCards({}, state).zigbee;
        assert.equal(cards.length, 2);
        const headline = (index) =>
          cards[index].children[1].children[0].textContent;
        const detail = (index) =>
          cards[index].children[1].children[1].textContent;
        assert.ok(headline(0).endsWith(`= native:${format(87.5)}`));
        assert.ok(headline(1).endsWith("= native:0"));
        assert.ok(
          detail(0).endsWith(
            `= native:${format(-52.75)} RSSI · native:${format(99.5)} LQI`,
          ),
        );
        assert.ok(
          detail(1).endsWith(`= native:${format(-60.25)} RSSI · native:0 LQI`),
        );
        assert.deepEqual(calls.sort(), Object.keys(attributes).sort());
        assert.equal(JSON.stringify(state), original);
      }
    }
  }
});

test("identification reception formatting preserves merged sources and missing readings", () => {
  const panel = setup();
  const primary = {
    entity_id: "light.socket",
    state: "on",
    attributes: {
      device_reception_percent: 0,
      device_reception_rssi: -45.5,
      device_reception_lqi: null,
    },
  };
  const signal = {
    entity_id: "sensor.socket_signal",
    state: "good",
    attributes: {
      controller_reception_percent: 90.5,
      controller_reception_RSSI: -50.5,
      controller_reception_LQI: 120.5,
    },
  };
  const calls = [];
  panel._hass = {
    states: { [primary.entity_id]: primary, [signal.entity_id]: signal },
    formatEntityAttributeValue: (source, key, value) => {
      assert.equal(
        source,
        Object.hasOwn(signal.attributes, key) ? signal : primary,
      );
      calls.push(key);
      return `native:${value}`;
    },
  };
  const cards = panel._deviceIdentificationCards(
    {},
    signal,
    primary.attributes,
  ).zigbee;
  assert.equal(cards.length, 2);
  assert.ok(
    cards[0].children[1].children[0].textContent.endsWith("= native:0"),
  );
  assert.ok(
    cards[0].children[1].children[1].textContent.endsWith(
      "= native:-45.5 RSSI",
    ),
  );
  assert.equal(calls.length, 5);
  assert.ok(!calls.includes("device_reception_lqi"));
  assert.equal(
    panel._deviceIdentificationCards({}, undefined).zigbee.length,
    0,
  );
  delete panel._hass.formatEntityAttributeValue;
  const fallback = panel._deviceIdentificationCards(
    {},
    signal,
    primary.attributes,
  ).zigbee;
  assert.ok(fallback[1].children[1].children[0].textContent.endsWith("= 90.5"));
  assert.ok(
    fallback[1].children[1].children[1].textContent.endsWith(
      "= -50.5 RSSI · 120.5 LQI",
    ),
  );
});

test("panel failure retry buttons use the HA 2026.7 native label in every language", async () => {
  const translations = Object.fromEntries(
    readdirSync(resolve(__dirname, "../src/localize/languages"))
      .filter((name) => name.endsWith(".json"))
      .map((file) => [
        file.slice(0, -5),
        JSON.parse(
          readFileSync(
            resolve(__dirname, "../src/localize/languages", file),
            "utf8",
          ),
        ),
      ]),
  );
  for (const language of Object.keys(translations)) {
    const panel = setup();
    panel._hass = {
      locale: { language },
      localize: (key) =>
        key === "ui.panel.app.retry" ? `${language}: native retry` : "",
    };
    panel._t = (key) =>
      panel._testWindow.WiserRoomsLocalize.localize(panel._hass, key);
    panel.panel = { config: { panel_id: "test", hubs: ["one"] } };
    panel._cards[0].constructor.panelApiVersion = 0;
    await panel._loadCards();
    const content = panel.shadowRoot.getElementById("overview-view");
    assert.equal(content.children[1].textContent, `${language}: native retry`);
  }
});

test("fallback button controls use native Press labels and retain their service action in every language", () => {
  for (const language of readdirSync(
    resolve(__dirname, "../src/localize/languages"),
  )
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -5))) {
    const panel = setup();
    const calls = [];
    const state = {
      entity_id: "button.identify",
      state: "unknown",
      attributes: { friendly_name: "Identify" },
    };
    panel._hass = {
      locale: { language },
      states: { [state.entity_id]: state },
      localize: (key) => {
        assert.equal(key, "ui.card.button.press");
        return `${language}: native press`;
      },
      callService: (...args) => calls.push(args),
    };
    const card = panel._fallbackEntityCard({
      type: "entities",
      entities: [state.entity_id],
    });
    const button = card.children[0].children[2];
    assert.equal(button.textContent, `${language}: native press`);
    button.listeners.click();
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], "button");
    assert.equal(calls[0][1], "press");
    assert.equal(calls[0][2].entity_id, state.entity_id);
    // A fallback card can receive a newer HA context before its panel does.
    card.hass = { ...panel._hass, localize: () => "Updated native press" };
    assert.equal(
      card.children[0].children[2].textContent,
      "Updated native press",
    );
  }
});

test("Controls panel redraws its native heading after cold-start resources load", async () => {
  const panel = setup(),
    requests = [];
  const hass = {
    connection: {},
    states: {},
    locale: { language: "fr" },
    localize: (key) =>
      key === "ui.sidebar.sidebar_toggle" ? "FROID SIDEBAR" : "",
    loadFragmentTranslation: async (fragment) => {
      requests.push(["fragment", fragment]);
      return (key) =>
        key === "ui.panel.config.devices.entities.control"
          ? "FROID CONTROLS"
          : undefined;
    },
    loadBackendTranslation: async (category) => {
      requests.push([category]);
      return () => "";
    },
  };
  panel.hass = hass;
  assert.equal(panel.shadowRoot.getElementById("menu").title, "FROID SIDEBAR");
  await panel._testWindow.WiserRoomsLocalize.ensureTranslations(hass);
  await Promise.resolve();
  assert.equal(
    panel.shadowRoot.getElementById("panel-title").textContent,
    "FROID CONTROLS",
  );
  assert.equal(panel.shadowRoot.getElementById("menu").title, "FROID SIDEBAR");
  assert.equal(requests.length, 4);
  await panel._ensureEntityTranslations();
  assert.equal(
    requests.length,
    4,
    "Device details reuse resources already loaded by the panel.",
  );
});

function batteryNotesPanel() {
  const panel = setup();
  const entities = {
    "climate.study": {
      device_id: "room",
      platform: "wiser",
      config_entry_id: "hub",
    },
    "sensor.study_battery": {
      device_id: "stat",
      platform: "wiser",
      config_entry_id: "hub",
      translation_key: "battery",
      hidden_by: "integration",
    },
    "sensor.study_battery_plus": {
      device_id: "stat",
      platform: "battery_notes",
      config_entry_id: "notes",
      translation_key: "battery_plus",
      options: { battery_notes: { entity_id: "sensor.study_battery" } },
    },
    "sensor.study_battery_type": {
      device_id: "stat",
      platform: "battery_notes",
      config_entry_id: "notes",
      translation_key: "battery_type",
    },
    "switch.study_lock": {
      device_id: "stat",
      platform: "wiser",
      config_entry_id: "hub",
    },
    "sensor.study_temperature": {
      device_id: "room",
      platform: "wiser",
      config_entry_id: "hub",
    },
  };
  panel.hass = {
    ...panel._testNativeFormatters,
    user: { is_admin: true },
    entities,
    devices: {
      room: {
        area_id: "study",
        config_entries: ["hub"],
        model: "Room",
        name: "Study",
      },
      stat: {
        area_id: "study",
        config_entries: ["hub", "notes"],
        model: "RoomStat",
        name: "Wiser Thermostat",
      },
    },
    states: Object.fromEntries(
      Object.keys(entities).map((entity_id) => [
        entity_id,
        {
          entity_id,
          state: entity_id.startsWith("sensor.") ? "90" : "off",
          attributes: {
            friendly_name:
              entity_id === "sensor.study_battery_plus"
                ? "Wiser Thermostat Battery+"
                : entity_id,
          },
        },
      ]),
    ),
    formatEntityName: (state) => state.attributes.friendly_name,
    callWS: async () => [],
  };
  panel.panel = {
    config: {
      panel_id: "battery-notes",
      hubs: ["Home"],
      hub_ids: { Home: "hub" },
      card_configs: { Home: { default_view: "devices" } },
    },
  };
  return panel;
}

test("room and device States show Battery Notes replacements without the hidden original or other Notes entities", async () => {
  for (const selected of ["climate.study", "switch.study_lock"]) {
    const panel = batteryNotesPanel();
    await panel._openDeviceDetail(selected);
    await panel._selectDetailTab("states");
    const ids = panel._detailCards.flatMap(configuredEntityIds);
    assert.ok(ids.includes("sensor.study_battery_plus"));
    assert.ok(!ids.includes("sensor.study_battery"));
    assert.ok(!ids.includes("sensor.study_battery_type"));
    const columns =
      panel.shadowRoot.getElementById("device-detail").children[0];
    if (selected.startsWith("climate."))
      assert.ok(
        Array.from(columns.children[1].children).some(
          (child) => child.textContent === "Thermostat",
        ),
      );
    await panel._selectDetailTab("settings");
    assert.ok(
      panel._detailCards
        .flatMap(configuredEntityIds)
        .every((id) => !id.startsWith("sensor.")),
    );
  }
});

test("Battery Notes replacements respect visibility, source identity, area and hub boundaries", async () => {
  const changes = [
    (panel) => {
      panel._hass.entities["sensor.study_battery_plus"].hidden_by = "user";
    },
    (panel) => {
      panel._hass.entities["sensor.study_battery_plus"].disabled_by = "user";
    },
    (panel) => {
      panel._hass.entities["sensor.study_battery"].hidden_by = "user";
    },
    (panel) => {
      panel._hass.entities["sensor.study_battery"].hidden_by = null;
    },
    (panel) => {
      panel._hass.entities["sensor.study_battery"].disabled_by = "integration";
    },
    (panel) => {
      panel._hass.entities[
        "sensor.study_battery_plus"
      ].options.battery_notes.entity_id = "sensor.unrelated";
    },
    (panel) => {
      panel._hass.entities["sensor.study_battery_plus"].platform = "mqtt";
    },
    (panel) => {
      panel._hass.entities["sensor.study_battery_plus"].device_id = "unrelated";
    },
    (panel) => {
      panel._hass.devices.stat.area_id = "other_area";
    },
    (panel) => {
      panel._hass.entities["sensor.study_battery"].config_entry_id =
        "other_hub";
      panel._hass.devices.stat.config_entries = ["other_hub", "notes"];
    },
  ];
  for (const change of changes) {
    const panel = batteryNotesPanel();
    change(panel);
    const context = await panel._deviceContext("climate.study");
    assert.ok(
      !context.roomEntries.some(
        (entry) => entry.entity_id === "sensor.study_battery_plus",
      ),
    );
  }
  const panel = batteryNotesPanel();
  delete panel._hass.entities["sensor.study_battery_plus"].options;
  assert.ok(
    (await panel._deviceContext("climate.study")).roomEntries.some(
      (entry) => entry.entity_id === "sensor.study_battery_plus",
    ),
  );
});
