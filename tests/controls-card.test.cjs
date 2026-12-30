const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { loadCardSource } = require("../scripts/card-source.cjs");
function setup({ presetFeature, hotWaterPresetFeature } = {}) {
  let Card, Editor;
  const elements = {};
  const context = {
    Intl,
    setTimeout,
    clearTimeout,
    window: {},
    document: {
      createElement(localName) {
        return {
          localName,
          style: {},
          listeners: {},
          append() {},
          addEventListener(name, listener) {
            this.listeners[name] = listener;
          },
        };
      },
    },
    CustomEvent: class {
      constructor(type, options) {
        this.type = type;
        Object.assign(this, options);
      }
    },
    HTMLElement: class {
      attachShadow() {
        this.shadowRoot = { addEventListener() {}, append() {}, innerHTML: "" };
      }
      dispatchEvent(event) {
        this.lastEvent = event;
      }
    },
    customElements: {
      ...(presetFeature || hotWaterPresetFeature
        ? {
            whenDefined: (name) =>
              (name === "hui-climate-preset-modes-card-feature" &&
                presetFeature) ||
              (name === "opentherm-hot-water-control-presets-feature" &&
                hotWaterPresetFeature)
                ? Promise.resolve()
                : new Promise(() => {}),
          }
        : {}),
      get(name) {
        return name === "hui-climate-preset-modes-card-feature"
          ? presetFeature
          : name === "opentherm-hot-water-control-presets-feature"
            ? hotWaterPresetFeature
            : undefined;
      },
      define(name, cls) {
        elements[name] = cls;
        if (name === "wiser-controls-card") Card = cls;
        else if (name === "wiser-controls-card-editor") Editor = cls;
      },
    },
  };
  const languages = Object.fromEntries(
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
        fs.readFileSync(
          path.join(__dirname, `../src/localize/languages/${language}.json`),
          "utf8",
        ),
      ),
    ]),
  );
  const localize = fs
    .readFileSync(path.join(__dirname, "../src/localize/localize.js"), "utf8")
    .replace("__WISER_ROOMS_TRANSLATIONS__", JSON.stringify(languages));
  const cardSource = loadCardSource();
  vm.runInNewContext(`${localize}\n${cardSource}`, context);
  const calls = [];
  const state = (id, extra = {}, mode = "auto") => ({
    entity_id: id,
    state: mode,
    attributes: {
      name: id,
      heating_type: "Radiator",
      current_temperature: 20,
      temperature: 21,
      hvac_modes: ["auto", "heat", "off"],
      ...extra,
    },
  });
  const states = {
    "climate.bedroom": state("climate.bedroom", { hvac_action: "heating" }),
    "climate.lounge": state("climate.lounge"),
    "climate.offline": state("climate.offline", {}, "unavailable"),
    "climate.other": state("climate.other"),
    "climate.hot_water": {
      entity_id: "climate.hot_water",
      state: "auto",
      attributes: { temperature: 55, hvac_modes: ["auto", "off"] },
    },
  };
  const nativeText = {
    "ui.card.toggle-group.all_off": "All off",
    "ui.common.none": "None",
    "ui.card.script.cancel_all": "Cancel all",
    "ui.dialogs.entity_registry.editor.device_classes.cover.shutter": "Shutter",
    "ui.panel.lovelace.editor.card.light.name": "Light",
    "ui.panel.config.zha.network.caption": "Zigbee",
    "component.climate.entity_component._.state.heat": "Heating",
    "component.climate.entity_component._.state.cool": "Cool",
    "component.wiser.entity.switch.passive_mode.name": "Passive mode",
    "ui.panel.lovelace.editor.features.types.area-controls.controls_options.cover-shutter":
      "Shutters",
    "ui.components.selectors.automation_behavior.trigger.options.all.label":
      "All",
    "ui.common.show": "Show",
    "ui.common.name": "Name",
    "ui.common.next": "Next",
    "ui.components.state-content-picker.state": "State",
    "ui.card.climate.currently": "Current",
    "state.default.unavailable": "Unavailable",
    "component.switch.entity_component._.state.on": "On",
    "component.switch.entity_component._.state.off": "Off",
    "ui.card.climate.target": "Target",
    "ui.panel.lovelace.editor.card.generic.title": "Title",
    "ui.panel.lovelace.editor.card.generic.entity": "Entity",
    "ui.panel.lovelace.editor.card.generic.features": "Features",
    "ui.panel.lovelace.editor.card.tile.features_position": "Features position",
    "ui.panel.lovelace.editor.card.tile.features_position_options.bottom":
      "Bottom",
    "ui.panel.lovelace.editor.card.tile.features_position_options.inline":
      "Inline",
    "ui.panel.lovelace.editor.card.tile.state_content": "State content",
    "ui.panel.lovelace.editor.card.generic.icon": "Icon",
    "ui.panel.lovelace.editor.card.tile.color": "Colour",
    "ui.panel.lovelace.editor.card.tile.hide_state": "Hide state",
    "ui.panel.lovelace.editor.card.generic.content": "Content",
    "ui.panel.lovelace.editor.card.generic.interactions": "Interactions",
    "component.climate.entity_component._.state_attributes.hvac_action.state.heating":
      "Heating",
    "component.climate.entity_component._.state_attributes.hvac_action.state.cooling":
      "Cooling",
    "component.climate.entity_component._.state_attributes.hvac_action.state.idle":
      "Idle",
    "component.climate.entity_component._.state_attributes.hvac_action.name":
      "Current action",
    "component.climate.entity_component._.state_attributes.percentage_demand.name":
      "Percentage demand",
    "component.climate.entity_component._.state_attributes.current_temperature.name":
      "Current temperature",
    "component.climate.entity_component._.state_attributes.temperature.name":
      "Target temperature",
    "panel.light": "Lights",
    "component.cover.entity_component._.state.open": "Open",
    "component.cover.entity_component._.state.closed": "Closed",
    "component.cover.entity_component._.state.opening": "Opening",
    "component.cover.entity_component._.state.closing": "Closing",
  };
  const card = new Card();
  card._updateDOM = function (markup) {
    if (!this.shadowRoot.activeElement) this.shadowRoot.innerHTML = markup;
  };
  card.setConfig({});
  card._hass = {
    states,
    language: "en",
    config: { unit_system: { temperature: "°C" } },
    localize: (key) => nativeText[key] || key,
    callService: async (...args) => calls.push(args),
  };
  card._entries = Object.keys(states).map((entity_id) => ({
    entity_id,
    platform: entity_id === "climate.other" ? "other" : "wiser",
    config_entry_id: entity_id === "climate.lounge" ? "hub-b" : "hub-a",
  }));
  return {
    card,
    calls,
    states,
    Editor,
    elements,
    window: context.window,
    context,
  };
}
function presetSelectFixture(context) {
  const createElement = context.document.createElement;
  context.document.createElement = (name) => {
    const node = createElement(name);
    node.children = [];
    node.append = (...children) => node.children.push(...children);
    return node;
  };
  const properties = {};
  let style, countdown;
  const container = {
    append(node) {
      countdown = node;
      node.remove = () => {
        countdown = undefined;
      };
    },
  };
  const control = {
    localName: "ha-control-select",
    style: {
      setProperty: (key, value) => {
        properties[key] = value;
      },
      removeProperty: (key) => {
        delete properties[key];
      },
    },
    shadowRoot: {
      querySelector: (selector) =>
        selector === ".container"
          ? container
          : selector === ".wiser-preset-countdown"
            ? countdown
            : style,
      append(node) {
        style = node;
        node.remove = () => {
          style = undefined;
        };
      },
    },
  };
  return {
    control,
    properties,
    stylesheet: () => style,
    countdown: () => countdown,
  };
}

test("master off excludes hot water, other integrations, unavailable and already off rooms", async () => {
  const { card, calls, states } = setup();
  states["climate.lounge"].state = "off";
  await card._allOff();
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1], "set_hvac_mode");
  assert.equal(calls[0][2].entity_id, "climate.bedroom");
  assert.equal(calls[0][2].hvac_mode, "off");
});
test("master off attempts every eligible room and reports partial failure", async () => {
  const { card, calls } = setup();
  card._hass.callService = async (...args) => {
    calls.push(args);
    if (args[2].entity_id === "climate.bedroom") throw Error("offline");
  };
  await card._allOff();
  assert.equal(calls.length, 2);
  assert.match(card._error, /bedroom/);
  assert.equal(card._busy, false);
});
test("cancel overrides action targets only eligible overridden heating rooms", async () => {
  const { card, calls, states } = setup();
  Object.assign(states["climate.bedroom"].attributes, {
    is_override: true,
    preset_modes: ["Cancel Overrides"],
  });
  Object.assign(states["climate.lounge"].attributes, {
    is_override: true,
    next_schedule_datetime: new Date(Date.now() + 25 * 60000).toISOString(),
    preset_modes: ["Cancel Overrides"],
  });
  Object.assign(states["climate.offline"].attributes, {
    is_override: true,
    preset_modes: ["Cancel Overrides"],
  });
  card.setConfig({ device_types: ["heating"] });
  assert.match(card.shadowRoot.innerHTML, /2 overrides · next ends in 25 min/);
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="boost-all"[^]*data-action="follow-schedule"[^]*?data-action="cancel-overrides"[^>]*appearance="filled"[^>]*>[^]*<span class="action-label">Cancel overrides \(2\)<\/span><\/ha-button>[^]*data-action="all-off"[^>]*appearance="filled"/,
  );
  await card._cancelAllOverrides();
  assert.equal(calls.length, 2);
  assert.equal(
    calls.every(
      (call) => call[0] === "climate" && call[1] === "set_preset_mode",
    ),
    true,
  );
  assert.equal(
    calls.every((call) => call[2].preset_mode === "Cancel Overrides"),
    true,
  );
  assert.equal(
    calls
      .map((call) => call[2].entity_id)
      .sort()
      .join(","),
    "climate.bedroom,climate.lounge",
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /--ha-color-on-disabled-normal:var\(--secondary-text-color\)/,
  );
});
test("follow schedule returns every eligible heating room to auto", async () => {
  const { card, calls, states } = setup();
  Object.assign(states["climate.bedroom"], { state: "heat" });
  Object.assign(states["climate.bedroom"].attributes, { schedule_id: 1 });
  Object.assign(states["climate.lounge"].attributes, {
    schedule_id: 2,
    is_override: true,
  });
  Object.assign(states["climate.offline"].attributes, {
    schedule_id: 3,
    is_override: true,
  });
  card.setConfig({ device_types: ["heating"] });
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="follow-schedule"[^>]*appearance="filled"(?![^>]*disabled)/,
  );
  await card._followHeatingSchedule();
  assert.equal(calls.length, 2);
  assert.equal(
    calls.every((call) => call[0] === "climate" && call[1] === "set_hvac_mode"),
    true,
  );
  assert.equal(
    calls.every((call) => call[2].hvac_mode === "auto"),
    true,
  );
  assert.equal(
    calls
      .map((call) => call[2].entity_id)
      .sort()
      .join(","),
    "climate.bedroom,climate.lounge",
  );
});
test("boost all offers supported durations and becomes cancel all while rooms are boosted", async () => {
  const { card, calls, states } = setup();
  const presetModes = [
    "Boost 30m",
    "Boost 1h",
    "Boost 2h",
    "Boost 3h",
    "Cancel Overrides",
  ];
  Object.assign(states["climate.bedroom"].attributes, {
    preset_modes: presetModes,
  });
  Object.assign(states["climate.lounge"].attributes, {
    preset_modes: presetModes,
  });
  Object.assign(states["climate.offline"].attributes, {
    preset_modes: presetModes,
  });
  card.setConfig({ device_types: ["heating"] });
  assert.match(
    card.shadowRoot.innerHTML,
    /class="off boost-all[^>]*variant="danger"/,
  );
  card._click({
    target: {
      closest: () => ({ dataset: { action: "boost-menu" }, disabled: false }),
    },
  });
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="boost-all"[^]*data-boost-mode="Boost 30m"[^]*30 min[^]*data-boost-mode="Boost 3h"[^]*3 hr[^]*data-action="all-off"/,
  );
  await card._boostAll("Boost 2h");
  assert.equal(calls.length, 2);
  assert.equal(
    calls.every(
      (call) =>
        call[0] === "climate" &&
        call[1] === "set_preset_mode" &&
        call[2].preset_mode === "Boost 2h",
    ),
    true,
  );
  assert.equal(
    calls
      .map((call) => call[2].entity_id)
      .sort()
      .join(","),
    "climate.bedroom,climate.lounge",
  );

  Object.assign(states["climate.bedroom"].attributes, {
    is_boosted: true,
    boost_time_remaining: 125,
  });
  Object.assign(states["climate.lounge"].attributes, {
    is_boosted: true,
    boost_time_remaining: 90,
  });
  card._render();
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="cancel-all-boosts"[^>]*variant="brand"[^]*<span class="action-label"><span>Cancel all<\/span><small>90 min<\/small><\/span>/,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /data-action="boost-all"|data-action="cancel-overrides"/,
  );
  await card._cancelAllBoosts();
  assert.equal(calls.length, 4);
  assert.equal(
    calls.slice(2).every((call) => call[2].preset_mode === "Cancel Overrides"),
    true,
  );
});
test("boost duration menu dispatches the selected preset", () => {
  const { card } = setup();
  let selected;
  card._boostAll = (mode) => {
    selected = mode;
  };
  const item = {
    dataset: { action: "boost-duration", boostMode: "Boost 2h" },
    disabled: false,
  };
  card._click({ target: { closest: () => item } });
  assert.equal(selected, "Boost 2h");
});

test("bulk preset actions accept translatable integration keys", async () => {
  const { card, calls, states } = setup();
  const presetModes = [
    "advance_schedule",
    "cancel_overrides",
    "boost_30m",
    "boost_1h",
    "boost_2h",
    "boost_3h",
  ];
  Object.assign(states["climate.bedroom"].attributes, {
    preset_modes: presetModes,
  });
  Object.assign(states["climate.lounge"].attributes, {
    preset_modes: presetModes,
  });
  card.setConfig({ device_types: ["heating"] });
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /class="off boost-all[^>]*disabled/,
  );
  await card._boostAll("Boost 2h");
  assert.equal(calls.length, 2);
  assert.equal(
    calls.every((call) => call[2].preset_mode === "boost_2h"),
    true,
  );
  calls.length = 0;
  Object.assign(states["climate.bedroom"].attributes, { is_boosted: true });
  await card._cancelAllBoosts();
  assert.equal(calls[0][2].preset_mode, "cancel_overrides");
});

test("admin-only header controls are hidden and guarded for non-admin users", () => {
  const { card } = setup();
  card._hass.user = { is_admin: false };
  card.setConfig({
    device_types: ["heating"],
    admin_only_header_controls: true,
  });
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /class="bulk-actions"|data-action="(?:boost-menu|follow-schedule|all-off)"/,
  );
  let operated = false;
  card._allOff = () => {
    operated = true;
  };
  const button = { dataset: { action: "all-off" }, disabled: false };
  card._click({ target: { closest: () => button } });
  assert.equal(operated, false);

  card._hass.user.is_admin = true;
  card._render();
  assert.match(
    card.shadowRoot.innerHTML,
    /class="bulk-actions"[^]*data-action="boost-menu"[^]*data-action="all-off"/,
  );
  card._click({ target: { closest: () => button } });
  assert.equal(operated, true);
  assert.throws(
    () => card.setConfig({ admin_only_header_controls: "yes" }),
    /must be true or false/,
  );
});
test("header controls can be displayed as icon-only buttons", () => {
  const { card } = setup();
  card.setConfig({
    device_types: ["heating"],
    header_button_style: "icon_only",
  });
  assert.match(
    card.shadowRoot.innerHTML,
    /<ha-card[^>]*class="header-controls-icon-only"/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /ha-card\.header-controls-icon-only \.bulk-actions \.action-label/,
  );

  card.setConfig({
    device_types: ["heating"],
    header_button_style: "icon_text",
  });
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /<ha-card[^>]*class="[^"]*header-controls-icon-only/,
  );
  assert.throws(
    () => card.setConfig({ header_button_style: "text_only" }),
    /must be icon_only or icon_text/,
  );
});
test("explicit room selection limits master control and rejects unrelated climates", async () => {
  const { card, calls } = setup();
  card.setConfig({
    entities: ["climate.lounge", "climate.other", "climate.hot_water"],
  });
  await card._allOff();
  assert.equal(calls.length, 1);
  assert.equal(calls[0][2].entity_id, "climate.lounge");
});
test("clearing the visual room selection restores automatic heating room discovery", async () => {
  const { card, calls } = setup();
  card.setConfig({ entities: ["climate.lounge"] });
  card.setConfig({ entities: [] });
  await card._allOff();
  assert.deepEqual(calls.map((call) => call[2].entity_id).sort(), [
    "climate.bedroom",
    "climate.lounge",
  ]);
});
test("hub selection filters detected rooms and master control", async () => {
  const { card, calls, Editor } = setup();
  card.setConfig({ hubs: ["hub-b"] });
  assert.deepEqual(
    Array.from(card._rooms(), (room) => room.entity_id),
    ["climate.lounge"],
  );
  await card._allOff();
  assert.deepEqual(
    calls.map((call) => call[2].entity_id),
    ["climate.lounge"],
  );

  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor._hubs = [
    { entry_id: "hub-a", title: "Downstairs hub" },
    { entry_id: "hub-b", title: "Upstairs hub" },
  ];
  editor.setConfig({});
  assert.equal(editor._hubForm.hidden, false);
  assert.deepEqual(
    Array.from(
      editor._hubForm.schema[0].selector.select.options,
      (option) => option.label,
    ),
    ["Downstairs hub", "Upstairs hub"],
  );
  assert.deepEqual(Array.from(editor._hubForm.data.hubs), ["hub-a", "hub-b"]);
  editor._hubForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { hubs: ["hub-a"] } },
  });
  assert.deepEqual(
    Array.from(editor._rooms(), (room) => room.entity_id),
    ["climate.bedroom", "climate.offline"],
  );
  assert.deepEqual(Array.from(editor.lastEvent.detail.config.hubs), ["hub-a"]);
  editor._hubForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { hubs: ["hub-a", "hub-b"] } },
  });
  assert.equal(editor.lastEvent.detail.config.hubs, undefined);
  assert.throws(() => card.setConfig({ hubs: "hub-a" }));
});
test("panel device-type editor hides controls that belong to the overview", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor.hideTitle = true;
  editor.hideRoomColumns = true;
  editor.hideDeviceTypes = true;
  editor.hideVisibilityControl = true;
  editor.hideHeaderControlSettings = true;
  editor.hideHubSelector = true;
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({ device_types: ["heating"] });
  assert.equal(editor._form.hidden, true);
  assert.equal(editor._typeForm.hidden, true);
  assert.doesNotMatch(editor._tabs.innerHTML, /class="room-type-label"/);
  assert.doesNotMatch(editor._tabs.innerHTML, /data-action="hide"/);
});
test("temperature and mode edits call the room services", async () => {
  const { card, calls, states } = setup();
  await card._service(states["climate.bedroom"], "set_temperature", {
    temperature: 22,
  });
  assert.equal(calls[0][1], "set_temperature");
  assert.equal(calls[0][2].temperature, 22);
  await card._service(states["climate.other"], "set_temperature", {
    temperature: 25,
  });
  assert.equal(calls.length, 1);
});
test("render escapes names, shows temperatures and preserves a focused edit", () => {
  const { card, states } = setup();
  states["climate.bedroom"].attributes.name = "<img src=x onerror=alert(1)>";
  card._render();
  assert.match(card.shadowRoot.innerHTML, /&lt;img/);
  assert.match(card.shadowRoot.innerHTML, /Target temperature 21°C/);
  const before = card.shadowRoot.innerHTML;
  card.shadowRoot.activeElement = {};
  states["climate.bedroom"].attributes.temperature = 24;
  card._render();
  assert.equal(card.shadowRoot.innerHTML, before);
});
test("passive range opens full controls instead of writing a single setpoint", () => {
  const { card, states } = setup();
  card.setConfig({ entities: ["climate.bedroom"] });
  Object.assign(states["climate.bedroom"].attributes, {
    target_temp_low: 15,
    target_temp_high: 22,
  });
  card._render();
  assert.match(card.shadowRoot.innerHTML, /15°C – 22°C/);
  assert.match(card.shadowRoot.innerHTML, /Adjust temperature range/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-field="temperature"/);
});
test("enabled passive mode gives current, range and next schedule separate header rows", () => {
  const { card, states } = setup();
  const room = states["climate.bedroom"];
  Object.assign(room.attributes, {
    is_passive: true,
    current_temperature: 18.9,
    target_temp_low: 18.5,
    target_temp_high: 22,
    schedule_id: 1,
    next_schedule_change: "Sat 12:15",
    next_schedule_temp: 19.5,
  });
  card.setConfig({ entities: ["climate.bedroom"] });
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /class="top aligned-header passive-header/);
  assert.match(
    html,
    /class="secondary-heading-line"[^]*class="temps"[^>]*>18\.9°C<\/div>/,
  );
  assert.match(
    html,
    /class="secondary-primary-line"[^]*class="passive-range"[^>]*>18\.5°C – 22°C<\/div>/,
  );
  assert.match(
    html,
    /class="passive-schedule-line"[^]*class="next schedule-next"[^>]*aria-label="Next Sat 12:15 · 19\.5°C"[^]*<ha-icon icon="mdi:calendar-clock"><\/ha-icon><span>Sat 12:15 · 19\.5°C<\/span>/,
  );
  const compact = loadCardSource().replace(/\s+/g, "");
  assert.match(
    compact,
    /\.passive-schedule-line\.next\{flex:00auto;[^}]*white-space:nowrap/,
  );
  assert.match(compact, /\.passive-range\{flex:00auto;margin-left:auto;/);
  assert.match(
    compact,
    /\.passive-header\.hide-status\.secondary-primary-line>\.status\{display:block;visibility:hidden\}/,
  );
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: {
      "climate.bedroom": {
        hide_state: true,
        secondary_status: {
          state_content: ["current_temperature", "temperature"],
        },
      },
    },
  });
  assert.match(
    card.shadowRoot.innerHTML,
    /class="top aligned-header passive-header[^"]*has-secondary[^"]*hide-status[^]*class="secondary-primary-line"[^]*class="passive-range"[^>]*>18\.5°C – 22°C<\/div>/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /class="passive-schedule-line"[^]*class="secondary-status/,
  );
});
test("passive temperature focus emphasizes the selected current or target reading", () => {
  const { card, states } = setup();
  Object.assign(states["climate.bedroom"].attributes, {
    is_passive: true,
    target_temp_low: 18.5,
    target_temp_high: 22,
  });
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: { "climate.bedroom": { temperature_focus: "target" } },
  });
  assert.match(
    card.shadowRoot.innerHTML,
    /class="top aligned-header passive-header target-focus/,
  );
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: { "climate.bedroom": { temperature_focus: "current" } },
  });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /passive-header target-focus/);
  const compact = loadCardSource().replace(/\s+/g, "");
  assert.match(
    compact,
    /\.passive-header\.target-focus\.temps\{[^}]*font-size:18px/,
  );
  assert.match(
    compact,
    /\.passive-header\.target-focus\.passive-range\{[^}]*font-size:22px/,
  );
});
test("temperature status supports current only, current, target and none for climate and hot water", () => {
  const { card, states } = setup();
  const water = addHotWater(card);
  const readings = (html) =>
    html.match(/<div class="temps"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  for (const state of [states["climate.bedroom"], water]) {
    const id = state.entity_id;
    for (const mode of ["current_only", "current", "target", "none"]) {
      card.setConfig({
        entities: [id],
        device_options: { [id]: { temperature_focus: mode } },
      });
      const reading = readings(card.shadowRoot.innerHTML);
      if (mode === "current_only") {
        assert.equal(reading, `${state.attributes.current_temperature}°C`);
        assert.doesNotMatch(reading, /<small>/);
      } else if (mode === "current") assert.match(reading, /°C<small> /);
      else if (mode === "target") assert.match(reading, /^<small>/);
      else
        assert.match(card.shadowRoot.innerHTML, /class="top[^\"]*hide-temps/);
    }
  }
  Object.assign(states["climate.bedroom"].attributes, {
    is_passive: true,
    target_temp_low: 18,
    target_temp_high: 22,
  });
  card.setConfig({
    entities: ["climate.bedroom"],
    temperature_focus: "current_only",
  });
  assert.match(card.shadowRoot.innerHTML, /passive-header[^\"]*current-only/);
  assert.match(
    loadCardSource(),
    /\.top\.hide-temps \.temps,\.top\.hide-temps \.passive-range,\.top\.current-only \.passive-range \{\s*visibility:hidden/,
  );
  assert.match(
    loadCardSource(),
    /\.secondary-heading-line \{\s*align-items:center;\s*min-height:24px/,
  );
  assert.match(
    loadCardSource(),
    /\.passive-header \.secondary-primary-line \{\s*align-items:center;\s*min-height:24px/,
  );
  card.setConfig({ entities: ["climate.bedroom"], temperature_focus: "none" });
  assert.match(card.shadowRoot.innerHTML, /passive-header[^\"]*hide-temps/);
});

test("temperature status editor preserves hidden legacy readings and removes the old visibility setting when changed", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({
    device_options: {
      "climate.bedroom": {
        show_temperatures: false,
        temperature_focus: "target",
      },
    },
  });
  editor._selectRoom("climate.bedroom");
  assert.equal(editor._roomForm.data.temperature_status, "none");
  assert.equal(editor._roomForm.data.temperature_focus, "target");
  const schema = JSON.stringify(editor._roomForm.schema[0]);
  assert.doesNotMatch(schema, /"name":"show_temperatures"/);
  editor._roomForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: {
      value: { ...editor._roomForm.data, temperature_status: "current" },
    },
  });
  const options =
    editor.lastEvent.detail.config.device_options["climate.bedroom"];
  assert.equal(options.temperature_status, "current");
  assert.equal(options.temperature_focus, "target");
  assert.equal(options.show_temperatures, undefined);
  card.setConfig(editor.lastEvent.detail.config);
  assert.doesNotMatch(card._contentClass(options), /hide-temps/);
});

test("temperature visibility and focus are independent for climate and hot water", () => {
  const { card, states } = setup();
  const water = addHotWater(card);
  const readings = (html) =>
    html.match(/<div class="temps"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  for (const state of [states["climate.bedroom"], water]) {
    const id = state.entity_id;
    for (const focus of ["current", "target"]) {
      for (const visibility of ["current", "target", "both", "none"]) {
        card.setConfig({
          entities: [id],
          device_options: {
            [id]: { temperature_status: visibility, temperature_focus: focus },
          },
        });
        const reading = readings(card.shadowRoot.innerHTML);
        if (visibility === "current")
          assert.equal(reading, `${state.attributes.current_temperature}°C`);
        else if (visibility === "target")
          assert.equal(reading, `${state.attributes.temperature}°C`);
        else if (visibility === "none")
          assert.match(card.shadowRoot.innerHTML, /class="top[^\"]*hide-temps/);
        else if (focus === "target") assert.match(reading, /^<small>/);
        else assert.match(reading, /°C<small> /);
      }
    }
  }
  Object.assign(states["climate.bedroom"].attributes, {
    is_passive: true,
    target_temp_low: 18,
    target_temp_high: 22,
  });
  card.setConfig({
    entities: ["climate.bedroom"],
    temperature_status: "current",
    temperature_focus: "target",
  });
  assert.match(card.shadowRoot.innerHTML, /passive-header[^\"]*current-only/);
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /class="top[^\"]*passive-header[^\"]*target-focus/,
  );
  card.setConfig({
    entities: ["climate.bedroom"],
    temperature_status: "target",
    temperature_focus: "current",
  });
  assert.match(
    card.shadowRoot.innerHTML,
    /passive-header[^\"]*target-focus[^\"]*target-only/,
  );
  card.setConfig({ entities: ["climate.bedroom"], temperature_status: "none" });
  assert.match(card.shadowRoot.innerHTML, /passive-header[^\"]*hide-temps/);
  assert.throws(
    () => card.setConfig({ temperature_status: "invalid" }),
    /temperature visibility/,
  );
  assert.throws(
    () =>
      card.setConfig({
        device_options: {
          "climate.bedroom": { temperature_status: "invalid" },
        },
      }),
    /temperature visibility/,
  );
});

test("split temperature settings retain legacy choices and work in master mode", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  for (const [legacy, visibility, focus] of [
    ["current_only", "current", "current"],
    ["current", "both", "current"],
    ["target", "both", "target"],
    ["none", "none", "current"],
  ]) {
    editor.setConfig({
      device_options: { "climate.bedroom": { temperature_focus: legacy } },
    });
    editor._selectRoom("climate.bedroom");
    assert.equal(editor._roomForm.data.temperature_status, visibility);
    assert.equal(editor._roomForm.data.temperature_focus, focus);
  }
  editor.setConfig({
    device_configuration: "master",
    master_options_by_type: { heating: { temperature_focus: "current_only" } },
  });
  editor._selectRoom("climate.bedroom");
  editor._roomForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: {
      value: {
        ...editor._roomForm.data,
        temperature_status: "both",
        temperature_focus: "target",
      },
    },
  });
  const config = editor.lastEvent.detail.config;
  assert.equal(
    config.master_options_by_type.heating.temperature_status,
    "both",
  );
  assert.equal(
    config.master_options_by_type.heating.temperature_focus,
    "target",
  );
  card.setConfig(config);
  assert.match(
    card.shadowRoot.innerHTML,
    /<div class="temps"[^>]*><small>20°C<\/small> 21°C/,
  );
});

test("target controls use the manual colour and keep passive overrides independent", async () => {
  const { card, states } = setup();
  card._hass.formatEntityAttributeName = (_state, key) =>
    ({
      target_temp_low: "Température cible inférieure",
      target_temp_high: "Température cible supérieure",
      temperature: "Température cible",
    })[key];
  const room = states["climate.bedroom"];
  const makeControl = (target) => {
    const values = new Map();
    let layerStyle;
    return {
      target,
      values,
      style: {
        setProperty(name, value) {
          values.set(name, value);
        },
        removeProperty(name) {
          values.delete(name);
        },
      },
      shadowRoot: {
        querySelector() {
          return layerStyle;
        },
        append(node) {
          layerStyle = node;
          node.remove = () => {
            layerStyle = undefined;
          };
        },
      },
      addEventListener(name, listener) {
        this.listener = listener;
      },
      get layerStyle() {
        return layerStyle;
      },
    };
  };
  const low = makeControl("low");
  const high = makeControl("high");
  let controls = [low];
  const feature = {
    updateComplete: Promise.resolve(),
    shadowRoot: { querySelectorAll: () => controls },
  };
  const wrapper = {
    updateComplete: Promise.resolve(),
    shadowRoot: { querySelector: () => feature },
  };
  const host = {
    updateComplete: Promise.resolve(),
    shadowRoot: { querySelectorAll: () => [wrapper] },
  };
  Object.assign(room.attributes, { is_passive: false, is_override: true });
  await card._styleTargetOverride(host, room);
  assert.equal(
    low.values.get("--control-number-buttons-background-color"),
    "var(--state-climate-heat-color, var(--primary-color))",
  );
  assert.equal(
    low.values.get("--control-number-buttons-background-opacity"),
    "1",
  );
  assert.equal(low.values.get("color"), "var(--text-primary-color, #fff)");
  assert.match(low.layerStyle.textContent, /\.value::before\{display:none\}/);
  room.attributes.is_override = false;
  await card._styleTargetOverride(host, room);
  assert.equal(low.values.size, 0);
  assert.equal(low.layerStyle, undefined);
  controls = [low, high];
  Object.assign(room.attributes, {
    is_passive: true,
    is_override: true,
    target_temp_low: 18.5,
    target_temp_high: 22,
    is_passive_lower_override: true,
    is_passive_upper_override: false,
  });
  await card._styleTargetOverride(host, room);
  assert.equal(
    low.values.get("--control-number-buttons-background-opacity"),
    "1",
  );
  assert.equal(high.values.size, 0);
  assert.equal(low.label, "Température cible inférieure");
  assert.equal(high.label, "Température cible supérieure");
  high.listener();
  assert.equal(
    high.values.get("--control-number-buttons-background-opacity"),
    "1",
  );
  room.attributes.is_override = false;
  await card._styleTargetOverride(host, room);
  assert.equal(
    high.values.get("--control-number-buttons-background-opacity"),
    "1",
  );
});
test("resuming schedule enables auto then cancels an active override", async () => {
  const { card, calls, states } = setup();
  const room = states["climate.bedroom"];
  Object.assign(room.attributes, {
    schedule_id: 1,
    is_override: true,
    preset_modes: ["Cancel Overrides", "Advance Schedule"],
  });
  await card._service(room, "set_hvac_mode", { hvac_mode: "auto" }, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[0][2].hvac_mode, "auto");
  assert.equal(calls[1][2].preset_mode, "Cancel Overrides");
});
test("failed mode change does not cancel the override", async () => {
  const { card, calls, states } = setup();
  const room = states["climate.bedroom"];
  Object.assign(room.attributes, {
    is_override: true,
    preset_modes: ["Cancel Overrides"],
  });
  card._hass.callService = async (...args) => {
    calls.push(args);
    throw Error("failed");
  };
  await card._service(room, "set_hvac_mode", { hvac_mode: "auto" }, true);
  assert.equal(calls.length, 1);
  assert.match(card._error, /failed/);
});
test("advance button uses the supported preset only with a schedule in auto mode", () => {
  const { card, states } = setup();
  const room = states["climate.bedroom"];
  let request;
  card._service = (...args) => {
    request = args;
  };
  const event = {
    target: {
      closest: () => ({
        dataset: { action: "advance", entity: room.entity_id },
      }),
    },
  };
  card._click(event);
  assert.equal(request, undefined);
  Object.assign(room.attributes, {
    schedule_id: 1,
    preset_modes: ["Advance Schedule"],
  });
  card._click(event);
  assert.equal(request[1], "set_preset_mode");
  assert.equal(request[2].preset_mode, "Advance Schedule");
});
test("mode segments select manual or off and reject unsupported modes", () => {
  const { card, states } = setup();
  const room = states["climate.bedroom"];
  const requests = [];
  card._service = (...args) => requests.push(args);
  const click = (mode) =>
    card._click({
      target: {
        closest: () => ({
          dataset: { action: "mode", entity: room.entity_id, mode },
        }),
      },
    });
  click("heat");
  click("off");
  click("cool");
  click("auto");
  assert.equal(requests.length, 2);
  assert.equal(requests[0][2].hvac_mode, "heat");
  assert.equal(requests[1][2].hvac_mode, "off");
  room.attributes.schedule_id = 1;
  click("auto");
  assert.equal(requests[2][3], true);
  card._render();
  assert.doesNotMatch(card.shadowRoot.innerHTML, /<select/);
  assert.match(card.shadowRoot.innerHTML, /aria-pressed="true"/);
});
test("temperature service lifecycle preserves the focused editor and retains the latest queued edit", async () => {
  const { card, calls, states } = setup();
  card._render();
  const markup = card.shadowRoot.innerHTML;
  const input = { dataset: { field: "temperature" }, value: "22" };
  card.shadowRoot.activeElement = input;
  let complete;
  card._hass.callService = (...args) => {
    calls.push(args);
    if (calls.length === 1)
      return new Promise((resolve) => {
        complete = resolve;
      });
    return Promise.resolve();
  };
  const room = states["climate.bedroom"];
  const first = card._service(room, "set_temperature", { temperature: 22 });
  await card._service(room, "set_temperature", { temperature: 22.5 });
  await card._service(room, "set_temperature", { temperature: 23 });
  assert.equal(card.shadowRoot.innerHTML, markup);
  complete();
  await first;
  assert.equal(calls.length, 2);
  assert.equal(calls[1][2].temperature, 23);
  assert.equal(card.shadowRoot.activeElement, input);
  assert.equal(card.shadowRoot.innerHTML, markup);
  card.shadowRoot.activeElement = null;
  card._render();
  // The hub may still report the old target until its next poll.
  assert.match(card.shadowRoot.innerHTML, /value="23"/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-action="schedule"/);
  assert.match(card.shadowRoot.innerHTML, /data-mode="auto"/);
  room.attributes.temperature = 23;
  card._render();
  assert.equal(card._targets.size, 0);
});
test("failed temperature command clears optimistic target and reports failure", async () => {
  const { card, states } = setup();
  card._hass.callService = async () => {
    throw Error("hub unavailable");
  };
  await card._service(states["climate.bedroom"], "set_temperature", {
    temperature: 23,
  });
  assert.equal(card._targets.size, 0);
  assert.equal(card._busy, false);
  assert.match(card._error, /hub unavailable/);
});

test("temperatures use the configured Celsius or Fahrenheit unit", () => {
  const { card } = setup();
  assert.equal(card._temperature(21.6), "21.6°C");
  card._hass.config.unit_system.temperature = "°F";
  assert.equal(card._temperature(70.9), "70.9°F");
  assert.equal(card._temperature(null), "—");
});

test("all supported device types use native domain, device-class and state colours", () => {
  const { card } = setup();
  const color = (entity_id, state, device_class) =>
    card._nativeStateColor({ entity_id, state, attributes: { device_class } });
  assert.match(
    color("climate.room", "auto"),
    /^var\(--state-climate-auto-color,var\(--state-climate-active-color,var\(--state-active-color/,
  );
  assert.match(
    color("cover.shutter", "closed", "shutter"),
    /^var\(--state-cover-shutter-closed-color,var\(--state-cover-closed-color,var\(--state-cover-inactive-color/,
  );
  assert.match(
    color("light.lamp", "on", "light"),
    /^var\(--state-light-light-on-color,var\(--state-light-on-color,var\(--state-light-active-color/,
  );
  assert.match(
    color("switch.socket", "on", "outlet"),
    /^var\(--state-switch-outlet-on-color,var\(--state-switch-on-color,var\(--state-switch-active-color/,
  );
  assert.match(
    color("water_heater.boiler", "Auto"),
    /^var\(--state-water_heater-auto-color,var\(--state-water_heater-active-color/,
  );
  assert.equal(
    color("switch.socket", "unavailable"),
    "var(--state-unavailable-color,var(--disabled-text-color))",
  );
});

test("unconfigured RGB lights use the same contrast-adjusted colour as native Tile cards", () => {
  const { card } = setup();
  const light = {
    entity_id: "light.lamp",
    state: "on",
    attributes: { rgb_color: [255, 255, 255] },
  };
  assert.equal(card._contentColor(light, "fallback"), "#e1e1e1");
  light.attributes.rgb_color = [255, 0, 0];
  assert.equal(card._contentColor(light, "fallback"), "#ff0000");
  card.setConfig({ device_options: { "light.lamp": { color: "primary" } } });
  assert.equal(card._contentColor(light, "fallback"), "var(--primary-color)");
});

test("cooling climate rooms use cooling status and icon with the native entity state colour", () => {
  const { card, states } = setup();
  const room = states["climate.bedroom"];
  room.state = "auto";
  room.attributes.hvac_action = "cooling";
  room.attributes.hvac_modes.push("cool");
  card.setConfig({ device_types: ["heating"] });
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /class="room cooling/);
  assert.match(html, /icon="mdi:snowflake"/);
  assert.match(
    html,
    /--room-state-color:var\(--state-climate-auto-color,var\(--state-climate-active-color,var\(--state-active-color/,
  );
  assert.match(html, /data-mode="cool"[^>]*aria-label="Cool"/);
  assert.match(html, /1 of 3 rooms cooling · 1 unavailable/);
});

test("heating room icons distinguish active heating from idle", () => {
  const { card } = setup();
  card.setConfig({ device_types: ["heating"] });
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /data-room-icon="climate\.bedroom" icon="mdi:radiator"/);
  assert.match(
    html,
    /data-room-icon="climate\.lounge" icon="mdi:radiator-disabled"/,
  );
});

test("external temperature feedback badges link the Wiser, external and delta histories", () => {
  const { card, states, calls } = setup();
  const room = states["climate.bedroom"];
  Object.assign(room.attributes, {
    is_external_temperature_feedback: true,
    external_temperature_sensor: "sensor.external_temperature",
    external_temperature_available: true,
    external_temperature_delta_entity_id: "sensor.bedroom_delta",
  });
  states["sensor.external_temperature"] = {
    entity_id: "sensor.external_temperature",
    state: "19.5",
    attributes: {
      friendly_name: "External <sensor>",
      unit_of_measurement: "°C",
    },
  };
  states["sensor.bedroom_delta"] = {
    entity_id: "sensor.bedroom_delta",
    state: "-0.5",
    attributes: { unit_of_measurement: "°C" },
  };
  let navigation;
  card._runAction = (source, action) => {
    navigation = { source, action };
  };
  card.setConfig({ entities: [room.entity_id] });
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="external-temperature-history"/,
  );
  assert.match(card.shadowRoot.innerHTML, /class="state-icon-container"/);
  assert.match(
    card.shadowRoot.innerHTML,
    /<ha-tile-badge><ha-icon icon="mdi:thermometer"><\/ha-icon><\/ha-tile-badge>/,
  );
  assert.match(card.shadowRoot.innerHTML, /External &lt;sensor&gt;/);
  const button = {
    dataset: { action: "external-temperature-history", entity: room.entity_id },
  };
  card._click({ target: { closest: () => button } });
  assert.equal(navigation.source, room);
  assert.equal(navigation.action.action, "navigate");
  assert.equal(
    decodeURIComponent(navigation.action.navigation_path),
    "/history?entity_id=climate.bedroom,sensor.external_temperature,sensor.bedroom_delta",
  );
  assert.equal(calls.length, 0);

  for (const attributes of [
    { is_passive: true, target_temp_low: 18, target_temp_high: 22 },
    { is_passive: false },
  ]) {
    Object.assign(room.attributes, attributes);
    card.setConfig({
      entities: [room.entity_id],
      device_options: {
        [room.entity_id]: {
          temperature_focus: "none",
          hide_state: true,
          secondary_status: {
            entity: "sensor.external_temperature",
            state_content: ["state"],
          },
        },
      },
    });
    assert.match(
      card.shadowRoot.innerHTML,
      /data-action="external-temperature-history"/,
    );
  }
  const event = {
    target: {
      closest: (selector) =>
        selector === "button[data-action='external-temperature-history']"
          ? button
          : null,
    },
  };
  assert.equal(card._interactionTarget(event), null);
});

test("external temperature badges reflect stale sources and missing delta entities without guessing assignments", () => {
  const { card, states } = setup();
  const room = states["climate.bedroom"];
  Object.assign(room.attributes, {
    is_external_room_control: true,
    external_climate_entities: ["climate.other"],
  });
  assert.equal(card._externalTemperature(room), null);
  Object.assign(room.attributes, {
    is_external_temperature_feedback: true,
    external_temperature_sensor: "sensor.external_temperature",
    external_temperature_available: false,
    external_temperature_delta_entity_id: "sensor.missing_delta",
  });
  states["sensor.external_temperature"] = {
    entity_id: "sensor.external_temperature",
    state: "unknown",
    attributes: {},
  };
  card.setConfig({ entities: [room.entity_id] });
  assert.match(
    card.shadowRoot.innerHTML,
    /class="external-temperature-badge unavailable"/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /<ha-tile-badge><ha-icon icon="mdi:thermometer-alert"><\/ha-icon><\/ha-tile-badge>/,
  );
  assert.match(card.shadowRoot.innerHTML, /unavailable or stale/);
  assert.equal(
    card._externalTemperature(room).history.join(","),
    "climate.bedroom,sensor.external_temperature",
  );
  states["sensor.external_temperature"].state = "20";
  assert.equal(card._externalTemperature(room).available, false);
  room.attributes.external_temperature_available = true;
  assert.equal(card._externalTemperature(room).available, true);
  states["sensor.external_temperature"].state = "unavailable";
  assert.equal(card._externalTemperature(room).available, false);
  delete states["sensor.external_temperature"];
  assert.equal(card._externalTemperature(room).history.length, 0);
  assert.match(card._roomIconMarkup(room, "mdi:radiator", "Idle"), /disabled>/);
  let navigated = false;
  card._runAction = () => {
    navigated = true;
  };
  card._openExternalTemperatureHistory(room);
  assert.equal(navigated, false);
  room.attributes.external_temperature_sensor = "javascript:alert(1)";
  assert.equal(card._externalTemperature(room), null);
  room.attributes.external_temperature_sensor = "sensor.external_temperature";
  room.attributes.is_external_temperature_feedback = false;
  assert.equal(card._externalTemperature(room), null);
});

test("optional heating glow appears only while a configured room is actively heating", () => {
  const { card, states } = setup();
  card.setConfig({
    device_types: ["heating"],
    device_options: {
      "climate.bedroom": { show_heating_glow: true },
      "climate.lounge": { show_heating_glow: true },
    },
  });
  const classes = (html) =>
    new Map(
      [...html.matchAll(/data-entity="([^"]+)" class="room ([^"]*)"/g)].map(
        (match) => [match[1], match[2]],
      ),
    );
  let rendered = classes(card.shadowRoot.innerHTML);
  assert.match(rendered.get("climate.bedroom"), /heating-glow/);
  assert.doesNotMatch(rendered.get("climate.lounge"), /heating-glow/);
  assert.match(
    card.shadowRoot.innerHTML,
    /\.room\.heating-glow \{[^]*radial-gradient/,
  );

  states["climate.bedroom"].attributes.hvac_action = "idle";
  card._render();
  rendered = classes(card.shadowRoot.innerHTML);
  assert.doesNotMatch(rendered.get("climate.bedroom"), /heating-glow/);
});

test("heating glow levels preserve existing settings and save the three-way selector", () => {
  const { card, Editor } = setup();
  const id = "climate.bedroom";
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  for (const [value, expected] of [
    [true, "low"],
    [false, "off"],
    ["off", "off"],
    ["low", "low"],
    ["high", "high"],
  ]) {
    const config = {
      entities: [id],
      device_options: { [id]: { show_heating_glow: value } },
    };
    card.setConfig(config);
    const classes = card.shadowRoot.innerHTML.match(
      /data-entity="climate.bedroom" class="([^"]*)"/,
    )[1];
    assert.equal(classes.includes("heating-glow"), expected !== "off");
    assert.equal(classes.includes("heating-glow-high"), expected === "high");
    editor.setConfig(config);
    editor._selectRoom(id);
    assert.equal(editor._roomForm.data.show_heating_glow, expected);
  }
  const schema = editor._roomForm.schema[0].schema.flatMap(
    (row) => row.schema || [],
  );
  const glow = schema.find((field) => field.name === "show_heating_glow");
  assert.equal(
    glow.selector.button_toggle.options.map((option) => option.label).join(","),
    "Off,Low,High",
  );
  for (const level of ["low", "high", "off"]) {
    editor._roomForm.listeners["value-changed"]({
      stopPropagation() {},
      detail: { value: { ...editor._roomForm.data, show_heating_glow: level } },
    });
    const config = editor.lastEvent.detail.config;
    card.setConfig(config);
    assert.equal(
      config.device_options[id]?.show_heating_glow,
      level === "off" ? undefined : level,
    );
  }
});

test("card editors share entity discovery and hidden hub selectors skip config entry discovery", async () => {
  const { card, Editor } = setup();
  let entityRegistryCalls = 0;
  let configEntryCalls = 0;
  const hass = {
    ...card._hass,
    connection: {},
    callWS: async (message) => {
      if (message.type === "config/entity_registry/list") {
        entityRegistryCalls += 1;
        return card._entries;
      }
      configEntryCalls += 1;
      return [];
    },
  };
  const editors = [new Editor(), new Editor()];
  for (const editor of editors) {
    editor.hideHubSelector = true;
    editor.setConfig({});
    editor.hass = hass;
  }

  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(entityRegistryCalls, 1);
  assert.equal(configEntryCalls, 0);
  assert.equal(
    editors.every((editor) => editor._entries === card._entries),
    true,
  );
});

test("closing the editor cancels stale layout retries", async () => {
  const { Editor } = setup();
  const editor = new Editor();
  editor.isConnected = true;
  let finishLayout;
  const pending = new Promise((resolve) => {
    finishLayout = resolve;
  });
  await new Promise((started) => {
    editor._styleTemperatureFocus = () => {
      started();
      return pending;
    };
    editor._scheduleContentLayout();
  });
  editor.disconnectedCallback();
  finishLayout(false);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(editor._contentLayoutTimer, undefined);
});

test("small native pills support both Home Assistant size APIs", async () => {
  const { Editor } = setup();
  const editor = new Editor();
  for (const [initial, expected] of [
    ["medium", "small"],
    ["small", "small"],
    ["m", "s"],
    ["s", "s"],
  ]) {
    const group = {
      size: initial,
      setAttribute(name, value) {
        this[name] = value;
      },
    };
    const root = {
      querySelector: (selector) =>
        selector === "ha-button-toggle-group" ? group : undefined,
    };
    await editor._useSmallNativePill({ shadowRoot: root });
    assert.equal(group.size, expected);
  }
});

test("header spacing centres the visible switch rather than its padded native wrapper", async () => {
  const { Editor } = setup();
  const editor = new Editor();
  const toggle = { style: {} };
  const field = {
    style: {},
    shadowRoot: {
      querySelector: (q) => (q === "ha-switch" ? toggle : undefined),
    },
  };
  const root = { style: {}, children: [field] };
  editor._modeForm.shadowRoot = { querySelector: () => root };
  await editor._compactHeaderSettings();
  assert.equal(root.style.gridAutoRows, "48px");
  assert.equal(toggle.style.minHeight, "0");
  assert.equal(toggle.style.height, "auto");
});

test("editor persists the admin-only header control option as a shared card setting", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  const field = editor._modeForm.schema.find(
    (item) => item.name === "admin_only_header_controls",
  );
  const styleField = editor._modeForm.schema.find(
    (item) => item.name === "header_button_style",
  );
  assert.equal(field.label, "Header controls for administrators only");
  assert.equal(styleField.label, "Header control buttons");
  assert.equal(Object.keys(styleField.selector)[0], "button_toggle");
  assert.equal(
    styleField.selector.button_toggle.options
      .map((option) => option.label)
      .join("|"),
    "Icon only|Icon & text",
  );
  assert.equal(editor._modeForm.data.admin_only_header_controls, false);
  assert.equal(editor._modeForm.data.header_button_style, "icon_text");
  assert.match(
    loadCardSource(),
    /ha-form\.configuration-mode\s*\{[^}]*--ha-space-6:\s*var\(--ha-space-1,\s*4px\)/,
  );
  editor._modeForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: {
      value: {
        ...editor._modeForm.data,
        admin_only_header_controls: true,
        header_button_style: "icon_only",
      },
    },
  });
  assert.equal(editor.lastEvent.detail.config.admin_only_header_controls, true);
  assert.equal(editor.lastEvent.detail.config.header_button_style, "icon_only");
  const ordered = card.constructor.orderConfig({
    device_types: ["heating"],
    admin_only_header_controls: true,
    header_button_style: "icon_only",
  });
  assert.equal(ordered.admin_only_header_controls, true);
  assert.equal(ordered.header_button_style, "icon_only");
  assert.ok(
    Object.keys(ordered).indexOf("admin_only_header_controls") <
      Object.keys(ordered).indexOf("device_types"),
  );
  assert.ok(
    Object.keys(ordered).indexOf("header_button_style") <
      Object.keys(ordered).indexOf("device_types"),
  );
});

test("card editor waits for hub titles before exposing discovered hubs", async () => {
  const { card, Editor } = setup();
  let resolveHubs;
  const hubs = new Promise((resolve) => {
    resolveHubs = resolve;
  });
  const hass = {
    ...card._hass,
    connection: {},
    callWS: async (message) =>
      message.type === "config/entity_registry/list" ? card._entries : hubs,
  };
  const editor = new Editor();
  editor.setConfig({});
  editor.hass = hass;

  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(editor._entries, undefined);

  resolveHubs([
    { entry_id: "hub-a", title: "Downstairs hub" },
    { entry_id: "hub-b", title: "Upstairs hub" },
  ]);
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(
    Array.from(
      editor._hubForm.schema[0].selector.select.options,
      (option) => option.label,
    ),
    ["Downstairs hub", "Upstairs hub"],
  );
});

test("room tabs include all detected heating rooms and hide/show without losing tabs", async () => {
  const { card, Editor, states } = setup();
  states["climate.bedroom"].attributes.name = "Bedroom";
  states["climate.lounge"].attributes.name = "Lounge";
  states["climate.offline"].attributes.name = "Spare bedroom";
  const editor = new Editor();
  editor.setConfig({});
  editor.hass = { ...card._hass, callWS: async () => card._entries };
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(editor._form.data.title, "Wiser controls");
  assert.equal(editor._rooms().length, 3);
  assert.match(
    editor._tabs.innerHTML,
    /<ha-icon-button[^>]*data-action="hide"/,
  );
  assert.match(editor._tabs.innerHTML, />Bedroom<\/button>/);
  assert.match(editor._tabs.innerHTML, />Lounge<\/button>/);
  assert.match(editor._tabs.innerHTML, />Spare bedroom<\/button>/);
  assert.doesNotMatch(
    editor._tabs.innerHTML,
    /<button[^>]*data-action="(?:hide|left|right)"/,
  );
  for (const room of editor._rooms()) {
    assert.equal(editor._shown(room.entity_id), true);
    editor._selectedRoom = room.entity_id;
    editor._roomAction("hide");
  }
  card.setConfig(editor.lastEvent.detail.config);
  assert.equal(card._rooms().length, 0);
  assert.equal(editor._rooms().length, 3);
  assert.match(editor._tabs.innerHTML, /hidden-room/);
  editor._selectedRoom = "climate.lounge";
  editor._roomAction("hide");
  card.setConfig(editor.lastEvent.detail.config);
  assert.deepEqual(
    Array.from(card._rooms(), (room) => room.entity_id),
    ["climate.lounge"],
  );
});

test("initial editor selection previews the first device even when it is hidden", async () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor.setConfig({ excluded_entities: ["climate.bedroom"] });
  editor.hass = { ...card._hass, callWS: async () => card._entries };
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(editor._selectedRoom, "climate.bedroom");
  assert.equal(
    editor.lastEvent.detail.config[Symbol.for("wiser-rooms-card-preview-room")],
    "climate.bedroom",
  );
  card.hasAttribute = (name) => name === "editor-preview";
  card.setConfig(editor.lastEvent.detail.config);
  assert.match(
    card.shadowRoot.innerHTML,
    /<section data-key="climate.bedroom"[^>]*preview-selected preview-hidden/,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /<section data-key="climate.lounge"/,
  );
});

test("individual editor separates named device tabs into one row per type", () => {
  const { card, Editor } = setup();
  addLight(card);
  addPlug(card);
  addPlug(card, { name: "Coffee machine" }, "switch.coffee_machine");
  const editor = new Editor();
  editor.setConfig({});
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor._render();
  const html = editor._tabs.innerHTML;
  assert.equal((html.match(/class="room-tab-bar"/g) || []).length, 3);
  assert.equal((html.match(/class="room-tabs named-tabs"/g) || []).length, 3);
  assert.equal(
    (html.match(/class="tab-overflow-indicator (?:left|right)"/g) || []).length,
    6,
  );
  assert.match(html, /class="room-type-label"[^>]*>Heating<\/span>/);
  assert.match(html, /class="room-type-label"[^>]*>Lights<\/span>/);
  assert.match(html, /class="room-type-label"[^>]*>Appliances<\/span>/);
  assert.match(html, />Kitchen light<\/button>/);
  assert.match(html, />Lamp plug<\/button>/);
  assert.match(html, />Coffee machine<\/button>/);
  assert.doesNotMatch(html, />Lounge<\/button>/);
  assert.equal((html.match(/class="room-tools"/g) || []).length, 1);
  assert.doesNotMatch(html, />[1-9]<\/button>/);
});

test("tab overflow indicators reflect remaining scroll in each direction", () => {
  const { Editor } = setup();
  const editor = new Editor();
  const classes = new Set();
  const strip = {
    scrollLeft: 0,
    clientWidth: 300,
    scrollWidth: 700,
    parentElement: {
      classList: {
        toggle(name, enabled) {
          enabled ? classes.add(name) : classes.delete(name);
        },
      },
    },
  };
  editor._updateTabOverflow(strip);
  assert.equal(classes.has("can-scroll-left"), false);
  assert.equal(classes.has("can-scroll-right"), true);
  strip.scrollLeft = 200;
  editor._updateTabOverflow(strip);
  assert.equal(classes.has("can-scroll-left"), true);
  assert.equal(classes.has("can-scroll-right"), true);
  strip.scrollLeft = 400;
  editor._updateTabOverflow(strip);
  assert.equal(classes.has("can-scroll-left"), true);
  assert.equal(classes.has("can-scroll-right"), false);
});

test("tab overflow indicators do not create their own overflow", () => {
  const { Editor } = setup();
  const editor = new Editor();
  const classes = new Set(["can-scroll-left", "can-scroll-right"]);
  const strip = {
    scrollLeft: 24,
    clientWidth: 448,
    scrollWidth: 480,
    parentElement: {
      clientWidth: 500,
      classList: {
        toggle(name, enabled) {
          enabled ? classes.add(name) : classes.delete(name);
        },
      },
    },
  };
  editor._updateTabOverflow(strip);
  assert.equal(classes.has("can-scroll-left"), false);
  assert.equal(classes.has("can-scroll-right"), false);
  assert.equal(strip.scrollLeft, 0);
});

test("tab overflow chevrons smoothly scroll their own row", () => {
  const { Editor } = setup();
  const editor = new Editor();
  let options;
  const strip = {
    clientWidth: 400,
    scrollBy(value) {
      options = value;
    },
  };
  const control = {
    parentElement: {
      querySelector() {
        return strip;
      },
    },
  };
  editor._scrollTabs(control, "right");
  assert.equal(options.left, 300);
  assert.equal(options.behavior, "smooth");
  editor._scrollTabs(control, "left");
  assert.equal(options.left, -300);
  assert.equal(options.behavior, "smooth");
});

test("device selection preserves each tab row scroll position", () => {
  const { Editor } = setup();
  const editor = new Editor();
  const oldStrips = { heating: { scrollLeft: 420 }, plugs: { scrollLeft: 75 } };
  editor._tabs.querySelectorAll = () =>
    Object.entries(oldStrips).map(([deviceType, strip]) => ({
      dataset: { deviceType },
      querySelector() {
        return strip;
      },
    }));
  const positions = editor._tabScrollPositions();
  const newStrips = { heating: { scrollLeft: 0 }, plugs: { scrollLeft: 0 } };
  editor._tabs.querySelectorAll = () =>
    Object.entries(newStrips).map(([deviceType, strip]) => ({
      dataset: { deviceType },
      querySelector() {
        return strip;
      },
    }));
  editor._restoreTabScrollPositions(positions);
  assert.equal(newStrips.heating.scrollLeft, 420);
  assert.equal(newStrips.plugs.scrollLeft, 75);
});

test("mouse tab selection does not focus and scroll the rebuilt tab row", () => {
  const { Editor } = setup();
  const editor = new Editor();
  let focused = 0;
  editor._render = () => {};
  editor._dispatchConfig = () => {};
  editor._tabs.querySelector = () => ({
    focus() {
      focused += 1;
    },
  });
  editor._selectRoom("climate.lounge");
  assert.equal(focused, 0);
  editor._selectRoom("climate.bedroom", true);
  assert.equal(focused, 1);
});

test("duplicate device tab names remain distinct", () => {
  const { card, Editor } = setup();
  addPlug(card, { name: "Smart plug", room: "Kitchen" }, "switch.kitchen_one");
  addPlug(card, { name: "Smart plug", room: "Kitchen" }, "switch.kitchen_two");
  const editor = new Editor();
  editor.setConfig({ device_types: ["plugs"] });
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor._render();
  assert.match(editor._tabs.innerHTML, />Kitchen · Smart plug 1<\/button>/);
  assert.match(editor._tabs.innerHTML, />Kitchen · Smart plug 2<\/button>/);
});

test("room move controls retain selection, persist order and respect boundaries", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor.setConfig({});
  editor._entries = card._entries;
  editor._hass = card._hass;
  editor._render();
  editor._selectedRoom = "climate.lounge";
  editor._roomAction("left");
  card.setConfig(editor.lastEvent.detail.config);
  assert.equal(card._rooms()[0].entity_id, "climate.lounge");
  assert.equal(editor._selectedRoom, "climate.lounge");
  editor._roomAction("left");
  assert.equal(editor._rooms()[0].entity_id, "climate.lounge");
  editor._roomAction("right");
  assert.equal(editor._rooms()[1].entity_id, "climate.lounge");
  const config = editor.lastEvent.detail.config;
  editor.setConfig(config);
  assert.equal(editor._rooms()[1].entity_id, "climate.lounge");
});
test("master editor mode uses one shared room configuration and one preview card", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor.setConfig({
    device_types: ["heating"],
    device_options: {
      "climate.bedroom": {
        name: "Bedroom custom",
        icon: "mdi:bed",
        color: "red",
        show_next_schedule: false,
        features: [
          {
            type: "custom:wiser-secondary-status-feature",
            entity: "climate.bedroom_itrv",
            state_content: ["current_temperature", "temperature"],
          },
          { type: "target-temperature" },
        ],
      },
      "climate.lounge": {
        color: "blue",
        hide_state: false,
        features: [
          {
            type: "custom:wiser-secondary-status-feature",
            entity: "climate.lounge_itrv",
            state_content: ["current_temperature", "temperature"],
          },
        ],
      },
    },
  });
  editor._entries = card._entries;
  editor._hass = card._hass;
  editor._render();
  assert.equal(editor._modeForm.hidden, false);
  assert.equal(
    editor._modeForm.schema.find((item) => item.name === "device_configuration")
      .selector.button_toggle.size,
    "small",
  );
  editor._modeForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { device_configuration: "master" } },
  });
  let config = editor.lastEvent.detail.config;
  assert.equal(config.device_configuration, "master");
  assert.equal(config.master_options_by_type.heating.name, "Bedroom custom");
  assert.equal(config.master_options_by_type.heating.icon, "mdi:bed");
  assert.equal(config.master_options_by_type.heating.color, "red");
  assert.equal(
    JSON.stringify(config.master_options_by_type.heating.features),
    '[{"type":"target-temperature"}]',
  );
  assert.equal(
    JSON.stringify(config.master_options_by_type.heating.secondary_status),
    '{"entities":{"climate.bedroom":"climate.bedroom_itrv","climate.lounge":"climate.lounge_itrv"},"state_content":["current_temperature","temperature"]}',
  );
  assert.equal(
    card._headerItems.call(
      { ...card, _config: config },
      card._hass.states["climate.bedroom"],
    )[0].entity,
    "climate.bedroom_itrv",
  );
  assert.equal(
    card._headerItems.call(
      { ...card, _config: config },
      card._hass.states["climate.lounge"],
    )[0].entity,
    "climate.lounge_itrv",
  );
  assert.equal(
    card._headerItems.call(
      { ...card, _config: config },
      card._hass.states["climate.offline"],
    )[0].entity,
    undefined,
  );
  assert.equal(
    editor._nativeEditor.features.some(
      (feature) => feature.type === "custom:wiser-secondary-status-feature",
    ),
    false,
  );
  assert.equal(
    editor._roomForm.data.secondary_status_content.join(","),
    "current_temperature,temperature",
  );
  assert.equal(
    editor._roomForm.data.secondary_status_room_0,
    "climate.bedroom_itrv",
  );
  assert.equal(
    editor._roomForm.data.secondary_status_room_1,
    "climate.lounge_itrv",
  );
  assert.equal(config.device_options, undefined);
  assert.equal(editor._tabs.hidden, true);
  assert.equal(editor._tabs.innerHTML, "");
  editor._setRoomOptions({ color: "green", hide_state: true });
  editor._setRoomOptions({
    secondary_status: {
      entities: {
        "climate.bedroom": "climate.bedroom_itrv_new",
        "climate.lounge": "climate.lounge_itrv",
      },
      state_content: ["current_temperature"],
    },
  });
  editor._saveNativeFeatures(editor._selectedRoom, [
    { type: "climate-hvac-modes" },
  ]);
  config = editor.lastEvent.detail.config;
  assert.equal(config.master_options_by_type.heating.color, "green");
  assert.equal(config.master_options_by_type.heating.hide_state, true);
  assert.equal(config.device_options, undefined);
  assert.equal(
    JSON.stringify(config.master_options_by_type.heating.features),
    '[{"type":"climate-hvac-modes"}]',
  );
  assert.equal(
    JSON.stringify(config.master_options_by_type.heating.secondary_status),
    '{"entities":{"climate.bedroom":"climate.bedroom_itrv_new","climate.lounge":"climate.lounge_itrv"},"state_content":["current_temperature"]}',
  );
  card.parentElement = { localName: "hui-dialog-edit-card" };
  card.setConfig(config);
  assert.equal(
    (card.shadowRoot.innerHTML.match(/class="room-content(?: [^"]*)?"/g) || [])
      .length,
    1,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /<section[^>]*preview-placeholder/,
  );
  assert.match(card.shadowRoot.innerHTML, /style="--room-columns:1"/);
  const savedMasterConfig = JSON.parse(JSON.stringify(config));
  card.setConfig(savedMasterConfig);
  assert.equal(
    (card.shadowRoot.innerHTML.match(/class="room-content(?: [^"]*)?"/g) || [])
      .length,
    1,
  );
  assert.match(card.shadowRoot.innerHTML, /class="room [^"]*preview-selected/);
  card.setConfig({
    ...savedMasterConfig,
    excluded_entities: ["climate.bedroom"],
    [Symbol.for("wiser-rooms-card-preview-room")]: "climate.bedroom",
  });
  assert.equal(
    (card.shadowRoot.innerHTML.match(/class="room-content(?: [^"]*)?"/g) || [])
      .length,
    1,
  );
  assert.match(card.shadowRoot.innerHTML, /data-key="climate\.bedroom"/);
  card.parentElement = null;
  card.setConfig(savedMasterConfig);
  const dashboardRooms = card._rooms().length;
  assert.equal(
    (card.shadowRoot.innerHTML.match(/class="room-content(?: [^"]*)?"/g) || [])
      .length,
    dashboardRooms,
  );
  assert.equal(
    (card.shadowRoot.innerHTML.match(/class="top[^"]*hide-status/g) || [])
      .length,
    dashboardRooms,
  );
  editor._modeForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { device_configuration: "individual" } },
  });
  config = editor.lastEvent.detail.config;
  assert.equal(config.device_configuration, undefined);
  assert.equal(config.master_options_by_type, undefined);
  assert.equal(config.device_options["climate.bedroom"].color, "green");
  assert.equal(config.device_options["climate.lounge"].color, "green");
  assert.equal(
    config.device_options["climate.bedroom"].secondary_status.entity,
    "climate.bedroom_itrv_new",
  );
  assert.equal(
    config.device_options["climate.lounge"].secondary_status.entity,
    "climate.lounge_itrv",
  );
  assert.equal(
    config.device_options["climate.offline"].secondary_status.entity,
    undefined,
  );
  assert.equal(
    config.device_options["climate.offline"].secondary_status.entities,
    undefined,
  );
  assert.equal(editor._tabs.hidden, false);
});
test("master mode gives each newly added room type clean defaults", () => {
  const { card, Editor } = setup();
  const plug = addPlug(card);
  const editor = new Editor();
  editor._entries = card._entries;
  editor._hass = card._hass;
  editor.setConfig({
    device_types: ["heating"],
    device_options: {
      "climate.bedroom": {
        features: [
          {
            type: "custom:wiser-secondary-status-feature",
            state_content: ["current_temperature"],
          },
          { type: "climate-hvac-modes" },
          { type: "target-temperature" },
        ],
      },
    },
  });
  editor._modeForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { device_configuration: "master" } },
  });
  editor._typeForm.listeners.click({
    target: { closest: () => ({ dataset: { roomType: "plugs" } }) },
  });
  let config = editor.lastEvent.detail.config;
  assert.equal(config.device_configuration, "master");
  assert.deepEqual(Array.from(config.device_types), ["heating", "plugs"]);
  assert.equal(editor._modeForm.hidden, false);
  assert.equal(
    config.master_options_by_type.heating.features[0].type,
    "climate-hvac-modes",
  );
  assert.equal(
    config.master_options_by_type.heating.secondary_status.state_content.join(
      ",",
    ),
    "current_temperature",
  );
  assert.equal(config.master_options_by_type.plugs, undefined);
  assert.match(editor._tabs.innerHTML, />Heating<\/button>/);
  assert.match(editor._tabs.innerHTML, />Appliances<\/button>/);
  assert.match(
    editor._tabs.innerHTML,
    />Heating<\/button>[^]*>Appliances<\/button>/,
  );
  editor._tabs.listeners.click({
    target: { closest: () => ({ dataset: { room: "switch.lamp" } }) },
    stopPropagation() {},
  });
  assert.equal(editor._selectedRoom, "switch.lamp");
  assert.equal(
    editor._nativeEditor.features.map((feature) => feature.type).join(","),
    "toggle",
  );
  assert.equal(editor._roomForm.data.hide_state, false);
  assert.equal(editor._roomForm.data.state_content.join(","), "state");
  editor._setRoomOptions({
    secondary_status: {
      entities: { "switch.lamp": "sensor.lamp_power" },
      state_content: ["state"],
    },
  });
  editor._saveNativeFeatures("switch.lamp", [{ type: "toggle" }]);
  config = editor.lastEvent.detail.config;
  assert.equal(
    JSON.stringify(
      config.master_options_by_type.plugs.secondary_status.entities,
    ),
    '{"switch.lamp":"sensor.lamp_power"}',
  );
  editor._typeForm.listeners.click({
    target: { closest: () => ({ dataset: { roomType: "plugs" } }) },
  });
  assert.equal(
    editor.lastEvent.detail.config.master_options_by_type.plugs,
    undefined,
  );
  editor._typeForm.listeners.click({
    target: { closest: () => ({ dataset: { roomType: "plugs" } }) },
  });
  config = editor.lastEvent.detail.config;
  assert.equal(config.master_options_by_type.plugs, undefined);
  card._config = config;
  assert.equal(card._headerItems(plug).length, 0);
  editor._modeForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { device_configuration: "individual" } },
  });
  config = editor.lastEvent.detail.config;
  assert.equal(
    config.device_options["climate.bedroom"].features
      .map((feature) => feature.type)
      .join(","),
    "climate-hvac-modes,target-temperature",
  );
  assert.equal(
    config.device_options[
      "climate.bedroom"
    ].secondary_status.state_content.join(","),
    "current_temperature",
  );
});
test("master type tabs select a visible representative when the first room is hidden", () => {
  const { card, Editor } = setup();
  addPlug(card);
  const editor = new Editor();
  editor._entries = card._entries;
  editor._hass = card._hass;
  editor.setConfig({
    device_types: ["heating", "plugs"],
    device_configuration: "master",
    excluded_entities: ["climate.bedroom"],
    master_options_by_type: { heating: {}, plugs: {} },
  });
  assert.match(
    editor._tabs.innerHTML,
    /title="Heating" data-room="climate\.lounge"/,
  );
  editor._tabs.listeners.click({
    target: { closest: () => ({ dataset: { room: "climate.lounge" } }) },
  });
  assert.equal(editor._selectedRoom, "climate.lounge");
  assert.match(
    editor._tabs.innerHTML,
    /data-room="climate\.lounge" aria-selected="true"/,
  );
});
test("editor preserves explicit selections and layout when updating title", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor.setConfig({
    entities: ["climate.lounge"],
    grid_options: { columns: 9 },
  });
  editor._entries = card._entries;
  editor._hass = card._hass;
  editor._render();
  editor._changed({
    stopPropagation() {},
    detail: { value: { ...editor._form.data, title: "Upstairs" } },
  });
  card.setConfig(editor.lastEvent.detail.config);
  assert.equal(card._rooms().length, 1);
  assert.equal(card._config.title, "Upstairs");
  assert.equal(card._config.grid_options.columns, 9);
  editor._selectedRoom = "climate.bedroom";
  editor._roomAction("hide");
  card.setConfig(editor.lastEvent.detail.config);
  assert.equal(card._rooms().length, 2);
});

test("editor emits card and room YAML settings in a stable logical order", () => {
  const { Editor, elements } = setup();
  const Card = elements["wiser-controls-card"];
  assert.deepEqual(
    Object.keys(
      Card.orderConfig({
        hubs: ["entry-a"],
        mobile_device_columns: 1,
        device_columns: 3,
        type: "custom:wiser-controls-card",
      }),
    ),
    ["type", "device_columns", "mobile_device_columns", "hubs"],
  );
  const editor = new Editor();
  editor.setConfig({
    grid_options: { columns: "full" },
    device_options: {
      "climate.bedroom": {
        icon_tap_action: { action: "more-info" },
        features: [
          {
            state_content: ["state"],
            entity: "sensor.bedroom",
            type: "custom:wiser-secondary-status-feature",
          },
        ],
        show_next_schedule: true,
        color: "state",
        name: [{ type: "area" }],
      },
    },
    device_configuration: "individual",
    device_order: ["climate.bedroom"],
    excluded_entities: ["climate.lounge"],
    device_types: ["heating"],
    device_columns: 3,
    title: "Heating",
    type: "custom:wiser-controls-card",
  });
  editor._dispatchConfig();
  const config = editor.lastEvent.detail.config;
  assert.deepEqual(Object.keys(config), [
    "type",
    "title",
    "device_columns",
    "device_types",
    "excluded_entities",
    "device_order",
    "device_configuration",
    "device_options",
    "grid_options",
  ]);
  assert.deepEqual(Object.keys(config.device_options["climate.bedroom"]), [
    "secondary_status",
    "features",
    "icon_tap_action",
  ]);
  assert.deepEqual(
    Object.keys(config.device_options["climate.bedroom"].secondary_status),
    ["entity", "state_content"],
  );
});

test("legacy room configuration migrates to the controls card device schema", () => {
  const { card, Editor, elements } = setup();
  const legacy = {
    type: "custom:wiser-rooms-card",
    room_columns: 3,
    mobile_room_columns: 1,
    room_types: ["heating"],
    room_order: ["climate.bedroom"],
    room_configuration: "individual",
    room_options: { "climate.bedroom": { color: "state" } },
  };
  card.setConfig(legacy);
  assert.equal(card._config.type, "custom:wiser-controls-card");
  assert.equal(card._config.device_columns, 3);
  assert.equal(card._config.room_columns, undefined);
  const ordered = elements["wiser-controls-card"].orderConfig(legacy);
  assert.deepEqual(Object.keys(ordered), [
    "type",
    "device_columns",
    "mobile_device_columns",
    "device_types",
    "device_order",
    "device_configuration",
  ]);
  const editor = new Editor();
  editor.setConfig(legacy);
  assert.equal(
    editor.lastEvent.detail.config.type,
    "custom:wiser-controls-card",
  );
  assert.equal(editor.lastEvent.detail.config.device_options, undefined);
  assert.equal(editor.lastEvent.detail.config.room_options, undefined);
});

test("clearing Title in the UI editor removes it from the card", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor.setConfig({});
  editor._entries = card._entries;
  editor._hass = card._hass;
  editor._render();
  editor._changed({
    stopPropagation() {},
    detail: { value: { ...editor._form.data, title: null } },
  });
  const config = editor.lastEvent.detail.config;
  assert.equal(config.title, "");
  assert.equal(editor._form.data.title, "");
  card.setConfig(config);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /<h2>|data-key="header"/);
  card.setConfig({ device_types: ["heating"], title: "" });
  assert.match(
    card.shadowRoot.innerHTML,
    /<header data-key="header" class=""><div><h2>Heating<\/h2>/,
  );
  assert.match(card.shadowRoot.innerHTML, /data-action="follow-schedule"/);
  card.setConfig({ device_types: ["plugs"], title: "" });
  assert.match(card.shadowRoot.innerHTML, /<h2>Appliances<\/h2>/);
  card.setConfig({
    device_types: ["heating"],
    title: "Wiser rooms",
    _panel_hide_title: true,
  });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /<h2>/);
  assert.match(card.shadowRoot.innerHTML, /data-action="follow-schedule"/);
});

test("editor preview shows the selected device plus one device from every available section", () => {
  const { card, Editor } = setup();
  addPlug(card);
  const editor = new Editor();
  editor.setConfig({ device_columns: 5 });
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor._selectRoom("climate.lounge");
  const config = editor.lastEvent.detail.config;
  card.hasAttribute = (name) => name === "editor-preview";
  card.setConfig(config);
  assert.match(
    card.shadowRoot.innerHTML,
    /data-key="climate.lounge"[^>]*class="room  preview-selected"/,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /<section data-key="climate.bedroom"/,
  );
  assert.match(card.shadowRoot.innerHTML, /<section data-key="switch.lamp"/);
  assert.match(card.shadowRoot.innerHTML, /style="--room-columns:1"/);
  assert.equal(
    (card.shadowRoot.innerHTML.match(/class="room-content(?: [^"]*)?"/g) || [])
      .length,
    2,
  );
  editor._selectRoom("switch.lamp");
  card.setConfig(editor.lastEvent.detail.config);
  assert.match(card.shadowRoot.innerHTML, /<section data-key="climate.lounge"/);
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /<section data-key="climate.bedroom"/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /data-key="switch.lamp"[^>]*class="room device-plug powered preview-selected/,
  );
  card.hasAttribute = () => false;
  card._render();
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /class="room  preview-selected"/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /<section data-key="climate.bedroom"/,
  );
  assert.equal(
    Object.getOwnPropertySymbols(JSON.parse(JSON.stringify(config))).length,
    0,
  );
});

function addShutter(card, extra = {}, entity_id = "cover.office") {
  const shutter = {
    entity_id,
    state: "open",
    attributes: {
      name: "Office shutter",
      room: "Office",
      shutter_id: 7,
      current_position: 50,
      supported_features: 15,
      ...extra,
    },
  };
  card._hass.states[shutter.entity_id] = shutter;
  card._entries.push({ entity_id: shutter.entity_id, platform: "wiser" });
  return shutter;
}
function addLight(card, extra = {}, entity_id = "light.kitchen") {
  const light = {
    entity_id,
    state: "on",
    attributes: {
      name: "Kitchen light",
      product_type: "Dimmer",
      room: "Kitchen",
      brightness: 128,
      schedule_id: 3,
      next_schedule_change: "18:00",
      next_schedule_state: "On",
      ...extra,
    },
  };
  card._hass.states[entity_id] = light;
  card._entries.push({
    entity_id,
    platform: "wiser",
    config_entry_id: "hub-a",
  });
  return light;
}
function addPlug(card, extra = {}, entity_id = "switch.lamp") {
  const plug = {
    entity_id,
    state: "on",
    attributes: {
      name: "Lamp plug",
      room: "Lounge",
      output_state: "On",
      schedule_id: 4,
      next_schedule_change: "22:00",
      next_schedule_state: "Off",
      ...extra,
    },
  };
  card._hass.states[entity_id] = plug;
  card._entries.push({
    entity_id,
    platform: "wiser",
    config_entry_id: "hub-a",
  });
  return plug;
}
function addHotWater(
  card,
  extra = {},
  entity_id = "water_heater.opentherm_hot_water",
) {
  const hotWater = {
    entity_id,
    state: "Auto",
    attributes: {
      name: "Wiser HeatHub (058A52) OpenTherm hot water",
      wiser_opentherm_hot_water: true,
      current_temperature: 48,
      temperature: 50,
      min_temp: 35,
      max_temp: 60,
      target_temp_step: 0.5,
      operation_list: ["off", "Manual", "Auto", "Boost 30 Mins"],
      schedule_id: -1000,
      schedule_name: "Hot water",
      next_schedule_event: "2026-10-13T07:00:00+01:00",
      supported_features: 7,
      ...extra,
    },
  };
  card._hass.states[entity_id] = hotWater;
  card._entries.push({
    entity_id,
    platform: "wiser",
    config_entry_id: "hub-a",
    original_name: "OpenTherm hot water",
  });
  return hotWater;
}
function addStoredHotWaterClimate(
  card,
  extra = {},
  entity_id = "climate.stored_hot_water",
) {
  const hotWater = {
    entity_id,
    state: "auto",
    attributes: {
      name: "Stored hot water",
      current_temperature: 48,
      target_temp_low: 45,
      target_temp_high: 55,
      min_temp: 5,
      max_temp: 80,
      target_temp_step: 0.5,
      hvac_modes: ["auto", "heat", "off"],
      hvac_action: "idle",
      preset_modes: ["Advance Schedule", "Cancel Overrides", "Boost 30m"],
      current_control_source: "FromSchedule",
      control_output_state: "Off",
      is_boosted: false,
      is_override: false,
      schedule_id: 9,
      schedule_name: "Hot water",
      next_schedule_datetime: "2026-10-13T07:00:00+01:00",
      next_schedule_temp: "On",
      ...extra,
    },
  };
  card._hass.states[entity_id] = hotWater;
  card._entries.push({
    entity_id,
    platform: "wiser",
    config_entry_id: "hub-a",
  });
  return hotWater;
}
function addStoredHotWaterSwitch(
  card,
  extra = {},
  entity_id = "switch.stored_hot_water",
) {
  const hotWater = {
    entity_id,
    state: "on",
    attributes: { friendly_name: "Stored hot water", ...extra },
  };
  card._hass.states[entity_id] = hotWater;
  card._entries.push({
    entity_id,
    platform: "wiser",
    translation_key: "hot_water",
    config_entry_id: "hub-a",
    device_id: "device-stored-hot-water",
  });
  return hotWater;
}
test("stored hot-water switches render the schedule attributes exposed by the integration", () => {
  const { card } = setup();
  const hotWater = addStoredHotWaterSwitch(card, {
    schedule_id: 9,
    schedule_name: "Hot Water",
    next_day_change: "Tuesday",
    next_schedule_change: "07:00:00",
    next_schedule_datetime: "2026-11-24T07:00:00Z",
    next_schedule_state: "On",
  });
  hotWater.state = "off";
  card.setConfig({ device_types: ["hot_water"] });
  assert.match(card._deviceSchedule(hotWater), /Next .*07:00.* · On/);
  assert.match(card.shadowRoot.innerHTML, /Next .*07:00.* · On/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /No schedule assigned/);

  hotWater.attributes.next_schedule_state = "Off";
  card._render();
  assert.match(card.shadowRoot.innerHTML, /Next .*07:00.* · Off/);
  hotWater.attributes.next_schedule_datetime = "invalid";
  assert.equal(card._deviceSchedule(hotWater), "Next 07:00:00 · Off");
  delete hotWater.attributes.next_schedule_datetime;
  delete hotWater.attributes.next_schedule_change;
  assert.equal(card._deviceSchedule(hotWater), "Hot Water");
  hotWater.attributes.schedule_id = 0;
  card._render();
  assert.equal(card._deviceSchedule(hotWater), "No schedule assigned");
  assert.match(card.shadowRoot.innerHTML, /No schedule assigned/);
});

test("stored hot-water schedules use switch attributes without depending on circuit sensors", () => {
  const { card } = setup();
  const hotWater = addStoredHotWaterSwitch(card);
  card._hass.states["sensor.hot_water"] = {
    entity_id: "sensor.hot_water",
    state: "off",
    attributes: { schedule_id: 9, schedule_name: "Sensor schedule" },
  };
  card._entries.push({
    entity_id: "sensor.hot_water",
    platform: "wiser",
    config_entry_id: "hub-a",
    device_id: "device-stored-hot-water",
  });
  card.setConfig({ device_types: ["hot_water"] });
  assert.equal(card._deviceSchedule(hotWater), "");
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /No schedule assigned|Sensor schedule/,
  );
  hotWater.attributes.schedule_id = 12;
  hotWater.attributes.schedule_name = "Switch schedule";
  assert.equal(card._deviceSchedule(hotWater), "Switch schedule");
  delete card._hass.states["sensor.hot_water"];
  assert.equal(card._deviceSchedule(hotWater), "Switch schedule");
  hotWater.attributes.schedule_id = 0;
  assert.equal(card._deviceSchedule(hotWater), "No schedule assigned");
});
test("appliances show related power usage as their primary reading", () => {
  const { card } = setup();
  addPlug(card);
  const plugEntry = card._entries.find(
    (entry) => entry.entity_id === "switch.lamp",
  );
  plugEntry.device_id = "device-lamp";
  card._hass.states["sensor.lamp_power"] = {
    entity_id: "sensor.lamp_power",
    state: "1360",
    attributes: { device_class: "power", unit_of_measurement: "W" },
  };
  card._entries.push({
    entity_id: "sensor.lamp_power",
    platform: "wiser",
    config_entry_id: "hub-a",
    device_id: "device-lamp",
  });
  card.setConfig({ device_types: ["plugs"] });
  assert.match(card.shadowRoot.innerHTML, /class="temps">1\.36kW<\/div>/);

  card._hass.states["sensor.lamp_power"].state = "42.567";
  card.setConfig({ device_types: ["plugs"] });
  assert.match(card.shadowRoot.innerHTML, /class="temps">42\.57W<\/div>/);

  card._hass.states["sensor.lamp_power"].state = "unavailable";
  card.setConfig({ device_types: ["plugs"] });
  assert.match(card.shadowRoot.innerHTML, /class="temps">On<\/div>/);

  card._hass.states["switch.lamp"].state = "off";
  card._hass.states["sensor.lamp_power"].state = "0";
  card.setConfig({ device_types: ["plugs"] });
  assert.match(card.shadowRoot.innerHTML, /class="temps">Off<\/div>/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="temps">0W<\/div>/);
});
test("card suggestions are offered only for supported Wiser entities", () => {
  const { card, window } = setup();
  addShutter(card);
  addLight(card);
  addPlug(card);
  card._hass.states["sensor.outside"] = {
    entity_id: "sensor.outside",
    state: "12",
    attributes: {},
  };
  card._hass.states["climate.generic"] = {
    entity_id: "climate.generic",
    state: "heat",
    attributes: { hvac_modes: ["heat"] },
  };
  const registration = window.customCards.find(
    (item) => item.type === "wiser-controls-card",
  );
  assert.equal(typeof registration.getEntitySuggestion, "function");
  assert.equal(
    registration.documentationURL,
    "https://github.com/andyblac/wiser-controls-card/wiki",
  );
  for (const entityId of [
    "climate.bedroom",
    "cover.office",
    "light.kitchen",
    "switch.lamp",
  ]) {
    assert.deepEqual(
      JSON.parse(
        JSON.stringify(registration.getEntitySuggestion(card._hass, entityId)),
      ),
      {
        config: { type: "custom:wiser-controls-card", entities: [entityId] },
      },
    );
  }
  assert.equal(
    registration.getEntitySuggestion(card._hass, "sensor.outside"),
    null,
  );
  assert.equal(
    registration.getEntitySuggestion(card._hass, "climate.generic"),
    null,
  );
  assert.equal(
    registration.getEntitySuggestion(card._hass, "climate.missing"),
    null,
  );
});
test("OpenTherm shows the next schedule time and temperature during a timed boost", () => {
  const { card } = setup();
  const hotWater = addHotWater(card, {
    is_boosted: true,
    schedule_name: "OpenTherm Hot Water",
    next_schedule_temp: 47,
  });
  hotWater.state = "Boost 15 Mins";
  card.setConfig({ device_types: ["hot_water"] });
  const schedule =
    /class="next schedule-next"[^>]*><ha-icon icon="mdi:calendar-clock"><\/ha-icon><span>([^<]+)<\/span>/;
  const boostSchedule = card.shadowRoot.innerHTML.match(schedule)?.[1];
  assert.match(boostSchedule, / · 47°C$/);
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /class="next schedule-next"[^>]*>OpenTherm Hot Water<\/div>/,
  );

  hotWater.state = "Auto";
  hotWater.attributes.is_boosted = false;
  card._render();
  assert.equal(card.shadowRoot.innerHTML.match(schedule)?.[1], boostSchedule);

  hotWater.state = "Boost 15 Mins";
  hotWater.attributes.is_boosted = true;
  card.setConfig({
    device_types: ["hot_water"],
    device_options: { [hotWater.entity_id]: { show_next_schedule: false } },
  });
  assert.doesNotMatch(card.shadowRoot.innerHTML, schedule);
});
test("OpenTherm hot water is discovered, rendered, configured and controlled", async () => {
  const { card, calls, Editor, window } = setup();
  const hotWater = addHotWater(card);
  card._hass.states["water_heater.other"] = {
    entity_id: "water_heater.other",
    state: "on",
    attributes: { temperature: 50 },
  };
  card._entries.push({
    entity_id: "water_heater.other",
    platform: "wiser",
    config_entry_id: "hub-a",
  });
  card.setConfig({ device_types: ["hot_water"] });
  assert.deepEqual(
    Array.from(card._rooms(), (state) => state.entity_id),
    [hotWater.entity_id],
  );
  assert.match(card.shadowRoot.innerHTML, /device-hot-water powered/);
  assert.match(card.shadowRoot.innerHTML, /48°C<small> 50°C<\/small>/);
  assert.match(
    card.shadowRoot.innerHTML,
    /class="next schedule-next"[^]*?<ha-icon icon="mdi:calendar-clock"><\/ha-icon><span>[^<]+<\/span>/,
  );
  let nextSchedule = card.shadowRoot.innerHTML.match(
    /class="next schedule-next"[^]*?<span>([^<]*)<\/span>/,
  )?.[1];
  assert.doesNotMatch(nextSchedule, /50°C/);
  hotWater.attributes.next_schedule_temp = 47;
  card._render();
  nextSchedule = card.shadowRoot.innerHTML.match(
    /class="next schedule-next"[^]*?<span>([^<]*)<\/span>/,
  )?.[1];
  assert.match(nextSchedule, / · 47°C$/);
  card.setConfig({
    device_types: ["hot_water"],
    device_options: { [hotWater.entity_id]: { hide_state: true } },
  });
  assert.match(
    card.shadowRoot.innerHTML,
    /class="top aligned-header hide-status[^]*?class="secondary-primary-line"[^]*?class="next schedule-next"/,
  );
  const compactSource = loadCardSource().replace(/\s+/g, "");
  assert.match(
    compactSource,
    /\.secondary-primary-line\.next\{flex:01auto;min-width:0;max-width:none;margin:000auto;/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="resume-hot_water"[^>]*disabled/,
  );
  assert.match(card.shadowRoot.innerHTML, /data-action="all-hot_water-off"/);
  assert.equal(
    window.customCards[0].getEntitySuggestion(card._hass, hotWater.entity_id)
      .config.entities[0],
    hotWater.entity_id,
  );

  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({ device_types: ["hot_water"] });
  editor._selectRoom(hotWater.entity_id);
  assert.match(editor._tabs.innerHTML, />OpenTherm hot water<\/button>/);
  assert.doesNotMatch(editor._tabs.innerHTML, /Wiser HeatHub/);
  assert.equal(
    editor._nativeEditor.features.map((feature) => feature.type).join(","),
    [
      "custom:opentherm-hot-water-control-modes-feature",
      "target-temperature",
      "custom:opentherm-hot-water-control-presets-feature",
    ].join(","),
  );
  assert.equal(
    editor._roomForm.schema[0].schema.some((group) =>
      group.schema?.some((field) => field.name === "temperature_focus"),
    ),
    true,
  );

  const reordered = [
    { type: "custom:opentherm-hot-water-control-presets-feature" },
    { type: "custom:opentherm-hot-water-control-modes-feature" },
    { type: "custom:opentherm-hot-water-control-presets-feature" },
    { type: "target-temperature" },
  ];
  const previousFeatures = editor._nativeEditor.features;
  editor._nativeEditor.listeners["features-changed"]({
    stopPropagation() {},
    detail: { features: reordered },
  });
  assert.equal(
    editor.lastEvent.detail.config.device_options[hotWater.entity_id].features
      .map((feature) => feature.type)
      .join(","),
    [
      "custom:opentherm-hot-water-control-presets-feature",
      "custom:opentherm-hot-water-control-modes-feature",
      "target-temperature",
    ].join(","),
  );
  assert.notEqual(editor._nativeEditor.features, previousFeatures);
  assert.equal(
    editor._nativeEditor.features.map((feature) => feature.type).join(","),
    [
      "custom:opentherm-hot-water-control-presets-feature",
      "custom:opentherm-hot-water-control-modes-feature",
      "target-temperature",
    ].join(","),
  );

  const added = [
    { type: "custom:opentherm-hot-water-control-presets-feature" },
    { type: "target-temperature" },
    { type: "custom:opentherm-hot-water-control-modes-feature" },
  ];
  editor._nativeEditor.features = added.slice(0, 2);
  editor._nativeEditor.listeners["features-changed"]({
    stopPropagation() {},
    detail: { features: added },
  });
  assert.equal(
    editor._nativeEditor.features.map((feature) => feature.type).join(","),
    added.map((feature) => feature.type).join(","),
  );

  card.setConfig(editor.lastEvent.detail.config);
  const previewKeys = [
    ...card.shadowRoot.innerHTML.matchAll(
      /data-key="features-[^"]+-(custom:[^"]+|target-temperature)"/g,
    ),
  ].map((match) => match[1]);
  assert.deepEqual(
    previewKeys,
    added.map((feature) => feature.type),
  );

  await card._allDevicesOff("hot_water");
  assert.equal(
    JSON.stringify(calls.at(-1)),
    JSON.stringify([
      "water_heater",
      "turn_off",
      { entity_id: hotWater.entity_id },
    ]),
  );
  hotWater.state = "Manual";
  await card._resumeSchedules("hot_water");
  assert.equal(
    JSON.stringify(calls.at(-1)),
    JSON.stringify([
      "water_heater",
      "set_operation_mode",
      { entity_id: hotWater.entity_id, operation_mode: "Auto" },
    ]),
  );
});
test("classic Wiser climate and switch hot-water controls share the Hot water section", async () => {
  const { card, calls, Editor } = setup();
  const climate = addStoredHotWaterClimate(card);
  const hotWaterSwitch = addStoredHotWaterSwitch(card);
  const modeSelect = addModeSelect(card, hotWaterSwitch);
  card.setConfig({ device_types: ["hot_water"] });
  assert.deepEqual(
    Array.from(card._rooms(), (state) => state.entity_id),
    [climate.entity_id, hotWaterSwitch.entity_id],
  );
  assert.match(card.shadowRoot.innerHTML, /45°C – 55°C/);
  assert.match(card.shadowRoot.innerHTML, /device-hot-water powered/);

  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({ device_types: ["hot_water"] });
  editor._selectRoom(climate.entity_id);
  assert.equal(
    editor._nativeEditor.features.map((feature) => feature.type).join(","),
    "climate-hvac-modes,target-temperature,climate-preset-modes",
  );
  editor._selectRoom(hotWaterSwitch.entity_id);
  assert.equal(
    editor._nativeEditor.features.map((feature) => feature.type).join(","),
    "toggle",
  );
  assert.equal(
    editor._roomForm.schema[0].schema.some((group) =>
      group.schema?.some((field) => field.name === "temperature_focus"),
    ),
    false,
  );

  await card._allDevicesOff("hot_water");
  assert.equal(
    JSON.stringify(calls),
    JSON.stringify([
      [
        "climate",
        "set_hvac_mode",
        { entity_id: climate.entity_id, hvac_mode: "off" },
      ],
      ["switch", "turn_off", { entity_id: hotWaterSwitch.entity_id }],
    ]),
  );
  climate.state = "heat";
  climate.attributes.is_override = true;
  modeSelect.state = "Manual";
  await card._resumeSchedules("hot_water");
  const resumed = calls.slice(2).map((call) => JSON.stringify(call));
  assert.equal(
    resumed.includes(
      JSON.stringify([
        "climate",
        "set_hvac_mode",
        { entity_id: climate.entity_id, hvac_mode: "auto" },
      ]),
    ),
    true,
  );
  assert.equal(
    resumed.includes(
      JSON.stringify([
        "climate",
        "set_preset_mode",
        { entity_id: climate.entity_id, preset_mode: "Cancel Overrides" },
      ]),
    ),
    true,
  );
  assert.equal(
    resumed.includes(
      JSON.stringify([
        "select",
        "select_option",
        { entity_id: modeSelect.entity_id, option: "Auto" },
      ]),
    ),
    true,
  );
});
function addModeSelect(card, device, state = "Manual") {
  const entry = card._entries.find(
    (item) => item.entity_id === device.entity_id,
  );
  entry.device_id = `device-${device.entity_id}`;
  const entity_id = `select.${device.entity_id.replace(".", "_")}_mode`;
  const select = {
    entity_id,
    state,
    attributes: {
      friendly_name: `${device.attributes.name} Mode`,
      options: ["Auto", "Manual"],
    },
  };
  card._hass.states[entity_id] = select;
  card._entries.push({
    entity_id,
    platform: "wiser",
    config_entry_id: entry.config_entry_id,
    device_id: entry.device_id,
  });
  return select;
}
test("All Heating Shutters filters include only detected Wiser entities", () => {
  const { card, Editor } = setup();
  addShutter(card);
  card._hass.states["cover.other"] = {
    entity_id: "cover.other",
    state: "open",
    attributes: {},
  };
  card._entries.push({ entity_id: "cover.other", platform: "wiser" });
  assert.equal(card._rooms().length, 4);
  card.setConfig({ device_types: ["heating"] });
  assert.equal(card._rooms().length, 3);
  card.setConfig({ device_types: ["shutters"] });
  assert.deepEqual(
    Array.from(card._rooms(), (r) => r.entity_id),
    ["cover.office"],
  );
  assert.match(card.shadowRoot.innerHTML, /data-service="open_cover"/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-field="temperature"/);
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({ device_types: ["shutters"] });
  assert.equal(editor._rooms().length, 1);
  assert.equal(
    Array.from(editor._typeForm.data.device_types).join(","),
    "shutters",
  );
  assert.throws(() => card.setConfig({ device_types: ["invalid"] }));
  assert.throws(() => card.setConfig({ device_types: [] }));
});

test("Show uses compact native buttons and supports multiple device types", () => {
  const { card, Editor } = setup();
  addShutter(card);
  addLight(card);
  addPlug(card);
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  assert.match(
    editor._typeForm.innerHTML,
    /data-room-type="all"[^]*data-room-type="plugs"[^]*data-room-type="heating"[^]*data-room-type="lights"[^]*data-room-type="shutters"/,
  );
  assert.match(
    editor._typeForm.innerHTML,
    /<ha-button[^>]*data-room-type="all"/,
  );
  assert.match(
    editor._typeForm.innerHTML,
    /<ha-button[^>]*variant="brand"[^>]*appearance="filled"[^>]*data-room-type="heating"/,
  );
  assert.match(
    loadCardSource(),
    /\.show-options ha-button\[appearance="filled"\]::part\(base\)[^{]*\{[^}]*border-color:\s*currentColor/,
  );
  assert.match(
    loadCardSource(),
    /\.show-options ha-button\[appearance="outlined"\]::part\(base\)[^{]*\{[^}]*color:\s*var\(--state-inactive-color\);\s*border-color:\s*var\(--state-inactive-color\)/,
  );
  const choose = (roomType) =>
    editor._typeForm.listeners.click({
      target: { closest: () => ({ dataset: { roomType } }) },
    });
  choose("heating");
  assert.equal(
    Array.from(editor.lastEvent.detail.config.device_types).join(","),
    "heating",
  );
  assert.match(
    editor._typeForm.innerHTML,
    /<ha-button[^>]*variant="neutral"[^>]*appearance="outlined"[^>]*data-room-type="all"/,
  );
  choose("shutters");
  assert.equal(
    Array.from(editor.lastEvent.detail.config.device_types).join(","),
    "heating,shutters",
  );
  assert.deepEqual(
    Array.from(editor._rooms(), (room) => room.entity_id),
    ["climate.bedroom", "climate.lounge", "climate.offline", "cover.office"],
  );
  card.setConfig({ device_types: ["heating", "shutters"] });
  assert.match(card.shadowRoot.innerHTML, /data-key="section-heating"/);
  assert.match(card.shadowRoot.innerHTML, /data-key="section-shutters"/);
  choose("heating");
  assert.equal(
    Array.from(editor.lastEvent.detail.config.device_types).join(","),
    "shutters",
  );
  choose("all");
  assert.equal(editor.lastEvent.detail.config.device_types, undefined);
});

test("multi-channel heating exposes an optional visual split into channel sections", () => {
  const { card, Editor, states } = setup();
  states["climate.bedroom"].attributes.hydronic_channel_selection = 1;
  states["climate.lounge"].attributes.hydronic_channel_selection = 2;
  delete states["climate.offline"].attributes.hydronic_channel_selection;
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({ device_types: ["heating"] });
  assert.equal(
    editor._form.schema.some(
      (field) => field.name === "split_heating_channels",
    ),
    true,
  );
  assert.equal(editor._form.data.split_heating_channels, false);
  editor._changed({
    stopPropagation() {},
    detail: { value: { ...editor._form.data, split_heating_channels: true } },
  });
  assert.equal(editor.lastEvent.detail.config.split_heating_channels, true);
  card.setConfig(editor.lastEvent.detail.config);
  const html = card.shadowRoot.innerHTML;
  assert.match(
    html,
    /data-key="section-heating-channel-1"[^]*<h3>Heating channel 1<\/h3>/,
  );
  assert.match(
    html,
    /data-key="section-heating-channel-2"[^]*<h3>Heating channel 2<\/h3>/,
  );
  assert.match(
    html,
    /data-key="section-heating-channel-3"[^]*<h3>Heating — No channel<\/h3>/,
  );
  assert.match(
    html,
    /data-key="rooms-heating-channel-1"[^]*data-key="climate\.bedroom"/,
  );
  assert.match(
    html,
    /data-key="rooms-heating-channel-2"[^]*data-key="climate\.lounge"/,
  );
  assert.match(
    html,
    /data-key="rooms-heating-channel-3"[^]*data-key="climate\.offline"/,
  );
  assert.equal((html.match(/data-action="boost-menu"/g) || []).length, 1);
  assert.throws(() => card.setConfig({ split_heating_channels: "yes" }));
});

test("dashboard cards migrate entity settings into one configuration per hub", () => {
  const { card, Editor } = setup();
  addPlug(card);
  const hubs = [
    { entry_id: "hub-a", title: "Downstairs hub" },
    { entry_id: "hub-b", title: "Upstairs hub" },
  ];
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor._hubs = hubs;
  editor.setConfig({
    type: "custom:wiser-controls-card",
    device_order: [
      "climate.bedroom",
      "climate.offline",
      "switch.lamp",
      "climate.lounge",
    ],
    excluded_entities: ["climate.offline"],
    device_options: {
      "climate.bedroom": { color: "red" },
      "climate.lounge": { color: "blue" },
    },
  });
  assert.equal(
    editor._form.schema.some((field) => field.name === "split_hubs"),
    true,
  );
  assert.equal(editor._form.data.split_hubs, true);
  assert.equal(editor._hubTabs.hidden, false);
  assert.equal(editor._typeForm.hidden, true);
  assert.equal(editor._modeForm.hidden, true);
  assert.equal(editor._roomForm.hidden, true);
  assert.equal(editor._featureList.hidden, true);
  assert.match(
    loadCardSource(),
    /\[hidden\]\s*\{\s*display:\s*none\s*!important;?\s*\}/,
  );
  assert.match(editor._hubTabs.innerHTML, /Downstairs hub/);
  assert.match(editor._hubTabs.innerHTML, /Upstairs hub/);
  assert.deepEqual(
    Array.from(editor._editorRooms(), (room) => room.entity_id),
    ["climate.bedroom", "climate.offline", "switch.lamp"],
  );
  editor._selectEditorHub("hub-b");
  assert.deepEqual(
    Array.from(editor._editorRooms(), (room) => room.entity_id),
    ["climate.lounge"],
  );
  assert.equal(editor.lastEvent.detail.config.split_hubs, true);
  assert.deepEqual(Array.from(editor.lastEvent.detail.config.hubs), [
    "hub-a",
    "hub-b",
  ]);
  assert.deepEqual(
    Array.from(
      editor.lastEvent.detail.config.hub_configs,
      (config) => config.hub,
    ),
    ["hub-a", "hub-b"],
  );
  assert.equal(editor._hubConfigEditor._version.hidden, true);
  assert.equal(
    editor.lastEvent.detail.config.hub_configs[0].device_columns,
    undefined,
  );
  assert.equal(
    editor.lastEvent.detail.config.hub_configs[1].device_columns,
    undefined,
  );
  assert.deepEqual(
    Array.from(editor.lastEvent.detail.config.hub_configs[0].device_order),
    ["climate.bedroom", "climate.offline", "switch.lamp"],
  );
  assert.deepEqual(
    Array.from(editor.lastEvent.detail.config.hub_configs[1].device_order),
    ["climate.lounge"],
  );
  assert.deepEqual(
    Object.keys(editor.lastEvent.detail.config.hub_configs[0].device_options),
    ["climate.bedroom"],
  );
  assert.deepEqual(
    Object.keys(editor.lastEvent.detail.config.hub_configs[1].device_options),
    ["climate.lounge"],
  );
  assert.equal(editor.lastEvent.detail.config.device_order, undefined);
  assert.equal(editor.lastEvent.detail.config.device_options, undefined);

  card._hubs = hubs;
  card.setConfig(editor.lastEvent.detail.config);
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /class="hub-cards"/);
  card.hasAttribute = (name) => name === "editor-preview";
  card._config[Symbol.for("wiser-rooms-card-preview-room")] = "climate.offline";
  const hubPreviewConfig = card._effectiveHubConfig(
    card._hubConfigEntries()[0],
  );
  const hiddenSecondHub = card._hubConfigEntries()[1];
  hiddenSecondHub.config = {
    ...hiddenSecondHub.config,
    excluded_entities: ["climate.lounge"],
  };
  const hiddenHubPreviewConfig = card._effectiveHubConfig(hiddenSecondHub);
  assert.equal(
    hiddenHubPreviewConfig[Symbol.for("wiser-rooms-card-preview-room")],
    undefined,
  );
  const hiddenHubPreview = new card.constructor();
  hiddenHubPreview._updateDOM = function (markup) {
    this.shadowRoot.innerHTML = markup;
  };
  hiddenHubPreview.hasAttribute = (name) => name === "editor-preview";
  hiddenHubPreview._entries = card._entries;
  hiddenHubPreview._hubs = hubs;
  hiddenHubPreview.setConfig(hiddenHubPreviewConfig);
  hiddenHubPreview.hass = card._hass;
  assert.match(
    hiddenHubPreview.shadowRoot.innerHTML,
    /<section data-key="climate.lounge"[^>]*preview-hidden/,
  );
  assert.doesNotMatch(
    hiddenHubPreview.shadowRoot.innerHTML,
    /<section[^>]*preview-selected/,
  );
  const hubPreview = new card.constructor();
  hubPreview._updateDOM = function (markup) {
    this.shadowRoot.innerHTML = markup;
  };
  hubPreview.hasAttribute = (name) => name === "editor-preview";
  hubPreview._entries = card._entries;
  hubPreview._hubs = hubs;
  hubPreview.setConfig(hubPreviewConfig);
  hubPreview.hass = card._hass;
  assert.match(
    hubPreview.shadowRoot.innerHTML,
    /<section data-key="climate.offline"/,
  );
  assert.match(
    hubPreview.shadowRoot.innerHTML,
    /<section data-key="switch.lamp"/,
  );
  assert.doesNotMatch(
    hubPreview.shadowRoot.innerHTML,
    /<section data-key="climate.bedroom"/,
  );
  assert.equal(
    (
      hubPreview.shadowRoot.innerHTML.match(
        /class="room-content(?: [^"]*)?"/g,
      ) || []
    ).length,
    2,
  );
  const plugPreviewConfig = {
    ...hubPreviewConfig,
    excluded_entities: ["climate.bedroom"],
    [Symbol.for("wiser-rooms-card-preview-room")]: "switch.lamp",
    [Symbol.for("wiser-rooms-card-preview-rooms")]: [
      "climate.offline",
      "switch.lamp",
    ],
  };
  hubPreview.setConfig(plugPreviewConfig);
  hubPreview.hass = card._hass;
  assert.match(
    hubPreview.shadowRoot.innerHTML,
    /<section data-key="climate.offline"/,
  );
  assert.match(
    hubPreview.shadowRoot.innerHTML,
    /<section data-key="switch.lamp"[^>]*preview-selected/,
  );
  assert.doesNotMatch(
    hubPreview.shadowRoot.innerHTML,
    /<section data-key="climate.bedroom"/,
  );
  assert.equal(
    (
      hubPreview.shadowRoot.innerHTML.match(
        /class="room-content(?: [^"]*)?"/g,
      ) || []
    ).length,
    2,
  );
  card.hasAttribute = () => false;
  card.setConfig({ ...editor.lastEvent.detail.config, split_hubs: false });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="hub-cards"/);
  assert.match(card.shadowRoot.innerHTML, /data-key="climate\.bedroom"/);
  assert.match(card.shadowRoot.innerHTML, /data-key="climate\.lounge"/);
  assert.match(card.shadowRoot.innerHTML, /data-key="switch\.lamp"/);

  editor._config = {
    ...editor._config,
    split_hubs: false,
    hub_configs: editor._config.hub_configs.map((config) =>
      config.hub === editor._editingHub
        ? { ...config, device_configuration: "master" }
        : config,
    ),
  };
  editor._dispatchConfig();
  card.hasAttribute = (name) => name === "editor-preview";
  card.setConfig(editor.lastEvent.detail.config);
  assert.equal(
    (
      card.shadowRoot.innerHTML.match(/class="room [^"]*preview-selected/g) ||
      []
    ).length,
    1,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /<section[^>]*preview-placeholder/,
  );
  assert.throws(() => card.setConfig({ split_hubs: "yes" }));

  const panelEditor = new Editor();
  panelEditor.hideHubSelector = true;
  panelEditor._hass = card._hass;
  panelEditor._entries = card._entries;
  panelEditor._hubs = hubs;
  panelEditor.setConfig({});
  assert.equal(
    panelEditor._form.schema.some((field) => field.name === "split_hubs"),
    false,
  );
  assert.equal(panelEditor._hubTabs.hidden, true);
});

test("combined hub configuration preserves its explicit device order", () => {
  const { card } = setup();
  card.setConfig({
    hubs: ["hub-a"],
    split_hubs: false,
    hub_configs: [
      {
        hub: "hub-a",
        device_order: ["climate.offline", "climate.bedroom"],
      },
    ],
  });
  assert.deepEqual(
    Array.from(card._rooms(), (room) => room.entity_id),
    ["climate.offline", "climate.bedroom"],
  );
});

test("per-hub editor dispatches its initial hidden device selection to the preview", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor._hubs = [{ entry_id: "hub-a", title: "Downstairs hub" }];
  editor.setConfig({
    type: "custom:wiser-controls-card",
    hubs: ["hub-a"],
    hub_configs: [
      {
        hub: "hub-a",
        device_types: ["heating"],
        excluded_entities: ["climate.bedroom"],
        device_order: ["climate.bedroom", "climate.offline"],
      },
    ],
  });
  assert.equal(editor._hubConfigEditor._selectedRoom, "climate.bedroom");
  assert.equal(editor._selectedRoom, "climate.bedroom");
  assert.equal(
    editor.lastEvent.detail.config[Symbol.for("wiser-rooms-card-preview-room")],
    "climate.bedroom",
  );
});

test("shutter controls call cover services and respect feature and position limits", async () => {
  const { card, calls } = setup();
  const shutter = addShutter(card);
  for (const service of ["open_cover", "stop_cover", "close_cover"])
    await card._shutterService(shutter, service);
  await card._shutterService(shutter, "set_cover_position", 75);
  assert.deepEqual(
    calls.map((call) => call[1]),
    ["open_cover", "stop_cover", "close_cover", "set_cover_position"],
  );
  assert.ok(calls.every((call) => call[0] === "cover"));
  assert.equal(calls[3][2].position, 75);
  await card._shutterService(shutter, "set_cover_position", 101);
  shutter.attributes.supported_features = 1;
  await card._shutterService(shutter, "close_cover");
  shutter.state = "unavailable";
  await card._shutterService(shutter, "open_cover");
  assert.equal(calls.length, 4);
});
test("All off never operates shutters and filtered shutters reject heating calls", async () => {
  const { card, calls } = setup();
  const shutter = addShutter(card);
  await card._allOff();
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call[0] === "climate"));
  await card._service(shutter, "set_temperature", { temperature: 22 });
  card.setConfig({ device_types: ["shutters"] });
  await card._allOff();
  assert.equal(calls.length, 2);
  card.setConfig({ device_types: ["heating"] });
  await card._shutterService(shutter, "open_cover");
  assert.equal(calls.length, 2);
});
test("Shutters filter replaces All off with Close all and closes eligible shutters", async () => {
  const { card, calls } = setup();
  addShutter(card);
  addShutter(card, { name: "Closed shutter" }, "cover.closed").state = "closed";
  addShutter(
    card,
    { name: "Unsupported shutter", supported_features: 1 },
    "cover.unsupported",
  );
  card.setConfig({ device_types: ["shutters"] });
  assert.match(card.shadowRoot.innerHTML, /data-action="all-close"/);
  assert.match(card.shadowRoot.innerHTML, /mdi:window-shutter/);
  assert.match(
    card.shadowRoot.innerHTML,
    /<ha-button[^>]*data-action="all-close"[^>]*>.*<span class="action-label">Close all<\/span><\/ha-button>/,
  );
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-action="all-off"/);
  await card._closeAll();
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "cover");
  assert.equal(calls[0][1], "close_cover");
  assert.equal(calls[0][2].entity_id, "cover.office");
});
test("Close all reports individual shutter failures and releases busy state", async () => {
  const { card, calls } = setup();
  const shutter = addShutter(card);
  card.setConfig({ device_types: ["shutters"] });
  card._hass.callService = async (...args) => {
    calls.push(args);
    throw Error("jammed");
  };
  await card._closeAll();
  assert.equal(calls.length, 1);
  assert.match(card._error, /Office shutter: jammed/);
  assert.equal(card._busy, false);
  shutter.state = "closed";
  card._render();
  assert.match(
    card.shadowRoot.innerHTML,
    /<ha-button[^>]*data-action="all-close"[^>]*disabled/,
  );
});
test("shutter failures are reported and release the busy state", async () => {
  const { card } = setup();
  const shutter = addShutter(card);
  card._hass.callService = async () => {
    throw Error("offline");
  };
  await card._shutterService(shutter, "open_cover");
  assert.match(card._error, /Office shutter.*offline/);
  assert.equal(card._busy, false);
});

test("All renders separate heating and shutter grids while single filters omit headings", () => {
  const { card } = setup();
  addShutter(card);
  card.setConfig({ device_columns: 2 });
  const markup = card.shadowRoot.innerHTML;
  assert.match(markup, /data-key="section-heating"/);
  assert.match(markup, /data-key="section-shutters"/);
  assert.match(markup, /heading-heating/);
  assert.match(markup, /heading-shutters/);
  assert.match(
    markup,
    /heading-heating[^]*?1 of 3 rooms heating · 1 unavailable/,
  );
  assert.match(markup, /heading-shutters[^]*?1 of 1 Shutter open/);
  assert.match(markup, /heading-heating[^]*?data-action="all-off"/);
  assert.match(markup, /heading-shutters[^]*?data-action="all-close"/);
  const header = markup.slice(
    markup.indexOf("<header"),
    markup.indexOf("</header>"),
  );
  assert.doesNotMatch(header, /data-action="all-(?:off|close)"/);
  assert.doesNotMatch(header, /rooms heating|shutters/);
  assert.ok(
    markup.indexOf("rooms-heating") < markup.indexOf("climate.bedroom"),
  );
  assert.ok(
    markup.indexOf("heading-shutters") > markup.indexOf("climate.lounge"),
  );
  assert.ok(
    markup.indexOf("rooms-shutters") <
      markup.indexOf('data-key="cover.office"'),
  );
  card.setConfig({ device_types: ["shutters"] });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-key="heading-/);
  assert.match(
    card.shadowRoot.innerHTML,
    /<header[^]*?1 of 1 Shutter open[^]*?<\/header>/,
  );
});

test("lights and smart plugs are detected, sectioned, filtered and controlled", async () => {
  const { card, calls, Editor } = setup();
  const light = addLight(card);
  const plug = addPlug(card);
  card.setConfig({});
  assert.match(card.shadowRoot.innerHTML, /section-lights[^]*?all-lights-off/);
  assert.match(card.shadowRoot.innerHTML, /section-plugs[^]*?all-plugs-off/);
  assert.match(card.shadowRoot.innerHTML, /Kitchen light/);
  assert.match(card.shadowRoot.innerHTML, /Lamp plug/);
  assert.match(card.shadowRoot.innerHTML, /class="room device-plug powered/);
  await card._deviceService(light, "turn_on", { brightness_pct: 75 });
  await card._deviceService(plug, "turn_off");
  assert.equal(calls[0][0], "light");
  assert.equal(calls[0][1], "turn_on");
  assert.equal(calls[0][2].brightness_pct, 75);
  assert.equal(calls[1][0], "switch");
  assert.equal(calls[1][1], "turn_off");
  await card._allDevicesOff("lights");
  await card._allDevicesOff("plugs");
  assert.equal(calls[2][0], "light");
  assert.equal(calls[2][1], "turn_off");
  assert.equal(calls[3][0], "switch");
  assert.equal(calls[3][1], "turn_off");
  card.setConfig({ device_types: ["lights"] });
  assert.deepEqual(
    Array.from(card._rooms(), (state) => state.entity_id),
    ["light.kitchen"],
  );
  assert.match(card.shadowRoot.innerHTML, /data-action="all-lights-off"/);
  card.setConfig({ device_types: ["plugs"] });
  assert.deepEqual(
    Array.from(card._rooms(), (state) => state.entity_id),
    ["switch.lamp"],
  );
  assert.match(card.shadowRoot.innerHTML, /data-action="all-plugs-off"/);
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({ device_types: ["lights"] });
  assert.equal(editor._rooms()[0].entity_id, "light.kitchen");
  assert.equal(editor._typeForm.schema[0].selector.select.options.length, 6);
  editor._selectRoom("light.kitchen");
  assert.equal(
    editor._nativeEditor.features.map((feature) => feature.type).join(","),
    "toggle,light-brightness",
  );
  editor.setConfig({ device_types: ["plugs"] });
  editor._selectRoom("switch.lamp");
  assert.equal(
    editor._nativeEditor.features.map((feature) => feature.type).join(","),
    "toggle",
  );
  card._nativeReady = true;
  card.setConfig({
    device_types: ["plugs"],
    device_options: { "switch.lamp": { features: [] } },
  });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-action="device"/);
  card.setConfig({ device_types: ["plugs"] });
  assert.match(card.shadowRoot.innerHTML, /data-room-features="switch.lamp"/);
});

test("scheduled shutters lights and plugs can all resume Auto mode", async () => {
  const { card, calls } = setup();
  const shutter = addShutter(card, { schedule_id: 2 });
  const light = addLight(card);
  const plug = addPlug(card);
  const selects = [
    addModeSelect(card, shutter),
    addModeSelect(card, light),
    addModeSelect(card, plug),
  ];
  card.setConfig({});
  for (const type of ["shutters", "lights", "plugs"])
    assert.match(
      card.shadowRoot.innerHTML,
      new RegExp(`data-action="resume-${type}"[^>]*[^]*?Resume schedules`),
    );
  await card._resumeSchedules("shutters");
  await card._resumeSchedules("lights");
  await card._resumeSchedules("plugs");
  assert.equal(calls.length, 3);
  assert.equal(
    calls.every(
      (call) =>
        call[0] === "select" &&
        call[1] === "select_option" &&
        call[2].option === "Auto",
    ),
    true,
  );
  assert.deepEqual(
    calls.map((call) => call[2].entity_id).sort(),
    selects.map((select) => select.entity_id).sort(),
  );
  selects.forEach((select) => {
    select.state = "Auto";
  });
  card.setConfig({ device_types: ["lights"] });
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="resume-lights"[^>]*disabled/,
  );
  selects[2].state = "Manual";
  delete plug.attributes.schedule_id;
  card.setConfig({ device_types: ["plugs"] });
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="resume-plugs"[^>]*disabled/,
  );
});

test("temperature emphasis changes styling, preserves order and persists from editor", () => {
  const { card, Editor } = setup();
  card.setConfig({ entities: ["climate.bedroom"] });
  assert.match(card.shadowRoot.innerHTML, /20°C<small> 21°C<\/small>/);
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  editor._selectRoom("climate.bedroom");
  editor._setRoomOptions({ temperature_focus: "target" });
  card.setConfig(editor.lastEvent.detail.config);
  assert.match(card.shadowRoot.innerHTML, /<small>20°C<\/small> 21°C/);
  assert.equal(editor._roomForm.data.temperature_focus, "target");
  assert.throws(() => card.setConfig({ temperature_focus: "invalid" }));
});

test("features use native objects while omitted features retain defaults", () => {
  const { card, Editor } = setup();
  addShutter(card);
  card.setConfig({});
  assert.match(card.shadowRoot.innerHTML, /data-action="mode"/);
  assert.match(card.shadowRoot.innerHTML, /data-field="temperature"/);
  assert.match(card.shadowRoot.innerHTML, /data-action="advance"/);
  card.setConfig({ features: [] });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="controls"/);
  const editor = new Editor();
  editor.setConfig({});
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor._selectRoom("climate.bedroom");
  editor._saveNativeFeatures("climate.bedroom", [
    { type: "climate-hvac-modes" },
  ]);
  const configured = editor.lastEvent.detail.config;
  assert.equal(
    configured.device_options["climate.bedroom"].features[0].type,
    "climate-hvac-modes",
  );
  card._nativeReady = true;
  card.setConfig(configured);
  assert.match(
    card.shadowRoot.innerHTML,
    /data-room-features="climate\.bedroom"/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /--feature-color:var\(--room-state-color,var\(--state-icon-color\)\)/,
  );
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-field="temperature"/);
});

test("native features retain per-room config and accept new feature types", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({ title: "My rooms" });
  editor._selectRoom("climate.bedroom");
  assert.equal(editor._nativeEditor.context.entity_id, "climate.bedroom");
  assert.equal(
    editor._nativeEditor.features.map((f) => f.type).join(","),
    "climate-hvac-modes,target-temperature,climate-preset-modes",
  );
  const list = [
    { type: "target-temperature" },
    { type: "climate-hvac-modes", hvac_modes: ["auto", "off"] },
    { type: "custom:example-feature", custom_option: 42 },
  ];
  editor._nativeEditor.listeners["features-changed"]({
    stopPropagation() {},
    detail: { features: list },
  });
  editor._setRoomOptions({ temperature_focus: "target" });
  editor._selectRoom("climate.lounge");
  assert.equal(editor._roomForm.data.temperature_focus, "current");
  editor._nativeEditor.listeners["features-changed"]({
    stopPropagation() {},
    detail: { features: [] },
  });
  editor._selectRoom("climate.bedroom");
  assert.equal(editor._roomForm.data.temperature_focus, "target");
  assert.equal(
    JSON.stringify(editor._nativeEditor.features),
    JSON.stringify(list),
  );
  card.setConfig(editor.lastEvent.detail.config);
  assert.equal(card._config.title, "My rooms");
  assert.match(
    card.shadowRoot.innerHTML,
    /data-room-features="climate.bedroom"/,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /data-room-features="climate.lounge"/,
  );
  const host = { dataset: { roomFeatures: "climate.bedroom" } };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "hui-card-features" ? [host] : [];
  card._syncNativeFeatures();
  assert.equal(host.context.entity_id, "climate.bedroom");
  assert.equal(host.hass, card._hass);
  assert.equal(JSON.stringify(host.features), JSON.stringify(list));
});

test("preset feature exposes supported Wiser actions and preserves explicit selections", () => {
  const { card, Editor } = setup();
  const modes = [
    "Advance Schedule",
    "Cancel Overrides",
    "Boost 30m",
    "Boost 1h",
    "Boost 2h",
    "Boost 3h",
  ];
  card._hass.states["climate.bedroom"].attributes.preset_modes = [
    ...modes,
    "Away",
  ];
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  editor._selectRoom("climate.bedroom");
  assert.equal(
    editor._nativeEditor.features.at(-1).preset_modes.join(","),
    modes.join(","),
  );
  editor.setConfig({
    device_options: {
      "climate.bedroom": {
        features: [
          { type: "climate-preset-modes", preset_modes: ["Advance Schedule"] },
        ],
      },
    },
  });
  assert.equal(
    editor._nativeEditor.features[0].preset_modes.join(","),
    "Advance Schedule",
  );
  editor.setConfig({
    device_options: {
      "climate.bedroom": {
        features: [
          { type: "climate-preset-modes", preset_modes: ["Boost 1h"] },
        ],
      },
    },
  });
  assert.equal(
    editor._nativeEditor.features[0].preset_modes.join(","),
    "Boost 1h",
  );
});

test("controls card scopes a responsive boost countdown to its native preset feature", () => {
  const source = loadCardSource();
  assert.match(source, /isControlsCardPresetFeature/);
  assert.match(
    source,
    /\["wiser-controls-card",\s*"wiser-rooms-card"\]\.includes\(\s*host\.localName,?\s*\)/,
  );
  assert.match(source, /hui-climate-preset-modes-card-feature/);
  assert.match(
    source,
    /mode === "full" \? `\$\{name\} · \$\{remaining\}` : remaining/,
  );
  assert.match(
    source,
    /width >= 180 \? "full" : width >= 105 \? "compact" : "icon"/,
  );
  assert.match(source, /boostPresetLayoutTarget/);
  assert.match(source, /requestAnimationFrame/);
  assert.doesNotMatch(source, /_enableBoostPresetCountdown/);
  assert.match(source, /__wiserControlsBoostTimer/);
});

test("Secondary status has its own editor section and is omitted from native features", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  const list = [
    { type: "climate-hvac-modes" },
    { type: "custom:wiser-secondary-status-feature", state_content: ["state"] },
    { type: "target-temperature" },
  ];
  editor.setConfig({
    device_options: { "climate.bedroom": { features: list } },
  });
  let migrated =
    editor.lastEvent.detail.config.device_options["climate.bedroom"];
  assert.equal(
    migrated.features.map((feature) => feature.type).join(","),
    "climate-hvac-modes,target-temperature",
  );
  assert.equal(migrated.secondary_status.state_content.join(","), "state");
  card.setConfig({ device_options: { "climate.bedroom": { features: list } } });
  assert.equal(
    card._config.device_options["climate.bedroom"].features
      .map((feature) => feature.type)
      .join(","),
    "climate-hvac-modes,target-temperature",
  );
  assert.equal(
    card._config.device_options[
      "climate.bedroom"
    ].secondary_status.state_content.join(","),
    "state",
  );
  editor._selectRoom("climate.bedroom");
  assert.equal(
    editor._nativeEditor.features.map((feature) => feature.type).join(","),
    "climate-hvac-modes,target-temperature",
  );
  assert.equal(editor._roomForm.schema[1].name, "secondary_status_section");
  assert.equal(
    editor._roomForm.data.secondary_status_content.join(","),
    "state",
  );
  editor._roomForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: {
      value: {
        ...editor._roomForm.data,
        secondary_status_entity: "climate.lounge",
        secondary_status_content: ["current_temperature"],
        secondary_status_show_labels: true,
      },
    },
  });
  const options =
    editor.lastEvent.detail.config.device_options["climate.bedroom"];
  assert.equal(
    options.features.map((feature) => feature.type).join(","),
    "climate-hvac-modes,target-temperature",
  );
  assert.equal(
    JSON.stringify(options.secondary_status),
    '{"entity":"climate.lounge","state_content":["current_temperature"],"show_labels":true}',
  );
  assert.equal(
    editor._roomForm.hass.states["climate.lounge"].attributes.override_end_time,
    "No override",
  );
  assert.equal(
    editor._roomForm.schema[1].schema[1].selector.ui_state_content.entity_id,
    "climate.lounge",
  );
  card.setConfig(editor.lastEvent.detail.config);
  assert.match(
    card.shadowRoot.innerHTML,
    /data-secondary-status="climate\.lounge"/,
  );
  editor._roomForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: {
      value: {
        ...editor._roomForm.data,
        secondary_status_content: [],
      },
    },
  });
  assert.equal(
    editor.lastEvent.detail.config.device_options["climate.bedroom"]
      .secondary_status.state_content.length,
    0,
  );
  card.setConfig(editor.lastEvent.detail.config);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-secondary-status=/);
});

test("every supported device exposes the same default features that the card renders", () => {
  const { card, Editor } = setup();
  addShutter(card);
  addLight(card);
  addPlug(card);
  const expected = {
    "climate.bedroom":
      "climate-hvac-modes,target-temperature,climate-preset-modes",
    "cover.office": "cover-open-close,cover-position",
    "light.kitchen": "toggle,light-brightness",
    "switch.lamp": "toggle",
  };
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  for (const [id, types] of Object.entries(expected)) {
    editor._selectRoom(id);
    assert.equal(
      editor._nativeEditor.features.map((feature) => feature.type).join(","),
      types,
    );
  }
  card._nativeReady = true;
  card.setConfig({ entities: Object.keys(expected) });
  const markup = card.shadowRoot.innerHTML;
  for (const [id, types] of Object.entries(expected)) {
    assert.equal(
      (
        markup.match(
          new RegExp(`data-room-features="${id.replace(".", "\\.")}"`, "g"),
        ) || []
      ).length,
      types.split(",").length,
    );
  }
  card.setConfig({
    entities: Object.keys(expected),
    device_options: Object.fromEntries(
      Object.keys(expected).map((id) => [id, { features: [] }]),
    ),
  });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-room-features=/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="controls"/);
});

test("native feature edit callback saves to original room after changing tabs", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  editor._selectRoom("climate.bedroom");
  editor._nativeEditor.listeners["edit-detail-element"]({
    stopPropagation() {},
    detail: { subElementConfig: { index: 0 } },
  });
  const detail = editor.lastEvent.detail;
  assert.equal(editor.lastEvent.type, "edit-sub-element");
  assert.equal(detail.context.entity_id, "climate.bedroom");
  editor._selectRoom("climate.lounge");
  detail.saveConfig({ type: "climate-hvac-modes", hvac_modes: ["off"] });
  assert.equal(
    editor._config.device_options["climate.bedroom"].features[0].hvac_modes[0],
    "off",
  );
  assert.equal(editor._config.device_options["climate.lounge"], undefined);
});

test("feature position is configured per room and renders native features inline", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  editor._selectRoom("climate.bedroom");
  assert.equal(editor._featurePositionForm.data.features_position, "bottom");
  editor._featurePositionForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { features_position: "inline" } },
  });
  assert.equal(
    editor.lastEvent.detail.config.device_options["climate.bedroom"]
      .features_position,
    "inline",
  );
  const nativeFeatures = [
    { type: "target-temperature" },
    { type: "climate-hvac-modes" },
    { type: "custom:wiser-next-schedule-feature" },
  ];
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: {
      "climate.bedroom": {
        features_position: "inline",
        features: nativeFeatures,
      },
    },
  });
  assert.match(card.shadowRoot.innerHTML, /class="room-content"/);
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /class="room-content features-inline"/,
  );
  assert.match(card.shadowRoot.innerHTML, /class="features-inline-row"/);
  const compactSource = loadCardSource().replace(/\s+/g, "");
  assert.match(
    compactSource,
    /\.features-inline-row\{display:flex;flex-wrap:wrap;/,
  );
  assert.match(
    compactSource,
    /\.features-inline-row>hui-card-features\{display:block;flex:11calc\(50%-2px\);width:calc\(50%-2px\);min-width:0/,
  );
  assert.match(
    compactSource,
    /@containerroom\(min-width:600px\)\{\.features-inline-row>hui-card-features:not\(\.feature-icon-only\)\{flex-basis:calc\(33\.333%-3px\);width:calc\(33\.333%-3px\)/,
  );
  assert.equal(
    (card.shadowRoot.innerHTML.match(/class="features-inline(?: |")/g) || [])
      .length,
    3,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /class="features-inline"[^>]*data-room-features="climate.bedroom"/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /class="features-inline feature-icon-only"/,
  );
  const host = {
    dataset: { roomFeatures: "climate.bedroom", featureIndex: "1" },
  };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "hui-card-features" ? [host] : [];
  card._syncNativeFeatures();
  assert.equal(host.columns, 1);
  assert.equal(host.features.length, 1);
  assert.equal(host.features[0].type, "climate-hvac-modes");
  assert.throws(() =>
    card.setConfig({
      device_options: { "climate.bedroom": { features_position: "sideways" } },
    }),
  );
});

test("inline passive range temperatures retain enough width for both target controls", () => {
  const { card, states } = setup();
  Object.assign(states["climate.bedroom"].attributes, {
    is_passive: true,
    target_temp_low: 18,
    target_temp_high: 22,
  });
  const options = {
    features_position: "inline",
    features: [{ type: "target-temperature" }, { type: "climate-hvac-modes" }],
  };
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: { "climate.bedroom": options },
  });
  assert.match(
    card.shadowRoot.innerHTML,
    /class="features-inline feature-range"[^>]*data-feature-index="0"/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /class="features-inline"[^>]*data-feature-index="1"/,
  );
  delete states["climate.bedroom"].attributes.target_temp_low;
  delete states["climate.bedroom"].attributes.target_temp_high;
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: { "climate.bedroom": options },
  });
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /<hui-card-features[^>]*feature-range/,
  );
});

test("bottom feature position attaches Next schedule to its previous feature row", () => {
  const { card } = setup();
  const nativeFeatures = [
    { type: "climate-hvac-modes" },
    { type: "custom:wiser-next-schedule-feature" },
    { type: "target-temperature" },
  ];
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: {
      "climate.bedroom": {
        features_position: "bottom",
        features: nativeFeatures,
      },
    },
  });
  assert.equal(
    (card.shadowRoot.innerHTML.match(/class="features-bottom(?: |")/g) || [])
      .length,
    3,
  );
  assert.equal(
    (card.shadowRoot.innerHTML.match(/class="features-bottom-row"/g) || [])
      .length,
    1,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /class="features-bottom-row">.*data-feature-index="0".*data-feature-index="1".*<\/div><hui-card-features[^>]*data-feature-index="2"/,
  );
  const host = {
    dataset: { roomFeatures: "climate.bedroom", featureIndex: "1" },
  };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "hui-card-features" ? [host] : [];
  card._syncNativeFeatures();
  assert.equal(host.columns, 1);
  assert.equal(host.features.length, 1);
  assert.equal(host.features[0].type, "custom:wiser-next-schedule-feature");
});

test("features accept only native objects and retain empty lists", () => {
  const { card, Editor } = setup();
  addShutter(card);
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({
    device_options: {
      "climate.bedroom": { features: [] },
      "cover.office": {
        features: [{ type: "cover-position" }, { type: "cover-open-close" }],
      },
    },
  });
  editor._selectRoom("climate.bedroom");
  assert.equal(editor._nativeEditor.features.length, 0);
  editor._selectRoom("cover.office");
  assert.equal(
    editor._nativeEditor.features.map((f) => f.type).join(","),
    "cover-position,cover-open-close",
  );
  assert.equal(editor._roomForm.hidden, false);
  assert.throws(() => card.setConfig({ features: ["bad"] }));
  assert.throws(() =>
    card.setConfig({
      device_options: { "climate.bedroom": { features: [{}] } },
    }),
  );
});

test("Secondary status renders directly in the card and opens its source entity", () => {
  const { card, states, window } = setup();
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: {
      "climate.bedroom": {
        secondary_status: {
          entity: "climate.lounge",
          state_content: ["current_temperature", "temperature"],
          show_labels: true,
        },
      },
    },
  });
  const html = card.shadowRoot.innerHTML;
  assert.match(
    html,
    /class="secondary-status labelled"[^>]*data-action="secondary-more-info"[^>]*data-entity="climate\.lounge"/,
  );
  assert.match(
    html,
    /class="secondary-status-label">Current temperature<\/span><state-display data-secondary-status="climate\.lounge" data-secondary-content="current_temperature">/,
  );
  assert.doesNotMatch(html, /<wiser-secondary-status-feature/);
  assert.equal(
    window.customCardFeatures.some(
      (feature) => feature.type === "wiser-secondary-status-feature",
    ),
    false,
  );
  const display = {
    dataset: {
      secondaryStatus: "climate.lounge",
      secondaryContent: "temperature",
    },
  };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "state-display[data-secondary-status]" ? [display] : [];
  card._syncNativeFeatures();
  assert.equal(display.stateObj.entity_id, states["climate.lounge"].entity_id);
  assert.equal(display.content[0], "temperature");
  card._click({
    target: {
      closest: () => ({
        dataset: { action: "secondary-more-info", entity: "climate.lounge" },
        disabled: false,
      }),
    },
  });
  assert.equal(card.lastEvent.detail.entityId, "climate.lounge");
});

test("Override end time migrates from Features into Secondary status", () => {
  const { card, states, window } = setup();
  Object.assign(states["climate.bedroom"].attributes, {
    is_override: true,
    next_schedule_datetime: "2099-09-27T12:30:00+01:00",
  });
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: {
      "climate.bedroom": {
        features: [
          { type: "target-temperature" },
          { type: "custom:wiser-override-status-feature" },
        ],
        secondary_status: {
          entity: "climate.lounge",
          state_content: ["current_temperature"],
        },
      },
    },
  });
  const options = card._config.device_options["climate.bedroom"];
  assert.equal(
    options.features.map((feature) => feature.type).join(","),
    "target-temperature",
  );
  assert.equal(
    options.secondary_status.state_content.join(","),
    "current_temperature,override_end_time",
  );
  assert.equal(
    window.customCardFeatures.some(
      (feature) => feature.type === "wiser-override-status-feature",
    ),
    false,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /<wiser-override-status-feature/,
  );
  assert.equal(
    (card.shadowRoot.innerHTML.match(/<hui-card-features /g) || []).length,
    1,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /data-secondary-status="climate\.lounge" data-secondary-content="current_temperature"/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /data-secondary-status="climate\.bedroom" data-secondary-content="override_end_time"/,
  );
  const displays = [
    {
      dataset: {
        secondaryStatus: "climate.lounge",
        secondaryContent: "current_temperature",
      },
    },
    {
      dataset: {
        secondaryStatus: "climate.bedroom",
        secondaryContent: "override_end_time",
      },
    },
  ];
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "state-display[data-secondary-status]" ? displays : [];
  card._syncNativeFeatures();
  assert.equal(displays[0].stateObj.entity_id, "climate.lounge");
  assert.equal(displays[1].stateObj.entity_id, "climate.bedroom");
  assert.notEqual(
    displays[1].stateObj.attributes.override_end_time,
    "No override",
  );
});

test("preset icon countdown keeps the native preset feature without adding a Boost feature", () => {
  const { card, states } = setup();
  const id = "climate.bedroom";
  const preset = {
    type: "climate-preset-modes",
    style: "icons",
    show_boost_remaining: true,
    preset_modes: ["Boost 30m", "Cancel Overrides"],
  };
  const configure = (features) =>
    card.setConfig({
      entities: [id],
      device_options: { [id]: { features, features_position: "inline" } },
    });
  configure([preset]);
  assert.match(
    card._nativeMarkup(states[id]),
    /features-inline feature-preset-icons/,
  );
  assert.doesNotMatch(
    card._nativeMarkup(states[id]),
    /custom:wiser-boost-feature/,
  );
  Object.assign(states[id].attributes, {
    is_boosted: true,
    boost_time_remaining: 12,
  });
  card._render();
  assert.doesNotMatch(
    card._nativeMarkup(states[id]),
    /custom:wiser-boost-feature/,
  );
  assert.equal(card._config.device_options[id].features.length, 1);
  const host = { dataset: { roomFeatures: id, featureIndex: "0" } };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "hui-card-features" ? [host] : [];
  card._syncNativeFeatures();
  assert.equal(host.features[0].type, "climate-preset-modes");
  assert.equal(host.features[0].show_boost_remaining, true);
  configure([{ ...preset, style: "dropdown" }]);
  assert.doesNotMatch(
    card._nativeMarkup(states[id]),
    /custom:wiser-boost-feature/,
  );
  configure([{ ...preset, show_boost_remaining: false }]);
  assert.doesNotMatch(
    card._nativeMarkup(states[id]),
    /custom:wiser-boost-feature/,
  );
  configure([preset]);
  states[id].attributes.is_boosted = false;
  card._render();
  assert.doesNotMatch(
    card._nativeMarkup(states[id]),
    /custom:wiser-boost-feature/,
  );
  states[id].attributes.is_boosted = true;
  states[id].state = "unavailable";
  assert.doesNotMatch(
    card._nativeMarkup(states[id]),
    /custom:wiser-boost-feature/,
  );
});

test("remaining boost time follows the preset icons without replacing the active preset", async () => {
  class PresetFeature {
    _getOptions() {
      return [{ value: "Boost 30m", label: "Boost 30m" }];
    }
    requestUpdate() {}
  }
  const { card, states, context } = setup({ presetFeature: PresetFeature });
  await new Promise((resolve) => setImmediate(resolve));
  const feature = new PresetFeature();
  const { control, properties, stylesheet, countdown } =
    presetSelectFixture(context);
  const hostProperties = {};
  feature.shadowRoot = { querySelector: () => control };
  const host = {
    localName: "wiser-controls-card",
    _hass: card._hass,
    getBoundingClientRect: () => ({ width: 300 }),
    style: {
      setProperty: (key, value) => {
        hostProperties[key] = value;
      },
    },
  };
  feature.getRootNode = () => ({ host });
  feature._config = { style: "icons", show_boost_remaining: true };
  feature._stateObj = states["climate.bedroom"];
  Object.assign(feature._stateObj.attributes, {
    is_boosted: true,
    boost_time_remaining: 29,
    preset_mode: "Boost 30m",
  });
  const update = async () => {
    feature.updated();
    await Promise.resolve();
  };
  try {
    await update();
    assert.equal(properties["--wiser-boost-remaining"], '"29 min"');
    assert.equal(countdown().children[0].icon, "mdi:timer-outline");
    assert.match(stylesheet().textContent, /\.wiser-preset-countdown::after/);
    assert.match(stylesheet().textContent, /flex:0 0 80px/);
    assert.match(
      stylesheet().textContent,
      /color:var\(--secondary-text-color\)/,
    );
    assert.doesNotMatch(stylesheet().textContent, /\.option|display:none/);
    assert.equal(feature._getOptions()[0].label, "Boost 30m");
    control.options = Array.from({ length: 7 }, (_, index) => ({
      value: String(index),
    }));
    await update();
    assert.equal(hostProperties["--wiser-preset-min-width"], "340px");
    feature._stateObj.attributes.boost_time_remaining = 28;
    await update();
    assert.equal(properties["--wiser-boost-remaining"], '"28 min"');
    feature._stateObj.attributes.is_boosted = false;
    await update();
    assert.equal(stylesheet(), undefined);
    assert.equal(countdown(), undefined);
    assert.equal(properties["--wiser-boost-remaining"], undefined);
    assert.equal(hostProperties["--wiser-preset-min-width"], "256px");
    feature._stateObj.attributes.is_boosted = true;
    feature._config.show_boost_remaining = false;
    await update();
    assert.equal(stylesheet(), undefined);
    feature._config = { style: "dropdown", show_boost_remaining: true };
    const options = feature._getOptions();
    assert.match(options[0].label, /(29|28)\s*min/);
    await update();
    assert.equal(stylesheet(), undefined);
  } finally {
    feature.disconnectedCallback();
  }
});

test("preset editor offers the countdown only for Wiser icon mode and preserves native settings", async () => {
  class PresetFeature {
    static async getConfigElement() {
      return {
        setConfig(config) {
          this._config = config;
        },
        _schema: () => [
          { name: "style" },
          { name: "customize_modes", selector: { boolean: {} } },
          { name: "preset_modes" },
        ],
        _computeLabelCallback: (schema) => `Native ${schema.name}`,
      };
    }
    _getOptions() {
      return [];
    }
  }
  const { card } = setup({ presetFeature: PresetFeature });
  // Wait for the native feature registration hook.
  await new Promise((resolve) => setImmediate(resolve));
  const editor = await PresetFeature.getConfigElement();
  editor.hass = card._hass;
  editor.context = { entity_id: "climate.bedroom", wiser_controls: true };
  const config = {
    type: "climate-preset-modes",
    style: "icons",
    preset_modes: ["Boost 30m"],
  };
  editor.setConfig(config);
  const schema = editor._schema();
  assert.equal(schema[1].type, "grid");
  assert.equal(
    schema[1].schema.map((field) => field.name).join(","),
    "customize_modes,show_boost_remaining",
  );
  assert.equal(schema[2].name, "preset_modes");
  assert.equal(
    editor._computeLabelCallback({ name: "show_boost_remaining" }),
    "Show remaining boost time",
  );
  const labelCallback = editor._computeLabelCallback;
  assert.equal(
    labelCallback({ name: "customize_modes" }),
    "Native customize_modes",
  );
  assert.equal(editor._config.preset_modes[0], "Boost 30m");
  editor.setConfig({ ...editor._config, style: "dropdown" });
  assert.equal(
    editor
      ._schema()
      .map((field) => field.name)
      .join(","),
    "style,customize_modes,preset_modes",
  );
  const nativeEditor = await PresetFeature.getConfigElement();
  nativeEditor.hass = card._hass;
  nativeEditor.context = { entity_id: "climate.bedroom" };
  nativeEditor.setConfig(config);
  assert.equal(
    nativeEditor
      ._schema()
      .map((field) => field.name)
      .join(","),
    "style,customize_modes,preset_modes",
  );
});

test("hot-water preset editor supports styles, custom order and the icon-only countdown option", () => {
  const { card, elements } = setup();
  const state = addHotWater(card, {
    operation_list: ["off", "Auto", "Shower", "Comfort"],
    opentherm_presets: [
      { name: "Shower", duration_minutes: 30 },
      { name: "Comfort", duration_minutes: 60 },
    ],
  });
  const editor = new elements["wiser-hot-water-presets-editor"]();
  editor.hass = card._hass;
  editor.context = { entity_id: state.entity_id };
  editor.setConfig({
    type: "custom:opentherm-hot-water-control-presets-feature",
  });
  assert.equal(editor._form.data.style, "dropdown");
  assert.equal(editor._form.schema[1].name, "customize_modes");
  const change = (value) =>
    editor._form.listeners["value-changed"]({
      stopPropagation() {},
      detail: { value },
    });
  change({ style: "icons", customize_modes: true, show_boost_remaining: true });
  assert.equal(
    editor._form.schema[1].schema.map((field) => field.name).join(","),
    "customize_modes,show_boost_remaining",
  );
  assert.equal(editor.lastEvent.detail.config.show_boost_remaining, true);
  assert.equal(
    editor.lastEvent.detail.config.preset_modes.join(","),
    "Shower,Comfort",
  );
  change({
    style: "icons",
    customize_modes: true,
    preset_modes: ["Comfort", "Shower"],
    show_boost_remaining: true,
  });
  assert.equal(
    editor.lastEvent.detail.config.preset_modes.join(","),
    "Comfort,Shower",
  );
  change({
    style: "dropdown",
    customize_modes: true,
    preset_modes: ["Comfort"],
  });
  assert.equal(editor._form.schema[1].name, "customize_modes");
  assert.equal(
    editor.lastEvent.detail.config.preset_modes.join(","),
    "Comfort",
  );
  change({
    style: "icons",
    customize_modes: false,
    show_boost_remaining: false,
  });
  assert.equal(editor.lastEvent.detail.config.preset_modes, undefined);
  assert.equal(editor.lastEvent.detail.config.show_boost_remaining, undefined);
});

test("OpenTherm presets honour Wiser style and order without changing other cards or default settings", async () => {
  class HotWaterPresetFeature {
    constructor() {
      this.style = {};
      this.shadowRoot = {
        querySelector: () => this._wiserIconControl,
        replaceChildren: (style, control) => {
          this.renderedControl = control;
        },
      };
      this._valueChanged = (event) => {
        this.chosenMode = event.detail.value;
      };
    }
    _availableModes() {
      return ["Shower"];
    }
    // This deployed OpenTherm version always renders a dropdown and caches it.
    _render() {
      this.menuModes = this._availableModes(this._stateObj);
      this._select ||= { localName: "ha-control-select-menu" };
      this.renderedControl = this._select;
    }
    requestUpdate() {}
  }
  const { card } = setup({ hotWaterPresetFeature: HotWaterPresetFeature });
  const state = addHotWater(card, {
    operation_list: ["off", "Auto", "Shower", "Comfort"],
    opentherm_presets: [
      { name: "Shower", duration_minutes: 30 },
      { name: "Comfort", duration_minutes: 60 },
    ],
  });
  await new Promise((resolve) => setImmediate(resolve));
  const feature = new HotWaterPresetFeature();
  feature.getRootNode = () => ({
    host: {
      localName: "wiser-controls-card",
      getBoundingClientRect: () => ({ width: 300 }),
    },
  });
  feature._stateObj = state;
  try {
    feature._config = {};
    feature._render();
    assert.equal(feature.renderedControl.localName, "ha-control-select-menu");
    assert.equal(feature.menuModes.join(","), "Shower");
    feature._config = {
      style: "icons",
      preset_modes: ["Comfort", "Shower", "Invalid"],
      show_boost_remaining: true,
    };
    feature._render();
    assert.equal(feature.renderedControl.localName, "ha-control-select");
    assert.equal(
      feature.renderedControl.options.map((option) => option.value).join(","),
      "Comfort,Shower",
    );
    assert.equal(feature.renderedControl.hideOptionLabel, true);
    feature.renderedControl.listeners["value-changed"]({
      detail: { value: "Comfort" },
    });
    assert.equal(feature.chosenMode, "Comfort");
    feature._config.style = "dropdown";
    feature._render();
    assert.equal(feature.renderedControl.localName, "ha-control-select-menu");
    assert.equal(feature.menuModes.join(","), "Comfort,Shower");
    feature.getRootNode = () => ({ host: { localName: "hui-tile-card" } });
    feature._config.style = "icons";
    feature._render();
    assert.equal(feature.renderedControl.localName, "ha-control-select-menu");
    assert.equal(feature.menuModes.join(","), "Shower");
    assert.equal(typeof HotWaterPresetFeature.getConfigElement, "function");
    card.setConfig({
      entities: [state.entity_id],
      device_options: {
        [state.entity_id]: {
          features_position: "inline",
          features: [
            {
              type: "custom:opentherm-hot-water-control-presets-feature",
              style: "icons",
              show_boost_remaining: true,
            },
          ],
        },
      },
    });
    assert.match(
      card._nativeMarkup(state),
      /features-inline feature-preset-icons/,
    );
  } finally {
    feature.disconnectedCallback();
  }
});

test("hot-water preset icons reuse the neutral stopwatch countdown and clear it after boosting", async () => {
  class HotWaterPresetFeature {
    _availableModes() {
      return ["Shower"];
    }
    _presetIcon() {
      return "mdi:shower";
    }
    _render() {}
    requestUpdate() {}
  }
  const { card, context } = setup({
    hotWaterPresetFeature: HotWaterPresetFeature,
  });
  const state = addHotWater(card, {
    is_boosted: true,
    boost_time_remaining: 18,
    operation_list: ["Auto", "Shower"],
    opentherm_presets: [{ name: "Shower", duration_minutes: 30 }],
  });
  state.state = "Shower";
  await new Promise((resolve) => setImmediate(resolve));
  const feature = new HotWaterPresetFeature();
  const {
    control: select,
    properties,
    stylesheet,
    countdown,
  } = presetSelectFixture(context);
  feature.style = {};
  feature._wiserIconControl = select;
  feature.shadowRoot = { querySelector: () => select };
  feature.getRootNode = () => ({
    host: {
      localName: "wiser-controls-card",
      _hass: card._hass,
      getBoundingClientRect: () => ({ width: 300 }),
    },
  });
  feature._stateObj = state;
  feature._config = { style: "icons", show_boost_remaining: true };
  try {
    feature._render();
    await Promise.resolve();
    assert.equal(properties["--wiser-boost-remaining"], '"18 min"');
    assert.equal(countdown().children[0].icon, "mdi:timer-outline");
    assert.equal(select.options[0].icon.icon, "mdi:shower");
    assert.equal(select.options[0].value, "Shower");
    assert.doesNotMatch(stylesheet().textContent, /\.option|display:none/);
    state.attributes.is_boosted = false;
    feature._render();
    await Promise.resolve();
    assert.equal(stylesheet(), undefined);
    assert.equal(countdown(), undefined);
    assert.equal(properties["--wiser-boost-remaining"], undefined);
  } finally {
    feature.disconnectedCallback();
  }
});

test("the header uses hub-reported boost minutes rather than rounding the end time", () => {
  const { card, states, elements, window } = setup();
  Object.assign(states["climate.bedroom"].attributes, {
    is_boosted: true,
    boost_time_remaining: 28,
    boost_end: new Date(Date.now() + 28.5 * 60000).toISOString(),
    preset_modes: ["Boost 30m", "Cancel Overrides"],
  });
  card.setConfig({ entities: ["climate.bedroom"] });
  assert.equal(elements["wiser-boost-feature"], undefined);
  assert.equal(
    window.customCardFeatures.some(
      (feature) => feature.type === "wiser-boost-feature",
    ),
    false,
  );
  assert.match(card.shadowRoot.innerHTML, /next ends in 28 min/);
  assert.match(card.shadowRoot.innerHTML, /<small>28 min<\/small>/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /29 min|29m/);
});

test("Next schedule is an icon feature that advances the schedule", () => {
  const { card, calls, elements, states, window } = setup();
  Object.assign(states["climate.bedroom"].attributes, {
    schedule_id: 1,
    preset_modes: ["Advance Schedule"],
    next_schedule_change: "Sat 21:30",
    next_schedule_temp: 17.5,
    schedule_name: "Evening",
  });
  const Feature = elements["wiser-next-schedule-feature"];
  const feature = new Feature();
  feature.setConfig({ type: "custom:wiser-next-schedule-feature" });
  feature.context = { entity_id: "climate.bedroom" };
  feature.hass = card._hass;
  assert.equal(feature._icon.icon, "mdi:calendar-arrow-right");
  assert.equal(feature._button.disabled, false);
  feature._button.listeners.click({ stopPropagation() {} });
  assert.equal(calls[0][1], "set_preset_mode");
  assert.equal(calls[0][2].preset_mode, "Advance Schedule");
  assert.equal(feature._button.ariaPressed, "false");

  Object.assign(states["climate.bedroom"].attributes, {
    schedule_advanced: true,
    is_override: true,
    preset_modes: ["Advance Schedule", "Cancel Overrides"],
  });
  feature.hass = card._hass;
  assert.equal(feature._button.ariaPressed, "true");
  assert.equal(feature._button.title, "Cancel schedule advance");
  feature._button.listeners.click({ stopPropagation() {} });
  assert.equal(calls[1][2].preset_mode, "Cancel Overrides");
  const entry = window.customCardFeatures.find(
    (f) => f.type === "wiser-next-schedule-feature",
  );
  assert.equal(entry.name, "Next schedule");
  assert.equal(entry.configurable, false);
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: {
      "climate.bedroom": {
        features: [{ type: "custom:wiser-next-schedule-feature" }],
      },
    },
  });
  assert.match(card.shadowRoot.innerHTML, /<hui-card-features /);
  assert.match(card.shadowRoot.innerHTML, /Next Sat 21:30 · 17.5°C/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, />Schedule advanced<\/div>/);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /1 override/);
  assert.match(
    card.shadowRoot.innerHTML,
    /class="next schedule-next"[^]*<ha-icon icon="mdi:calendar-clock"><\/ha-icon><span>Sat 21:30 · 17\.5°C<\/span>/,
  );
  states["climate.bedroom"].state = "heat";
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: {
      "climate.bedroom": {
        features: [{ type: "custom:wiser-next-schedule-feature" }],
      },
    },
  });
  assert.doesNotMatch(card.shadowRoot.innerHTML, /Next Sat 21:30 · 17.5°C/);
});

test("Passive mode is an icon feature that toggles the related room switch", async () => {
  const { card, calls, elements, states, window } = setup();
  states["climate.bedroom"].attributes.is_passive = false;
  states["switch.bedroom_passive_mode"] = {
    entity_id: "switch.bedroom_passive_mode",
    state: "off",
    attributes: { friendly_name: "Bedroom Passive Mode" },
  };
  const climateEntry = card._entries.find(
    (entry) => entry.entity_id === "climate.bedroom",
  );
  climateEntry.device_id = "bedroom-device";
  card._entries.push({
    entity_id: "switch.bedroom_passive_mode",
    platform: "wiser",
    device_id: "bedroom-device",
    translation_key: "passive_mode",
  });
  card._hass.callWS = async () => card._entries;
  const Feature = elements["wiser-passive-mode-feature"];
  const feature = new Feature();
  feature.setConfig({ type: "custom:wiser-passive-mode-feature" });
  feature.context = { entity_id: "climate.bedroom" };
  feature.hass = card._hass;
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(feature._switchId, "switch.bedroom_passive_mode");
  assert.equal(feature._icon.icon, "mdi:thermostat-box");
  assert.equal(feature._button.disabled, false);
  assert.equal(feature._button.title, "Passive mode: Off");
  feature._button.listeners.click({ stopPropagation() {} });
  assert.equal(calls[0][0], "switch");
  assert.equal(calls[0][1], "turn_on");
  assert.equal(calls[0][2].entity_id, "switch.bedroom_passive_mode");
  states["switch.bedroom_passive_mode"].state = "on";
  feature.hass = card._hass;
  assert.equal(feature._button.active, true);
  assert.equal(feature._button.title, "Passive mode: On");
  feature._button.listeners.click({ stopPropagation() {} });
  assert.equal(calls[1][0], "switch");
  assert.equal(calls[1][1], "turn_off");
  assert.equal(calls[1][2].entity_id, "switch.bedroom_passive_mode");
  states["climate.bedroom"].state = "off";
  feature.hass = card._hass;
  assert.equal(feature._button.active, false);
  assert.equal(feature._button.mutedActive, true);
  assert.equal(feature._button.title, "Passive mode: On");
  assert.equal(feature._button.disabled, false);
  const entry = window.customCardFeatures.find(
    (item) => item.type === "wiser-passive-mode-feature",
  );
  assert.equal(entry.name, "Passive mode");
  assert.equal(entry.configurable, false);
  assert.equal(
    entry.isSupported(card._hass, { entity_id: "climate.bedroom" }),
    true,
  );
  assert.equal(
    entry.isSupported(card._hass, { entity_id: "climate.other" }),
    false,
  );
});

test("Secondary status renders under identity only when configured and not as bottom feature", () => {
  const { card } = setup();
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: {
      "climate.bedroom": { secondary_status: { state_content: ["state"] } },
    },
  });
  let html = card.shadowRoot.innerHTML;
  assert.match(html, /class="top has-secondary[^"]*"/);
  assert.match(
    html,
    /class="secondary-primary-line"><span class="status"><span class="status-item"[^>]*><state-display[^>]*><\/state-display><\/span><\/span>[^]*class="next schedule-next"/,
  );
  assert.match(html, /class="secondary-status/);
  assert.doesNotMatch(html, /<hui-card-features /);
  const display = {
    dataset: { secondaryStatus: "climate.bedroom", secondaryContent: "state" },
  };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "state-display[data-secondary-status]" ? [display] : [];
  card._syncNativeFeatures();
  assert.equal(display.stateObj.entity_id, "climate.bedroom");
  assert.equal(display.content[0], "state");
  card.shadowRoot.querySelectorAll = () => [];
  card.setConfig({ entities: ["climate.bedroom"], features: [] });
  html = card.shadowRoot.innerHTML;
  assert.doesNotMatch(
    html,
    /class="top has-secondary"|class="secondary-status/,
  );
  assert.match(
    html,
    /class="top aligned-header[^]*?class="secondary-heading-line"[^]*?class="temps"[^]*?class="secondary-primary-line"[^]*?class="next schedule-next"/,
  );
  const compact = loadCardSource().replace(/\s+/g, "");
  assert.match(
    compact,
    /\.top\.has-secondary,\.top\.aligned-header\{grid-template-columns:38pxminmax\(0,1fr\);align-items:start;min-height:61px\}/,
  );
});

test("Secondary status keeps next schedule beside the primary status", () => {
  const source = loadCardSource();
  const compact = source.replace(/\s+/g, "");
  assert.match(
    source,
    /class="secondary-primary-line"><span class="status">.*<div class="next"/,
  );
  assert.match(
    compact,
    /\.secondary-heading-line,\.secondary-primary-line\{display:flex;align-items:baseline;justify-content:space-between;gap:10px;min-width:0\}/,
  );
  assert.match(
    compact,
    /\.secondary-primary-line\.next\{flex:01auto;min-width:0;max-width:none;margin:000auto;line-height:18px;white-space:normal;overflow:visible;text-overflow:clip;text-align:right\}/,
  );
  assert.match(
    compact,
    /\.secondary-layout\.secondary-status\{min-width:0;line-height:16px\}/,
  );
});

test("Secondary status uses the aligned header layout for every device type", () => {
  const { card } = setup();
  addShutter(card);
  addLight(card);
  addPlug(card);
  for (const id of ["cover.office", "light.kitchen", "switch.lamp"]) {
    card.setConfig({
      entities: [id],
      device_options: {
        [id]: { secondary_status: { state_content: ["state"] } },
      },
    });
    const html = card.shadowRoot.innerHTML;
    assert.match(
      html,
      /class="top has-secondary[^]*?class="secondary-layout"[^]*?class="secondary-primary-line"[^]*?class="secondary-status/,
    );
    assert.doesNotMatch(html, /class="identity"[^]*?class="secondary-status/);
  }
});

test("Secondary status moves onto the primary line when the primary state is hidden", () => {
  const { card } = setup();
  addPlug(card);
  card.setConfig({
    entities: ["switch.lamp"],
    device_options: {
      "switch.lamp": {
        hide_state: true,
        secondary_status: { state_content: ["power"] },
      },
    },
  });
  const html = card.shadowRoot.innerHTML;
  assert.match(
    html,
    /class="top has-secondary hide-status[^]*?class="secondary-primary-line"><span class="status">[^]*?<\/span><button[^>]*class="secondary-status[^]*?<div class="next">/,
  );
  assert.doesNotMatch(html, /<\/div><button[^>]*class="secondary-status/);
});

test("Content options persist per room and change header rendering", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  editor._selectRoom("climate.bedroom");
  editor._roomForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: {
      value: {
        ...editor._roomForm.data,
        name: "Bedroom custom",
        icon: "mdi:bed",
        color: "blue",
        hide_state: true,
        temperature_status: "none",
        show_next_schedule: false,
        show_heating_glow: true,
        state_content: ["current_temperature"],
      },
    },
  });
  const config = editor.lastEvent.detail.config;
  card.setConfig(config);
  assert.match(card.shadowRoot.innerHTML, /Bedroom custom/);
  assert.match(card.shadowRoot.innerHTML, /icon="mdi:bed"/);
  assert.match(card.shadowRoot.innerHTML, /hide-status hide-temps\s+hide-next/);
  assert.match(card.shadowRoot.innerHTML, /class="room heating heating-glow/);
  assert.match(
    card.shadowRoot.innerHTML,
    /--room-native-state-color:var\(--state-climate-auto-color/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /--room-state-color:var\(--blue-color\)/,
  );
  editor._selectRoom("climate.lounge");
  assert.equal(editor._roomForm.data.hide_state, false);
  assert.equal(editor._roomForm.data.temperature_focus, "current");
  assert.equal(editor._roomForm.data.show_temperatures, undefined);
  assert.equal(
    JSON.stringify(editor._roomForm.data.name),
    JSON.stringify([{ type: "area" }]),
  );
  editor._selectRoom("climate.bedroom");
  assert.equal(editor._roomForm.data.name, "Bedroom custom");
  assert.equal(editor._roomForm.data.show_next_schedule, false);
  assert.equal(editor._roomForm.data.show_heating_glow, "low");
  const display = {
    dataset: {
      roomStatus: "climate.bedroom",
      statusContent: "current_temperature",
    },
  };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "state-display[data-room-status]" ? [display] : [];
  card._syncNativeFeatures();
  assert.equal(display.stateObj.entity_id, "climate.bedroom");
  assert.equal(display.content[0], "current_temperature");
});

test("Interactions persist per device and execute configured actions", () => {
  const { card, calls, states, Editor } = setup();
  const actions = {
    tap_action: {
      action: "perform-action",
      perform_action: "light.turn_on",
      data: { brightness_pct: 40 },
    },
    hold_action: { action: "toggle" },
    double_tap_action: { action: "more-info", entity: "climate.lounge" },
  };
  card.setConfig({
    device_options: { "climate.bedroom": { tap_action: actions.tap_action } },
  });
  const button = { dataset: { entity: "climate.bedroom" } };
  card._click({ target: { closest: () => button } });
  assert.equal(calls[0][0], "light");
  assert.equal(calls[0][1], "turn_on");
  assert.equal(calls[0][2].brightness_pct, 40);
  card.setConfig({ device_options: { "climate.bedroom": actions } });
  card._runAction(states["climate.bedroom"], actions.hold_action);
  assert.equal(calls[1][0], "climate");
  assert.equal(calls[1][1], "toggle");
  card._doubleClick({ target: { closest: () => button }, preventDefault() {} });
  assert.equal(card.lastEvent.type, "hass-more-info");
  assert.equal(card.lastEvent.detail.entityId, "climate.lounge");

  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  editor._selectRoom("climate.bedroom");
  const interactionSchema = editor._roomForm.schema[2].schema;
  assert.equal(interactionSchema[0].name, "tap_action");
  assert.equal(interactionSchema[1].type, "divider");
  assert.equal(interactionSchema[2].name, "icon_tap_action");
  assert.equal(interactionSchema[3].type, "optional_actions");
  assert.equal(
    interactionSchema[3].schema.map((field) => field.name).join(","),
    "hold_action,icon_hold_action,double_tap_action,icon_double_tap_action",
  );
  assert.equal(editor._roomForm.data.hold_action, undefined);
  editor._roomForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { ...editor._roomForm.data, ...actions } },
  });
  assert.equal(
    editor.lastEvent.detail.config.device_options["climate.bedroom"].hold_action
      .action,
    "toggle",
  );
  assert.throws(() => card.setConfig({ tap_action: "toggle" }));
});

test("icon interaction uses the native per-domain default action", () => {
  const { card, calls } = setup();
  addLight(card);
  addPlug(card);
  for (const entity of ["light.kitchen", "switch.lamp"]) {
    card._click({
      target: { closest: () => ({ dataset: { entity, interaction: "icon" } }) },
    });
  }
  assert.deepEqual(
    calls.map((call) => `${call[0]}.${call[1]}`),
    ["light.toggle", "switch.toggle"],
  );
});

test("dashboard and panel device cards use the whole card as the primary interaction", () => {
  const { card } = setup();
  const room = card._hass.states["climate.bedroom"];
  const cardElement = { dataset: { entity: room.entity_id } };
  card._click({
    target: {
      closest: (selector) =>
        selector === ".room[data-entity]" ? cardElement : null,
    },
  });
  assert.equal(card.lastEvent.type, "hass-more-info");
  assert.equal(card.lastEvent.detail.entityId, room.entity_id);

  card.lastEvent = undefined;
  card._click({
    target: {
      closest: (selector) =>
        selector === "hui-card-features,input,select,textarea"
          ? {}
          : selector === ".room[data-entity]"
            ? cardElement
            : null,
    },
  });
  assert.equal(card.lastEvent, undefined);

  card.setConfig({ _panel_card_click: true });

  card.lastEvent = undefined;
  const icon = { dataset: { entity: room.entity_id, interaction: "icon" } };
  card._click({
    target: {
      closest: (selector) => (selector === "button,ha-button" ? icon : null),
    },
  });
  assert.equal(card.lastEvent.type, "hass-more-info");
  assert.equal(card.lastEvent.detail.entityId, room.entity_id);

  card.lastEvent = undefined;
  const secondary = {
    dataset: { action: "secondary-more-info", entity: "climate.lounge" },
    disabled: false,
    closest: (selector) =>
      selector === ".room[data-entity]" ? cardElement : null,
  };
  card._click({
    target: {
      closest: (selector) =>
        selector === "button,ha-button"
          ? secondary
          : selector === ".room[data-entity]"
            ? cardElement
            : null,
    },
  });
  assert.equal(card.lastEvent.type, "hass-more-info");
  assert.equal(card.lastEvent.detail.entityId, room.entity_id);
});

test("Content supports native composed names and omits the entity-picture option", () => {
  const { card, Editor } = setup();
  card._hass.formatEntityName = (state, name) =>
    name[0].type === "area" ? "Bedroom area" : state.entity_id;
  card.setConfig({
    device_options: { "climate.bedroom": { name: [{ type: "area" }] } },
  });
  assert.match(card.shadowRoot.innerHTML, /Bedroom area/);
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  editor._selectRoom("climate.bedroom");
  assert.doesNotMatch(
    JSON.stringify(editor._roomForm.schema),
    /show_entity_picture|Show entity picture/,
  );
  const contentSchema = editor._roomForm.schema[0].schema;
  const iconColorIndex = contentSchema.findIndex(
    (item) =>
      item.type === "grid" &&
      item.schema?.some((field) => field.name === "icon"),
  );
  const displayGroupIndex = contentSchema.findIndex(
    (item) => item.column_min_width === "180px",
  );
  const displayGroups = contentSchema.slice(displayGroupIndex, -1);
  assert.equal(displayGroupIndex, iconColorIndex + 1);
  assert.equal(
    displayGroups
      .map((group) => group.schema.map((item) => item.name).join(","))
      .join("|"),
    "temperature_status|temperature_focus|show_next_schedule|show_heating_glow|hide_state",
  );
  assert.equal(
    displayGroups[3].schema[0].label,
    "Show heating background glow",
  );
  assert.equal(displayGroups[4].schema[0].label, "Hide state");
  const temperatureFocus = displayGroups[0].schema[0];
  assert.equal(Object.keys(temperatureFocus.selector)[0], "button_toggle");
  assert.equal(temperatureFocus.label, "Show temperature status");
  assert.equal(temperatureFocus.visible, undefined);
  assert.equal(
    temperatureFocus.selector.button_toggle.options
      .map((option) => option.label)
      .join(","),
    "Current,Target,Both,None",
  );
  assert.equal(displayGroups[1].schema[0].label, "Temperature status focus");
  assert.equal(
    displayGroups[1].schema[0].selector.button_toggle.options
      .map((option) => option.value)
      .join(","),
    "current,target",
  );
  assert.equal(contentSchema.at(-1).name, "state_content");
  assert.match(
    loadCardSource(),
    /ha-form\.room-options\s*\{[^}]*--ha-space-6:\s*var\(--ha-space-1,\s*4px\)/,
  );
});

test("composed name Add preserves current Home Assistant picker contexts", async () => {
  const { card, Editor, states } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  const calls = {};
  const registries = { entities: {}, devices: {}, areas: {}, floors: {} };
  const localize = (key) => key;
  const formatEntityName = () => "Bedroom";
  const picker = {
    entityId: "climate.bedroom",
    _stateObj: states["climate.bedroom"],
    _items: [],
    _getItems(...args) {
      calls.items = args;
      return [{ id: "___area___", primary: "Area" }];
    },
    _validTypes(...args) {
      calls.types = args;
      return new Set(["area"]);
    },
    _setValue() {},
    _formatItem(item) {
      return item.type;
    },
    _pickerValueChanged() {},
    _getPickerValue() {},
    _getFilteredItems() {
      return this._getItems(
        this._stateObj,
        registries,
        localize,
        formatEntityName,
      );
    },
    requestUpdate() {},
  };
  const nativeGetItems = picker._getItems;
  editor._roomForm = {
    updateComplete: Promise.resolve(),
    shadowRoot: {
      querySelector: (selector) =>
        selector === "ha-entity-name-picker" ? picker : undefined,
    },
  };
  await editor._extendNamePicker();
  assert.equal(picker._getItems, nativeGetItems);
  const items = picker._getFilteredItems();
  assert.equal(calls.items.length, 4);
  assert.equal(calls.items[1], registries);
  assert.equal(calls.items[2], localize);
  assert.equal(calls.items[3], formatEntityName);
  assert.equal(items.at(-1).id, "___wiser_name___");
  const types = picker._validTypes(states["climate.bedroom"], registries);
  assert.equal(calls.types.length, 2);
  assert.equal(calls.types[1], registries);
  assert.equal(types.has("wiser_name"), true);
});

test("default entity names use the native Home Assistant formatter", () => {
  const { card, Editor, states } = setup();
  card._hass.formatEntityName = (state, name) =>
    name === undefined
      ? `Native ${state.entity_id}`
      : name?.[0]?.type === "area"
        ? "Native area"
        : String(name);
  card.setConfig({});
  assert.equal(card._name(states["climate.bedroom"]), "Native area");

  const editor = new Editor();
  editor._hass = card._hass;
  assert.equal(
    editor._name(states["climate.bedroom"]),
    "Native climate.bedroom",
  );
  card._hass.formatEntityName = () => "Wiser Bedroom thermostat";
  assert.equal(card._name(states["climate.bedroom"]), "Bedroom thermostat");
  assert.equal(editor._name(states["climate.bedroom"]), "Bedroom thermostat");
});

test("empty composed names fall back to the entity name", () => {
  const { card, states } = setup();
  states["climate.bedroom"].attributes.name = "Bedroom thermostat";
  card._hass.formatEntityName = () => "";
  card.setConfig({
    device_options: { "climate.bedroom": { name: [{ type: "area" }] } },
  });
  assert.equal(card._name(states["climate.bedroom"]), "Bedroom thermostat");
  assert.match(card.shadowRoot.innerHTML, />Bedroom thermostat<\/strong>/);
});

test("Wiser name composed item resolves the dynamic name attribute", () => {
  const { card, states } = setup();
  states["climate.bedroom"].attributes.name = "Lounge";
  card._hass.formatEntityName = (_state, name) =>
    Array.isArray(name)
      ? name.map((item) => item.text || item.type).join(" ")
      : name?.text || "";
  card.setConfig({
    device_options: { "climate.bedroom": { name: [{ type: "wiser_name" }] } },
  });
  assert.equal(card._name(states["climate.bedroom"]), "Lounge");
  assert.match(card.shadowRoot.innerHTML, />Lounge<\/strong>/);
  states["climate.bedroom"].attributes.name = "Living room";
  assert.equal(card._name(states["climate.bedroom"]), "Living room");
});

test("Content, Secondary status, Interactions and Features sections start collapsed", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  assert.equal(
    editor._roomForm.schema
      .map((section) => `${section.name}:${section.type}:${section.expanded}`)
      .join(","),
    "content:expandable:undefined,secondary_status_section:expandable:undefined,interactions:expandable:undefined",
  );
  assert.equal(
    editor._roomForm.schema.map((section) => section.icon).join(","),
    "mdi:text-short,mdi:list-status,mdi:gesture-tap",
  );
  assert.match(
    editor._featureList.innerHTML,
    /<ha-icon[^>]*icon="mdi:list-box"/,
  );
  assert.doesNotMatch(
    editor._featureList.innerHTML,
    /<ha-expansion-panel[^>]*\sexpanded(?:\s|>)/,
  );
});

test("Content name defaults to the room area", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({});
  editor._selectRoom("climate.bedroom");
  assert.equal(
    JSON.stringify(editor._roomForm.data.name),
    JSON.stringify([{ type: "area" }]),
  );
  assert.equal(editor._roomForm.data.state_content.join(","), "hvac_action");
  assert.equal(editor._roomForm.data.secondary_status_content.length, 0);
  assert.equal(
    editor._roomForm.hass.states["climate.bedroom"].attributes
      .override_end_time,
    "No override",
  );
});

test("partial editor section updates preserve unrelated Content settings", () => {
  const { card, Editor } = setup();
  const editor = new Editor();
  editor._hass = card._hass;
  editor._entries = card._entries;
  editor.setConfig({
    device_options: {
      "climate.bedroom": { name: [{ type: "area" }], icon: "mdi:bed" },
    },
  });
  editor._selectRoom("climate.bedroom");
  editor._roomForm.listeners["value-changed"]({
    stopPropagation() {},
    detail: { value: { secondary_status_content: [] } },
  });
  const options =
    editor.lastEvent.detail.config.device_options["climate.bedroom"];
  assert.equal(options.name, undefined);
  assert.equal(options.icon, "mdi:bed");
});

test("status renders exactly the configured state content with useful defaults", () => {
  const { card } = setup();
  card.setConfig({ entities: ["climate.bedroom"] });
  assert.match(
    card.shadowRoot.innerHTML,
    /title="Current action"><state-display data-room-status="climate.bedroom" data-status-content="hvac_action"><\/state-display>/,
  );
  const display = {
    dataset: { roomStatus: "climate.bedroom", statusContent: "hvac_action" },
  };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "state-display[data-room-status]" ? [display] : [];
  card._syncNativeFeatures();
  assert.equal(display.content.join(","), "hvac_action");
  card.setConfig({
    entities: ["climate.bedroom"],
    device_options: {
      "climate.bedroom": { state_content: ["hvac_action", "state"] },
    },
  });
  card._syncNativeFeatures();
  assert.equal(display.content.join(","), "hvac_action");
  assert.match(
    card.shadowRoot.innerHTML,
    /title="Current action"[^]*title="State"/,
  );
  assert.equal(display.stateObj.attributes.override_end_time, "No override");
  const source = loadCardSource();
  assert.match(source, /current\.localName !== "state-display"/);
});

test("card uses native Home Assistant entity icons and action buttons", () => {
  const { card } = setup();
  card.setConfig({ entities: ["climate.bedroom"] });
  assert.match(
    card.shadowRoot.innerHTML,
    /<ha-state-icon data-room-icon="climate\.bedroom" icon="mdi:[^"]+"><\/ha-state-icon>/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /<ha-button[^>]*data-action="all-off"[^>]*variant="danger"/,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /<button[^>]*data-action="all-off"/,
  );
  const icon = { dataset: { roomIcon: "climate.bedroom" } };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "ha-state-icon[data-room-icon]" ? [icon] : [];
  card._syncNativeFeatures();
  assert.equal(icon.stateObj.entity_id, "climate.bedroom");
});

test("mobile headers use compact icon-only native bulk actions", () => {
  const source = loadCardSource();
  assert.match(
    source,
    /:is\(header,\.section-title\)\.stacked-summary \{[\s\S]*?display:grid;[\s\S]*?grid-template-columns:minmax\(0,1fr\) auto/,
  );
  assert.match(
    source,
    /:is\(header,\.section-title\)\.stacked-summary>div:first-child \{[\s\S]*?display:contents[\s\S]*?:is\(header,\.section-title\)\.stacked-summary p \{[\s\S]*?grid-column:1 \/ -1;[\s\S]*?grid-row:2;[\s\S]*?text-align:right/,
  );
  assert.match(
    source,
    /@container \(max-width: 480px\)[\s\S]*?header \.bulk-actions,\.section-title \.bulk-actions \{[\s\S]*?width:auto;[\s\S]*?justify-content:flex-end/,
  );
  assert.match(
    source,
    /header \.bulk-actions \.off,\.section-title \.bulk-actions \.off \{[\s\S]*?--ha-button-height:40px;[\s\S]*?flex:0 0 44px;[\s\S]*?position:relative/,
  );
  assert.match(source, /\.bulk-actions \.action-label \{[\s\S]*?display:none/);
  assert.match(
    source,
    /data-action="follow-schedule"[\s\S]*?aria-label="\$\{followScheduleTitle\}"[\s\S]*?<span class="action-label">/,
  );
  assert.match(
    source,
    /header \.bulk-actions \.off ha-icon,\.section-title \.bulk-actions \.off ha-icon \{[\s\S]*?position:absolute;[\s\S]*?inset:50% auto auto 50%;[\s\S]*?transform:translate\(-50%,-50%\)/,
  );
  assert.match(
    source,
    /\.section-title \{[\s\S]*?display:grid;[\s\S]*?grid-template-columns:minmax\(0,1fr\) auto;[\s\S]*?align-items:flex-start/,
  );
  assert.match(source, /\.section-title-copy \{[\s\S]*?display:contents/);
  assert.match(
    source,
    /\.section-title p \{[\s\S]*?grid-column:1 \/ -1;[\s\S]*?grid-row:2/,
  );
  assert.match(
    source,
    /\.section-title \.bulk-actions \{[\s\S]*?grid-column:2;[\s\S]*?grid-row:1/,
  );
});

test("heating summaries stack only when their rendered content does not fit", () => {
  const source = loadCardSource();
  assert.match(source, /summaryWidth \+ actionsWidth \+ headerGap > available/);
  assert.match(source, /classList\.toggle\(\s*"stacked-summary"/);
});

test("header actions switch to icons when labels overlap the title and restore on widening", () => {
  const { card, context } = setup();
  const classes = new Set();
  const title = { textContent: "Heating" };
  const summary = {
    children: [
      title,
      { textContent: "3 of 5 rooms heating · 1 override · next ends in 20m" },
    ],
    querySelector: () => title,
  };
  const actions = {
    children: [110, 150, 180, 96].map((width) => ({
      getBoundingClientRect: () => ({
        width: classes.has("compact-actions") ? 44 : width,
      }),
    })),
  };
  const header = {
    clientWidth: 500,
    firstElementChild: summary,
    querySelector: () => actions,
    append() {},
    classList: {
      remove: (name) => classes.delete(name),
      toggle(name, on) {
        if (on) classes.add(name);
        else classes.delete(name);
      },
    },
  };
  context.getComputedStyle = () => ({
    columnGap: "4",
    paddingLeft: "16",
    paddingRight: "16",
    font: "14px sans-serif",
  });
  context.document.createElement = () => ({
    style: {},
    getBoundingClientRect() {
      return { width: this.textContent.length * 7 };
    },
    remove() {},
  });
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === 'header[data-key="header"], .section-title' ? [header] : [];
  card._layoutHeaders();
  assert.equal(classes.has("compact-actions"), true);
  assert.equal(classes.has("stacked-summary"), true);
  header.clientWidth = 750;
  card._layoutHeaders();
  assert.equal(classes.has("compact-actions"), false);
  assert.equal(classes.has("stacked-summary"), true);
  header.clientWidth = 1100;
  card._layoutHeaders();
  assert.equal(classes.has("compact-actions"), false);
  assert.equal(classes.has("stacked-summary"), false);
});

test("localization follows the other Wiser cards and prefers Home Assistant text", () => {
  const { window } = setup();
  const { localize, languageFor } = window.WiserRoomsLocalize;
  assert.equal(languageFor({ locale: { language: "fr-FR" } }), "fr");
  assert.equal(languageFor({ locale: { language: "en-GB" } }), "en-GB");
  assert.equal(languageFor({ locale: { language: "hu-HU" } }), "hu");
  assert.equal(languageFor({ locale: { language: "nb-NO" } }), "nb");
  assert.equal(languageFor({ locale: { language: "sv-SE" } }), "sv");
  assert.equal(
    localize({ language: "fr" }, "resume_schedules"),
    "Reprendre les programmes",
  );
  assert.equal(
    localize({ language: "de" }, "no_schedule"),
    "Kein Zeitplan zugewiesen",
  );
  assert.equal(
    localize({ language: "hu" }, "no_schedule"),
    "Nincs hozzárendelt ütemezés",
  );
  assert.equal(
    localize({ language: "en-GB" }, "cancel_overrides"),
    "Cancel overrides",
  );
  const hass = {
    language: "en",
    localize: (key) =>
      key ===
      "ui.components.selectors.automation_behavior.trigger.options.all.label"
        ? "Everything"
        : key,
  };
  assert.equal(localize(hass, "all"), "Everything");
  assert.equal(localize(hass, "cancel_overrides"), "Cancel overrides");
  const integrationHass = {
    language: "de",
    localize: (key) =>
      key === "component.wiser.entity.switch.passive_mode.name"
        ? "Passivmodus"
        : key,
  };
  assert.equal(localize(integrationHass, "passive_mode"), "Passivmodus");
  assert.equal(
    localize({ language: "de", localize: (key) => key }, "passive_mode"),
    "",
  );
  const panelHass = {
    language: "fr",
    localize: (key) =>
      ({
        "panel.home": "Accueil natif",
        "ui.dialogs.more_info_control.logbook": "Journal natif",
        "ui.panel.config.devices.data_table.firmware_version":
          "Micrologiciel natif",
      })[key] || key,
  };
  assert.equal(localize(panelHass, "panel_overview"), "Accueil natif");
  assert.equal(localize(panelHass, "panel_detail_activity"), "Journal natif");
  assert.equal(
    localize(panelHass, "panel_device_firmware"),
    "Micrologiciel natif",
  );
  assert.equal(
    localize({ language: "fr", localize: (key) => key }, "panel_overview"),
    "",
  );
  assert.equal(
    localize({ language: "de", localize: (key) => key }, "shutters"),
    "",
  );
});

test("language files omit labels owned by Home Assistant", () => {
  const nativeOwned = [
    "all",
    "show",
    "name",
    "unavailable",
    "on",
    "off",
    "current",
    "target",
    "title",
    "entity",
    "features",
    "features_position",
    "bottom",
    "inline",
    "state_content",
    "icon",
    "color",
    "hide_state",
    "content",
    "interactions",
    "heating",
    "cooling",
    "idle",
    "lights",
    "open",
    "closed",
    "opening",
    "closing",
    "next",
    "cool",
    "shutters",
    "passive_mode",
    "panel_title",
    "panel_overview",
    "panel_devices",
    "panel_detail_states",
    "panel_detail_settings",
    "panel_detail_activity",
  ];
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
    const translations = JSON.parse(
      fs.readFileSync(
        path.join(__dirname, `../src/localize/languages/${language}.json`),
        "utf8",
      ),
    );
    assert.deepEqual(
      nativeOwned.filter((key) => Object.hasOwn(translations, key)),
      [],
      language,
    );
  }
});

test("all full translations match the English key and placeholder set", () => {
  const directory = path.join(__dirname, "../src/localize/languages");
  const english = JSON.parse(
    fs.readFileSync(path.join(directory, "en-US.json"), "utf8"),
  );
  const placeholders = (value) =>
    [...String(value).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const language of [
    "da",
    "de",
    "es",
    "fi",
    "fr",
    "hu",
    "nb",
    "nl",
    "pt",
    "sv",
  ]) {
    const translations = JSON.parse(
      fs.readFileSync(path.join(directory, `${language}.json`), "utf8"),
    );
    assert.deepEqual(
      Object.keys(translations).sort(),
      Object.keys(english).sort(),
      `${language} keys`,
    );
    for (const key of Object.keys(english)) {
      assert.deepEqual(
        placeholders(translations[key]),
        placeholders(english[key]),
        `${language}.${key} placeholders`,
      );
    }
  }
});

test("British English contains overrides only", () => {
  const us = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../src/localize/languages/en-US.json"),
      "utf8",
    ),
  );
  const gb = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../src/localize/languages/en-GB.json"),
      "utf8",
    ),
  );
  assert.deepEqual(
    Object.keys(gb).filter((key) => gb[key] === us[key]),
    [],
  );
});

test("OpenTherm current action uses native HA translations in every language", () => {
  for (const language of [
    "da",
    "de",
    "en",
    "en-GB",
    "es",
    "fi",
    "fr",
    "hu",
    "nb",
    "nl",
    "pt",
    "sv",
  ]) {
    const { card, Editor } = setup();
    const hotWater = addHotWater(card, { current_action: "heating" });
    const nativePrefix =
      "component.climate.entity_component._.state_attributes.hvac_action";
    const nativeText = {
      "component.climate.entity_component._.state.heat": "Heating",
      "component.climate.entity_component._.state.cool": "Cool",
      "component.wiser.entity.switch.passive_mode.name": "Passive mode",
      "ui.panel.lovelace.editor.features.types.area-controls.controls_options.cover-shutter":
        "Shutters",
      [`${nativePrefix}.name`]: `${language}:native action`,
      [`${nativePrefix}.state.idle`]: `${language}:native idle`,
      [`${nativePrefix}.state.heating`]: `${language}:native heating`,
      "state.default.unknown": `${language}:native unknown`,
    };
    const original = card._hass;
    original.language = language;
    original.localize = (key) => nativeText[key] || "";
    original.formatEntityAttributeName = () => "other attribute";
    original.formatEntityAttributeValue = () => "other value";
    original.formatEntityAttributeValueToParts = () => [
      { type: "value", value: "other parts" },
    ];
    card.setConfig({
      entities: [hotWater.entity_id],
      device_options: {
        [hotWater.entity_id]: { state_content: ["current_action"] },
      },
    });
    assert.match(
      card.shadowRoot.innerHTML,
      new RegExp(`${language}:native action`),
    );
    for (const action of ["idle", "heating", null]) {
      hotWater.attributes.current_action = action;
      card._render();
      assert.match(
        card.shadowRoot.innerHTML,
        new RegExp(
          `data-current-action="${hotWater.entity_id}">${language}:native ${action || "unknown"}<`,
        ),
      );
      assert.doesNotMatch(
        card.shadowRoot.innerHTML,
        /data-status-content="current_action"/,
      );
    }
    hotWater.state = "unavailable";
    original.localize = (key) =>
      key === "state.default.unavailable"
        ? `${language}:native unavailable`
        : nativeText[key] || "";
    card._render();
    assert.match(
      card.shadowRoot.innerHTML,
      new RegExp(`${language}:native unavailable`),
    );
    hotWater.state = "Auto";
    hotWater.attributes.current_action = "heating";
    card.setConfig({
      entities: [hotWater.entity_id],
      device_options: {
        [hotWater.entity_id]: {
          secondary_status: {
            state_content: ["current_action"],
            show_labels: true,
          },
        },
      },
    });
    assert.match(
      card._secondaryMarkup(hotWater),
      new RegExp(`${language}:native action`),
    );
    assert.match(
      card._secondaryMarkup(hotWater),
      new RegExp(`${language}:native heating`),
    );
    assert.equal(
      original.formatEntityAttributeValue(hotWater, "current_action"),
      "other value",
    );
    const editor = new Editor();
    editor._hass = original;
    editor._entries = card._entries;
    editor.setConfig({});
    editor._selectRoom(hotWater.entity_id);
    for (const prefix of [
      "component.water_heater.entity_component._",
      "component.wiser.entity.water_heater.opentherm_hot_water",
    ]) {
      assert.equal(
        editor._roomForm.hass.localize(
          `${prefix}.state_attributes.current_action.name`,
        ),
        `${language}:native action`,
      );
    }
    assert.equal(
      editor._roomForm.hass.formatEntityAttributeName(
        hotWater,
        "current_action",
      ),
      `${language}:native action`,
    );
  }
});

test("Stored hot water shows the hub boost countdown beside the switch state", () => {
  const { card } = setup();
  const stored = addStoredHotWaterSwitch(card, {
    is_boosted: true,
    boost_end: new Date(Date.now() + 11.5 * 60_000).toISOString(),
  });
  card.setConfig({ device_types: ["hot_water"] });
  assert.match(
    card.shadowRoot.innerHTML,
    /class="status-item">Boost · 12 min<\/span>/,
  );
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="next">No schedule/);

  stored.attributes.boost_end = new Date(Date.now() - 60_000).toISOString();
  card._render();
  assert.doesNotMatch(card.shadowRoot.innerHTML, /class="status-item">Boost/);
});

test("hot-water header changes from Boost to Cancel all with the reported countdown and restores after cancellation", async () => {
  const { card, calls } = setup();
  const water = addHotWater(card, {
    opentherm_presets: [
      { name: "Boost 30 Mins", duration_minutes: 30, temperature: 55 },
    ],
  });
  card.setConfig({ device_types: ["hot_water"] });
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="hot-water-boost-menu"[^>]*variant="danger"/,
  );
  Object.assign(water.attributes, {
    is_boosted: true,
    boost_time_remaining: 15,
    boost_end: new Date(Date.now() + 14.5 * 60000).toISOString(),
  });
  water.state = "Boost 30 Mins";
  card._render();
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="cancel-hot-water-boosts"[^>]*variant="brand"/,
  );
  assert.match(
    card.shadowRoot.innerHTML,
    /<span>Cancel all<\/span><small>15 min<\/small>/,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /data-action="hot-water-boost-menu"/,
  );
  water.attributes.boost_time_remaining = 14;
  card._render();
  assert.match(card.shadowRoot.innerHTML, /<small>14 min<\/small>/);
  await card._click({
    target: {
      closest: () => ({ dataset: { action: "cancel-hot-water-boosts" } }),
    },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    [
      "water_heater",
      "set_operation_mode",
      { entity_id: water.entity_id, operation_mode: "Auto" },
    ],
  ]);
  water.attributes.is_boosted = false;
  water.state = "Auto";
  card._render();
  assert.match(
    card.shadowRoot.innerHTML,
    /data-action="hot-water-boost-menu"[^>]*variant="danger"/,
  );
  assert.doesNotMatch(
    card.shadowRoot.innerHTML,
    /data-action="cancel-hot-water-boosts"/,
  );
});

test("cancel hot-water boosts targets each active device and hub without touching heating or idle devices", async () => {
  const { card, calls, states } = setup();
  const water = addHotWater(card, {
    is_boosted: true,
    boost_time_remaining: 18,
  });
  addHotWater(card, { is_boosted: false }, "water_heater.idle");
  const offline = addHotWater(
    card,
    { is_boosted: true },
    "water_heater.offline",
  );
  offline.state = "unavailable";
  const stored = addStoredHotWaterSwitch(card, {
    is_boosted: true,
    boost_time_remaining: 12,
  });
  card._entries.find(
    (entry) => entry.entity_id === stored.entity_id,
  ).config_entry_id = "hub-b";
  const climate = addStoredHotWaterClimate(card, {
    is_boosted: true,
    boost_time_remaining: 20,
  });
  states["climate.bedroom"].attributes.is_boosted = true;
  card.setConfig({ device_types: ["heating", "hot_water"] });
  assert.match(
    card.shadowRoot.innerHTML,
    /<span>Cancel all<\/span><small>12 min<\/small>/,
  );
  await card._cancelHotWaterBoosts();
  const actual = JSON.parse(JSON.stringify(calls)).sort((a, b) =>
    a[0].localeCompare(b[0]),
  );
  assert.deepEqual(actual, [
    [
      "climate",
      "set_preset_mode",
      { entity_id: climate.entity_id, preset_mode: "Cancel Overrides" },
    ],
    [
      "water_heater",
      "set_operation_mode",
      { entity_id: water.entity_id, operation_mode: "Auto" },
    ],
    ["wiser", "boost_hotwater", { hub: "hub-b", time_period: 0 }],
  ]);
  card.setConfig({
    device_types: ["hot_water"],
    admin_only_header_controls: true,
  });
  card._hass.user = { is_admin: false };
  await card._click({
    target: {
      closest: () => ({ dataset: { action: "cancel-hot-water-boosts" } }),
    },
  });
  assert.equal(calls.length, 3);
});

test("Hot Water boost menu routes a duration to the selected stored hot-water hub", async () => {
  const { card, calls } = setup();
  const stored = addStoredHotWaterSwitch(card);
  const another = addStoredHotWaterSwitch(card, {}, "switch.another_hot_water");
  card._entries.find(
    (entry) => entry.entity_id === another.entity_id,
  ).config_entry_id = "hub-b";
  card.setConfig({ device_types: ["hot_water"] });
  const click = (dataset) =>
    card._click({
      target: {
        closest: () => ({
          dataset,
          closest: () => true,
        }),
      },
    });
  click({ action: "hot-water-boost-menu" });
  for (const duration of [30, 60, 120, 180]) {
    assert.match(
      card.shadowRoot.innerHTML,
      new RegExp(`data-boost-option="${duration}"`),
    );
  }
  await click({
    action: "hot-water-boost-option",
    entity: another.entity_id,
    boostOption: "30",
  });
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    ["wiser", "boost_hotwater", { hub: "hub-b", time_period: 30 }],
  ]);
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-boost-option="30"/);
  stored.state = "unavailable";
  await click({
    action: "hot-water-boost-option",
    entity: stored.entity_id,
    boostOption: "30",
  });
  assert.equal(calls.length, 1);
});

test("Hot Water boost menu labels timed OpenTherm options with temperature and duration", async () => {
  const { card, calls } = setup();
  const configured = addHotWater(card, {
    operation_list: ["off", "Manual", "Auto", "Guests", "Comfort"],
    opentherm_presets: [
      { name: "Guests", temperature: 53, duration_minutes: 23 },
      { name: "Comfort", temperature: 50, duration_minutes: 0 },
    ],
  });
  const fallback = addHotWater(
    card,
    {
      operation_list: ["off", "Manual", "Auto", "Boost 30 Mins"],
      opentherm_presets: [
        {
          name: "Boost 30 Mins",
          temperature: 45,
          duration_minutes: 30,
          standard_boost: true,
        },
      ],
    },
    "water_heater.fallback",
  );
  card.setConfig({ device_types: ["hot_water"] });
  card._hotWaterBoostMenuOpen = true;
  card._render();
  assert.match(
    card.shadowRoot.innerHTML,
    /data-boost-option="Guests">53°C · 23 min</,
  );
  assert.doesNotMatch(card.shadowRoot.innerHTML, /data-boost-option="Comfort"/);
  assert.match(
    card.shadowRoot.innerHTML,
    /data-boost-option="Boost 30 Mins">45°C · 30 min</,
  );
  await card._boostHotWater(configured.entity_id, "Comfort");
  await card._boostHotWater(configured.entity_id, "Guests");
  await card._boostHotWater(fallback.entity_id, "Boost 30 Mins");
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    [
      "water_heater",
      "set_operation_mode",
      { entity_id: configured.entity_id, operation_mode: "Guests" },
    ],
    [
      "water_heater",
      "set_operation_mode",
      { entity_id: fallback.entity_id, operation_mode: "Boost 30 Mins" },
    ],
  ]);
});

test("tooltips use HA labels for details and temperature range attributes", () => {
  const { card, states } = setup();
  const hass = card._hass;
  hass.localize = (key) =>
    ({
      "ui.panel.lovelace.editor.action-editor.actions.more-info":
        "Plus d’informations",
    })[key] || "";
  hass.formatEntityAttributeName = (_state, key) =>
    ({
      current_temperature: "Température actuelle",
      temperature: "Température cible",
      target_temp_low: "Température cible inférieure",
      target_temp_high: "Température cible supérieure",
    })[key] || key;
  Object.assign(states["climate.bedroom"].attributes, {
    target_temp_low: 18,
    target_temp_high: 22,
    is_passive: true,
  });
  card.setConfig({ entities: ["climate.bedroom"] });
  card._render();
  const html = card.shadowRoot.innerHTML;
  assert.match(html, /title="Plus d’informations"/);
  assert.match(
    html,
    /aria-label="Température cible inférieure 18°C; Température cible supérieure 22°C"/,
  );
  assert.match(html, /title="Température actuelle °C"/);
  assert.doesNotMatch(
    html,
    /Open room controls|Lower target|Upper target|Current °C/,
  );
});

test("OpenTherm schedule action preserves the mode token offered by either backend version", () => {
  for (const auto of ["auto", "Auto"]) {
    const { card, states } = setup();
    const id = "water_heater.wiser";
    states[id] = {
      entity_id: id,
      state: "off",
      attributes: {
        wiser_opentherm_hot_water: true,
        operation_list: ["off", auto === "auto" ? "manual" : "Manual", auto],
      },
    };
    card._entries.push({
      entity_id: id,
      platform: "wiser",
      config_entry_id: "hub-a",
    });
    card.setConfig({ device_types: ["hot_water"] });
    const targets = card._scheduleModeTargets("hot_water");
    assert.equal(targets.length, 1);
    assert.equal(targets[0].data.operation_mode, auto);
    states[id].state = auto;
    assert.equal(card._scheduleModeTargets("hot_water").length, 0);
  }
});

test("canonical OpenTherm boosts preserve saved icon selections and translated editor options", async () => {
  class PresetFeature {
    constructor() {
      this.style = {};
      this.shadowRoot = {
        querySelector: () => this._wiserIconControl,
        replaceChildren: (_style, control) => {
          this.renderedControl = control;
        },
      };
      this._valueChanged = (event) => {
        this.chosenMode = event.detail.value;
      };
    }
    _availableModes() {
      return [];
    }
    _render() {
      this.menuModes = this._availableModes(this._stateObj);
    }
    requestUpdate() {}
  }
  const { card, elements } = setup({ hotWaterPresetFeature: PresetFeature });
  const state = addHotWater(card, {
    operation_list: ["off", "manual", "auto", "Hand Wash", "boost_15m"],
    opentherm_presets: [
      { name: "Hand Wash", mode: "Hand Wash", duration_minutes: 0 },
      {
        name: "Boost 15 Mins",
        mode: "boost_15m",
        duration_minutes: 15,
        temperature: 55,
      },
    ],
  });
  card._hass = {
    ...card._hass,
    language: "fr",
    formatEntityState: (_state, mode) =>
      mode === "boost_15m" ? "Boost 15 min" : mode,
  };
  await new Promise((resolve) => setImmediate(resolve));
  const feature = new PresetFeature();
  feature._hass = card._hass;
  feature._stateObj = state;
  feature.getRootNode = () => ({
    host: {
      localName: "wiser-controls-card",
      getBoundingClientRect: () => ({ width: 300 }),
    },
  });
  feature._config = {
    style: "icons",
    preset_modes: ["Hand Wash", "Boost 15 Mins"],
  };
  feature._render();
  assert.equal(
    feature.renderedControl.options.map((option) => option.value).join(","),
    "Hand Wash,boost_15m",
  );
  assert.equal(feature.renderedControl.options[1].label, "Boost 15 min");
  assert.equal(feature.renderedControl.options[1].ariaLabel, "Boost 15 min");
  const editor = new elements["wiser-hot-water-presets-editor"]();
  editor.hass = card._hass;
  editor.context = { entity_id: state.entity_id };
  editor.setConfig(feature._config);
  assert.equal(editor._form.data.preset_modes.join(","), "Hand Wash,boost_15m");
  assert.equal(
    editor._form.schema
      .at(-1)
      .selector.select.options.map((option) => option.value)
      .join(","),
    "Hand Wash,boost_15m",
  );
  assert.equal(
    editor._form.schema.at(-1).selector.select.options[1].label,
    "Boost 15 min",
  );
});

test("OpenTherm header boost menu resolves legacy names and sends canonical service values", async () => {
  const { card, calls } = setup();
  const state = addHotWater(card, {
    operation_list: ["off", "manual", "auto", "boost_15m"],
    opentherm_presets: [
      {
        name: "Boost 15 Mins",
        mode: "boost_15m",
        temperature: 55,
        duration_minutes: 15,
      },
    ],
  });
  card.setConfig({ device_types: ["hot_water"] });
  const options = card._hotWaterBoostOptions(state);
  assert.equal(options.length, 1);
  assert.equal(options[0].key, "boost_15m");
  await card._boostHotWater(state.entity_id, "Boost 15 Mins");
  assert.equal(calls[0][2].operation_mode, "boost_15m");
});

test("bulk failure messages use HA translations for every language and omit successful targets", async () => {
  const languages = fs
    .readdirSync(path.resolve(__dirname, "../src/localize/languages"))
    .map((file) => file.slice(0, -5));
  for (const language of languages) {
    const { card } = setup();
    const error = {
      message: "English diagnostic",
      translation_domain: "climate",
      translation_key: "temp_out_of_range",
      translation_placeholders: {
        check_temp: "60",
        min_temp: "5",
        max_temp: "30",
      },
    };
    card._hass = {
      ...card._hass,
      language,
      loadBackendTranslation: async (category, domains) => {
        assert.equal(category, "exceptions");
        assert.deepEqual(Array.from(domains), ["climate"]);
        return (key, values) => {
          assert.equal(
            key,
            "component.climate.exceptions.temp_out_of_range.message",
          );
          assert.equal(values.check_temp, "60");
          return `${language}: native range error`;
        };
      },
    };
    const targets = [
      {
        room: {
          entity_id: "climate.failed",
          attributes: { friendly_name: "User room" },
        },
      },
      {
        room: {
          entity_id: "climate.ok",
          attributes: { friendly_name: "Successful room" },
        },
      },
    ];
    const text = await card._bulkFailureMessage(
      targets,
      [
        { status: "rejected", reason: error },
        { status: "fulfilled", value: null },
      ],
      () => "climate.set_temperature",
      (target) => target.room,
    );
    assert.equal(text, `User room: ${language}: native range error`);
    assert.equal(error.message, "English diagnostic");
    assert.equal(
      await card._bulkFailureMessage(
        targets,
        [{ status: "fulfilled" }, { status: "fulfilled" }],
        "climate.set_temperature",
        (target) => target.room,
      ),
      "",
    );
  }
});

test("display numbers delegate to HA and schedule previews respect independent time preferences in all languages", () => {
  const { card } = setup();
  const date = new Date("2026-12-13T22:05:00Z");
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
    card._hass.locale = {
      language,
      number_format: "decimal_comma",
      time_format: "12",
      time_zone: "server",
    };
    card._hass.config.time_zone = "UTC";
    const seen = [];
    card._hass.formatEntityAttributeValue = (state, attribute, value) => {
      if (attribute !== "reading")
        return String(value ?? state.attributes[attribute]);
      seen.push(value);
      assert.equal(typeof value, "number");
      return `native:${value}`;
    };
    assert.equal(card._formatPower(1250), "native:1.25kW");
    assert.equal(card._temperature(20.55), "native:20.6°C");
    assert.deepEqual(seen, [1.25, 20.6]);
    for (const [preference, cycle] of [
      ["12", "h12"],
      ["24", "h23"],
      [
        "language",
        new Intl.DateTimeFormat(language, { hour: "numeric" }).resolvedOptions()
          .hour12
          ? "h12"
          : "h23",
      ],
    ]) {
      card._hass.locale.time_format = preference;
      const state = {
        entity_id: "climate.test",
        attributes: {
          schedule_id: 1,
          next_schedule_datetime: date.toISOString(),
          next_schedule_state: 17,
        },
      };
      assert.ok(
        card._deviceSchedule(state).includes(
          new Intl.DateTimeFormat(language, {
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: cycle,
            timeZone: "UTC",
          }).format(date),
        ),
      );
    }
  }
});

test("real power sensor readings use the original HA entity formatter in every language", () => {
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
    const { card } = setup();
    const device = { entity_id: "switch.plug", state: "on", attributes: {} };
    const sensor = {
      entity_id: "sensor.plug_power",
      state: "1250.1234",
      attributes: { device_class: "power", unit_of_measurement: "W" },
    };
    card._hass.locale = { language };
    card._hass.states[sensor.entity_id] = sensor;
    card._entries = [
      {
        entity_id: device.entity_id,
        device_id: "plug",
        config_entry_id: "hub",
      },
      {
        entity_id: sensor.entity_id,
        device_id: "plug",
        config_entry_id: "hub",
      },
    ];
    card._hass.formatEntityState = (source) => {
      assert.equal(source, sensor);
      return `${language}: native power precision and unit`;
    };
    assert.equal(
      card._powerReading(device),
      `${language}: native power precision and unit`,
    );
    assert.equal(sensor.state, "1250.1234");
  }
});
test("temperature and power attributes pass their real source entity to HA in every language", () => {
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
    const { card, states } = setup();
    const room = states["climate.bedroom"];
    card._hass.locale = { language };
    card._hass.formatEntityAttributeValue = (source, key, value) => {
      assert.equal(source, room);
      assert.equal(typeof value, "number");
      return `${language}: native ${key}`;
    };
    for (const key of [
      "temperature",
      "current_temperature",
      "target_temp_low",
      "target_temp_high",
    ]) {
      assert.equal(
        card._temperature(20.55, room, key),
        `${language}: native ${key}`,
      );
    }
    assert.equal(
      card._temperature(20.55, room, "next_schedule_temp"),
      `${language}: native next_schedule_temp°C`,
    );
    assert.equal(
      card._formatPower(1250, "W", room, "power"),
      `${language}: native powerkW`,
    );
  }
});

test("light brightness and shutter positions use native attributes without changing control values in all languages", () => {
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
    const { card } = setup();
    const light = {
      entity_id: "light.room",
      state: "on",
      attributes: { product_type: "Dimmer", brightness: 128 },
    };
    const cover = {
      entity_id: "cover.room",
      state: "open",
      attributes: { product_type: "Shutter", current_position: 52.5 },
    };
    card._hass.locale = { language };
    card._hass.formatEntityAttributeValue = (source, key, value) => {
      if (key === "brightness") {
        assert.equal(source, light);
        assert.equal(value, 128);
        return `${language}: native brightness`;
      }
      if (key === "current_position") {
        assert.equal(source, cover);
        assert.equal(value, 52.5);
        return `${language}: native position`;
      }
      return String(value ?? source.attributes[key] ?? "");
    };
    assert.ok(
      card
        ._renderPoweredDevice(light)
        .includes(`${language}: native brightness`),
    );
    assert.ok(
      card._renderShutter(cover).includes(`${language}: native position`),
    );
    assert.equal(light.attributes.brightness, 128);
    assert.equal(cover.attributes.current_position, 52.5);
  }
});

test("stable active boost statuses use native HA labels and localized duration units in all languages", () => {
  const source = loadCardSource();
  const start = source.indexOf("  const augmentBoostPresetOptions =");
  const end = source.indexOf("  const styleBoostPresetIcons =", start);
  const exports = {};
  const durationStart = source.indexOf("  const formatDuration =");
  const durationEnd = source.indexOf(
    "  const boostMinutesRemaining =",
    durationStart,
  );
  const duration = new Function(
    "languageFor",
    source.slice(durationStart, durationEnd) + "return formatDuration;",
  )((hass) => hass.locale.language);
  new Function(
    "exports",
    "boostPresetState",
    "boostMinutesRemaining",
    "boostPresetWidthMode",
    "isControlsCardPresetFeature",
    "formatDuration",
    source.slice(start, end) + "exports.format=augmentBoostPresetOptions;",
  )(
    exports,
    (feature) => feature._stateObj,
    () => 42,
    () => "full",
    () => true,
    duration,
  );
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
    const state = { attributes: { preset_mode: "boost" } };
    const feature = {
      _stateObj: state,
      _config: { style: "dropdown" },
      _hass: {
        locale: { language },
        formatEntityAttributeValue: (source, key, value) => {
          assert.equal(source, state);
          assert.equal(key, "preset_mode");
          assert.equal(value, "boost");
          return `${language}: native boost`;
        },
        formatEntityState: (source) => {
          assert.equal(source.attributes.device_class, "duration");
          assert.equal(source.attributes.unit_of_measurement, "min");
          assert.equal(source.state, "42");
          return `${language}: native duration`;
        },
      },
    };
    const options = exports.format(feature, [
      { value: "boost_30m", label: "Existing action" },
    ]);
    assert.equal(options[0].value, "boost");
    assert.equal(
      options[0].label,
      `${language}: native boost · ${language}: native duration`,
    );
    assert.equal(options[1].value, "boost_30m");
  }
});

test("override durations delegate to native HA duration states in every language", () => {
  const source = loadCardSource();
  const start = source.indexOf("  const formatDuration =");
  const end = source.indexOf("  const boostMinutesRemaining =", start);
  const context = { Intl, languageFor: (hass) => hass.locale.language };
  vm.runInNewContext(
    `${source.slice(start, end)}\nthis.formatDuration=formatDuration;`,
    context,
  );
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
    const seen = [];
    const hass = {
      locale: { language },
      formatEntityState: (state) => {
        assert.equal(state.entity_id, "sensor.wiser_override_duration");
        assert.equal(state.attributes.device_class, "duration");
        assert.equal(state.attributes.unit_of_measurement, "min");
        seen.push(state.state);
        return `${language}: native duration ${state.state}`;
      },
    };
    for (const minutes of [0, 28, 60, 90, 180]) {
      assert.equal(
        context.formatDuration(minutes, hass),
        `${language}: native duration ${minutes}`,
      );
    }
    assert.deepEqual(seen, ["0", "28", "60", "90", "180"]);
    for (const missing of [null, undefined, NaN, Infinity])
      assert.equal(context.formatDuration(missing, hass), "");
    delete hass.formatEntityState;
    assert.equal(
      context.formatDuration(90, hass),
      new Intl.NumberFormat(language, {
        style: "unit",
        unit: "minute",
        unitDisplay: "short",
        maximumFractionDigits: 0,
      }).format(90),
    );
  }
});

test("summary counts and override status use native formatting in every language", () => {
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
    const { card, states, window } = setup();
    card.setConfig({ device_types: ["heating"] });
    const active = states["climate.bedroom"];
    const boosted = {
      ...active,
      entity_id: "climate.boosted",
      attributes: {
        ...active.attributes,
        is_boosted: true,
        boost_time_remaining: 90,
      },
    };
    const offline = states["climate.offline"];
    const rooms = [...Array(1000).fill(active), boosted, offline];
    card._rooms = () => rooms;
    const original = JSON.stringify(boosted);
    for (const numberFormat of [
      "language",
      "decimal_comma",
      "decimal_dot",
      "space_comma",
      "none",
    ]) {
      card._hass.locale = { language, number_format: numberFormat };
      const formatted = (value) =>
        `native:${numberFormat === "none" ? value : new Intl.NumberFormat({ decimal_comma: "de", decimal_dot: "en-US", space_comma: "fr" }[numberFormat] || language).format(value)}`;
      const counts = [];
      card._hass.formatEntityAttributeValue = (state, key, value) => {
        if (key === "reading") {
          counts.push(value);
          return formatted(value);
        }
        return String(value ?? state.attributes[key] ?? "");
      };
      card._hass.formatEntityState = (state) =>
        state.attributes.device_class === "duration"
          ? `native duration:${state.state}`
          : state.state;
      card._render();
      const markup = card.shadowRoot.innerHTML;
      const text = (key, values) =>
        window.WiserRoomsLocalize.localize(card._hass, key, values);
      assert.ok(markup.includes(formatted(1001)));
      assert.ok(markup.includes(formatted(1002)));
      assert.ok(markup.includes(`${formatted(1)} ${text("override_one")}`));
      assert.ok(
        markup.includes(text("unavailable_count", { count: formatted(1) })),
      );
      assert.ok(
        markup.includes(text("next_ends", { time: "native duration:90" })),
      );
      assert.ok(
        counts.includes(1001) && counts.includes(1002) && counts.includes(1),
      );
      assert.equal(JSON.stringify(boosted), original);
    }
    boosted.attributes.is_boosted = false;
    boosted.attributes.is_override = true;
    card._render();
    assert.ok(
      card.shadowRoot.innerHTML.includes(
        `${window.WiserRoomsLocalize.localize(card._hass, "cancel_overrides")} (native:1)`,
      ),
    );
  }
});

test("secondary override end status also uses native duration formatting", () => {
  const { card, states } = setup();
  const room = states["climate.bedroom"];
  Object.assign(room.attributes, {
    is_boosted: true,
    boost_time_remaining: 90,
  });
  card._hass.formatEntityState = (source) =>
    source.attributes.device_class === "duration"
      ? "native remaining duration"
      : source.state;
  card.setConfig({
    entities: [room.entity_id],
    device_options: {
      [room.entity_id]: {
        secondary_status: { state_content: ["override_end_time"] },
      },
    },
  });
  const display = {
    dataset: {
      secondaryStatus: room.entity_id,
      secondaryContent: "override_end_time",
    },
  };
  card.shadowRoot.querySelectorAll = (selector) =>
    selector === "state-display[data-secondary-status]" ? [display] : [];
  card._syncNativeFeatures();
  assert.ok(
    display.stateObj.attributes.override_end_time.includes(
      "native remaining duration",
    ),
  );
  assert.equal(room.attributes.boost_time_remaining, 90);
});

test("discovery retry and boost summary countdowns use native HA text in every language", () => {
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
    const { card, states } = setup();
    const native = card._hass.localize;
    card._hass.locale = { language };
    card._hass.localize = (key) =>
      key === "ui.panel.app.retry" ? `${language}: native retry` : native(key);
    card._hass.formatEntityState = (source) => {
      if (source.attributes.device_class !== "duration") return source.state;
      assert.equal(source.attributes.unit_of_measurement, "min");
      return `${language}: native duration ${source.state}`;
    };
    Object.assign(states["climate.bedroom"].attributes, {
      is_boosted: true,
      boost_time_remaining: 90,
    });
    card.setConfig({ entities: ["climate.bedroom"] });
    card._error = "English diagnostic";
    card._discoveryFailed = true;
    card._render();
    assert.ok(
      card.shadowRoot.innerHTML.includes(
        `>${language}: native retry</ha-button>`,
      ),
    );
    assert.ok(
      card.shadowRoot.innerHTML.includes(
        `<small>${language}: native duration 90</small>`,
      ),
    );
    const water = addStoredHotWaterSwitch(card, {
      is_boosted: true,
      boost_end: new Date(Date.now() + 90 * 60000).toISOString(),
    });
    card.setConfig({
      entities: [water.entity_id],
      device_types: ["hot_water"],
    });
    assert.ok(
      card
        ._renderPoweredDevice(water)
        .includes(`${language}: native duration 90`),
    );
    assert.ok(
      card.shadowRoot.innerHTML.includes(
        `<small>${language}: native duration 90</small>`,
      ),
    );
  }
});

test("climate and OpenTherm icon boost countdowns use native duration formatting in every language", async () => {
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
    for (const hotWater of [false, true]) {
      class Feature {
        _getOptions() {
          return [{ value: "boost", label: "Boost" }];
        }
        _availableModes() {
          return ["Shower"];
        }
        _presetIcon() {
          return "mdi:shower";
        }
        _render() {}
        requestUpdate() {}
      }
      const { card, states, context } = setup(
        hotWater
          ? { hotWaterPresetFeature: Feature }
          : { presetFeature: Feature },
      );
      card._hass.locale = { language };
      card._hass.formatEntityState = (source, value) => {
        if (source.attributes.device_class !== "duration")
          return value ?? source.state;
        assert.equal(source.attributes.unit_of_measurement, "min");
        return `${language}: duration ${source.state}`;
      };
      const state = hotWater
        ? addHotWater(card, {
            is_boosted: true,
            boost_time_remaining: 18,
            operation_list: ["Auto", "Shower"],
            opentherm_presets: [{ name: "Shower", duration_minutes: 30 }],
          })
        : states["climate.bedroom"];
      Object.assign(state.attributes, {
        is_boosted: true,
        boost_time_remaining: 18,
      });
      await new Promise((resolve) => setImmediate(resolve));
      const feature = new Feature();
      const { control, properties } = presetSelectFixture(context);
      feature.style = {};
      feature._hass = card._hass;
      feature._wiserIconControl = control;
      feature.shadowRoot = { querySelector: () => control };
      feature.getRootNode = () => ({
        host: {
          localName: "wiser-controls-card",
          _hass: card._hass,
          getBoundingClientRect: () => ({ width: 300 }),
        },
      });
      feature._stateObj = state;
      feature._config = { style: "icons", show_boost_remaining: true };
      try {
        if (hotWater) feature._render();
        else feature.updated();
        await Promise.resolve();
        assert.equal(
          properties["--wiser-boost-remaining"],
          JSON.stringify(`${language}: duration 18`),
        );
      } finally {
        feature.disconnectedCallback();
      }
    }
  }
});

test("state tooltips and default confirmation prompts use native HA translations in every language", () => {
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
    const { card, states, window, calls } = setup();
    const originalLocalize = card._hass.localize;
    card._hass.locale = { language };
    card._hass.localize = (key) =>
      ({
        "ui.components.state-content-picker.state": `${language}: native state`,
        "ui.dialogs.generic.default_confirmation_title": `${language}: native confirmation`,
      })[key] || originalLocalize(key);
    card.setConfig({
      entities: ["climate.bedroom"],
      device_options: { "climate.bedroom": { state_content: ["state"] } },
    });
    assert.ok(
      card.shadowRoot.innerHTML.includes(`title="${language}: native state"`),
    );
    const prompts = [];
    let confirmed = false;
    window.confirm = (message) => {
      prompts.push(message);
      return confirmed;
    };
    const room = states["climate.bedroom"];
    const action = {
      action: "perform-action",
      perform_action: "switch.turn_on",
      target: { entity_id: "switch.lamp" },
      confirmation: true,
    };
    const original = JSON.stringify(action);
    card._runAction(room, action);
    assert.equal(prompts[0], `${language}: native confirmation`);
    assert.equal(calls.length, 0);
    confirmed = true;
    card._runAction(room, action);
    assert.equal(calls.length, 1);
    assert.equal(calls[0][0], "switch");
    assert.equal(calls[0][1], "turn_on");
    assert.equal(calls[0][3], action.target);
    const custom = "My custom English confirmation";
    card._runAction(room, { ...action, confirmation: { text: custom } });
    assert.equal(prompts.at(-1), custom);
    assert.equal(calls.length, 2);
    assert.equal(JSON.stringify(action), original);
  }
});

test("boost menus use native minute/hour formatting and preserve service values in every language", async () => {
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
    const { card, states, calls } = setup();
    card._hass.locale = { language };
    card._hass.formatEntityState = (source) =>
      source.attributes.device_class === "duration"
        ? `${language}: native ${source.state} ${source.attributes.unit_of_measurement}`
        : source.state;
    states["climate.bedroom"].attributes.preset_modes = [
      "boost_30m",
      "boost_1h",
      "boost_2h",
      "boost_3h",
    ];
    card.setConfig({ entities: ["climate.bedroom"] });
    card._boostMenuOpen = true;
    card._render();
    for (const [minutes, value, unit] of [
      [30, 30, "min"],
      [60, 1, "h"],
      [120, 2, "h"],
      [180, 3, "h"],
      [23, 23, "min"],
      [90, 90, "min"],
    ]) {
      assert.equal(
        card._boostDurationLabel(minutes),
        `${language}: native ${value} ${unit}`,
      );
    }
    assert.ok(card.shadowRoot.innerHTML.includes(`${language}: native 30 min`));
    assert.ok(card.shadowRoot.innerHTML.includes(`${language}: native 3 h`));
    await card._boostAll("boost_1h");
    assert.equal(calls.at(-1)[2].preset_mode, "boost_1h");
    const water = addStoredHotWaterSwitch(card);
    card.setConfig({
      entities: [water.entity_id],
      device_types: ["hot_water"],
    });
    const options = card._hotWaterBoostOptions(water);
    assert.deepEqual(
      Array.from(options, (item) => item.data.time_period),
      [30, 60, 120, 180],
    );
    assert.equal(options[1].label, `${language}: native 1 h`);
    assert.equal(options[1].service, "boost_hotwater");
  }
});

test("Controls card and editor redraw from shared cold-start native resources", async () => {
  const { card, Editor, context, window } = setup();
  const originalGet = context.customElements.get;
  class Tile {
    static async getConfigElement() {
      return {};
    }
  }
  context.customElements.get = (name) =>
    ["hui-card-features-editor", "hui-card-features"].includes(name)
      ? class {}
      : name === "hui-tile-card"
        ? Tile
        : originalGet(name);
  const requests = [];
  const hass = {
    ...card._hass,
    connection: {},
    locale: { language: "fr" },
    localize: () => "",
    loadFragmentTranslation: async (fragment) => {
      requests.push(["fragment", fragment]);
      return (key) =>
        key === "ui.panel.config.devices.entities.control"
          ? "FROID CONTROLS"
          : undefined;
    },
    loadBackendTranslation: async (category) => {
      requests.push([category]);
      return (key) =>
        key === "component.climate.entity_component._.state.heat"
          ? "FROID HEATING"
          : undefined;
    },
  };
  const editor = new Editor();
  editor._entries = [];
  editor.setConfig({});
  card.hass = hass;
  editor.hass = hass;
  await window.WiserRoomsLocalize.ensureTranslations(hass);
  await Promise.resolve();
  assert.equal(requests.length, 4);
  assert.equal(
    card._hass.localize("ui.panel.config.devices.entities.control"),
    "FROID CONTROLS",
  );
  assert.equal(
    editor._hass.localize("component.climate.entity_component._.state.heat"),
    "FROID HEATING",
  );
  assert.notEqual(card._hass, hass);
  assert.notEqual(editor._hass, hass);
});

test("device-tab actions and hidden indicators translate in every language and after native resources load", () => {
  const { card, Editor, window } = setup();
  const editor = new Editor();
  editor._entries = card._entries;
  editor.setConfig({ excluded_entities: ["climate.bedroom"] });
  const buttons = Object.fromEntries(
    ["hide", "left", "right"].map((action) => [
      action,
      {
        attributes: {},
        setAttribute(key, value) {
          this.attributes[key] = value;
        },
        querySelector() {
          return { setAttribute() {} };
        },
      },
    ]),
  );
  const tools = {
    querySelector: (selector) =>
      buttons[/data-action="([^"]+)"/.exec(selector)?.[1]],
  };
  const row = { append() {} };
  editor._tabs.querySelector = (selector) =>
    selector === ".room-tools"
      ? tools
      : selector.startsWith(".room-tab-bar[")
        ? row
        : null;
  editor._tabs.querySelectorAll = () => [];
  const directory = path.resolve(__dirname, "../src/localize/languages");
  for (const file of fs.readdirSync(directory)) {
    const language = file.slice(0, -5);
    editor._config = { excluded_entities: ["climate.bedroom"] };
    editor._selectedRoom = "climate.bedroom";
    editor._hass = {
      ...card._hass,
      locale: { language },
      localize: (key) => `${language}: ${key}`,
    };
    const rooms = editor._rooms();
    editor._renderTabs(rooms);
    const text = (key) => window.WiserRoomsLocalize.localize(editor._hass, key);
    assert.equal(buttons.hide.attributes.label, `${language}: ui.common.show`);
    assert.equal(
      buttons.left.attributes.label,
      text("editor_move_device_left"),
    );
    assert.equal(
      buttons.right.attributes.label,
      text("editor_move_device_right"),
    );
    assert.ok(
      editor._tabs.innerHTML.includes(
        `${language}: ui.panel.config.entities.picker.status.hidden`,
      ),
    );
    assert.ok(
      editor._tabs.innerHTML.includes(
        `label="${text("editor_move_device_right")}"`,
      ),
    );
    editor._config = {};
    editor._renderTabs(rooms);
    assert.equal(buttons.hide.attributes.label, `${language}: ui.common.hide`);
  }
  editor._config = { excluded_entities: ["climate.bedroom"] };
  editor._hass = {
    ...card._hass,
    locale: { language: "fr" },
    localize: () => "",
  };
  const rooms = editor._rooms();
  editor._renderTabs(rooms);
  const before = editor._individualTabsSignature;
  editor._hass = { ...editor._hass, localize: (key) => `FR native: ${key}` };
  editor._renderTabs(rooms);
  assert.notEqual(editor._individualTabsSignature, before);
  assert.ok(
    editor._tabs.innerHTML.includes(
      "FR native: ui.panel.config.entities.picker.status.hidden",
    ),
  );
  assert.equal(buttons.hide.attributes.label, "FR native: ui.common.show");
});
