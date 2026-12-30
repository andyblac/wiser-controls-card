/* Bundled before the card by scripts/build.mjs. */
(() => {
  const languages = __WISER_ROOMS_TRANSLATIONS__;

  // Home Assistant owns generic UI and entity-state wording. Local files only
  // provide translations for Wiser-specific concepts.
  const nativeKeys = {
    panel_menu: "ui.sidebar.sidebar_toggle",
    all_off: "ui.card.toggle-group.all_off",
    temperature_none: "ui.common.none",
    cancel_all: "ui.card.script.cancel_all",
    shutter_one:
      "ui.dialogs.entity_registry.editor.device_classes.cover.shutter",
    shutter_other:
      "ui.panel.lovelace.editor.features.types.area-controls.controls_options.cover-shutter",
    light_one: "ui.panel.lovelace.editor.card.light.name",
    light_other: "panel.light",
    panel_zigbee: "ui.panel.config.zha.network.caption",

    room_type: "ui.components.selectors.selector.types.area",
    mode: "ui.card.climate.mode",
    details: "ui.panel.lovelace.editor.action-editor.actions.more-info",
    press: "ui.card.button.press",
    state: "ui.components.state-content-picker.state",
    confirm_action: "ui.dialogs.generic.default_confirmation_title",
    position:
      "component.cover.entity_component._.state_attributes.current_position.name",
    brightness:
      "component.light.entity_component._.state_attributes.brightness.name",
    open_cover: "ui.card.cover.open_cover",
    close_cover: "ui.card.cover.close_cover",
    stop_cover: "ui.card.cover.stop_cover",
    turn_on: "ui.card.common.turn_on",
    turn_off: "ui.card.common.turn_off",
    all: "ui.components.selectors.automation_behavior.trigger.options.all.label",
    show: "ui.common.show",
    hide: "ui.common.hide",
    hidden: "ui.panel.config.entities.picker.status.hidden",
    name: "ui.common.name",
    unavailable: "state.default.unavailable",
    unknown: "state.default.unknown",
    on: "component.switch.entity_component._.state.on",
    off: "component.switch.entity_component._.state.off",
    current: "ui.card.climate.currently",
    target: "ui.card.climate.target",
    title: "ui.panel.lovelace.editor.card.generic.title",
    entity: "ui.panel.lovelace.editor.card.generic.entity",
    features: "ui.panel.lovelace.editor.card.generic.features",
    features_position: "ui.panel.lovelace.editor.card.tile.features_position",
    bottom:
      "ui.panel.lovelace.editor.card.tile.features_position_options.bottom",
    inline:
      "ui.panel.lovelace.editor.card.tile.features_position_options.inline",
    state_content: "ui.panel.lovelace.editor.card.tile.state_content",
    icon: "ui.panel.lovelace.editor.card.generic.icon",
    color: "ui.panel.lovelace.editor.card.tile.color",
    hide_state: "ui.panel.lovelace.editor.card.tile.hide_state",
    content: "ui.panel.lovelace.editor.card.generic.content",
    interactions: "ui.panel.lovelace.editor.card.generic.interactions",
    heating: "component.climate.entity_component._.state.heat",
    cooling:
      "component.climate.entity_component._.state_attributes.hvac_action.state.cooling",
    cool: "component.climate.entity_component._.state.cool",
    idle: "component.climate.entity_component._.state_attributes.hvac_action.state.idle",
    lights: "panel.light",
    shutters:
      "ui.panel.lovelace.editor.features.types.area-controls.controls_options.cover-shutter",
    open: "component.cover.entity_component._.state.open",
    closed: "component.cover.entity_component._.state.closed",
    opening: "component.cover.entity_component._.state.opening",
    closing: "component.cover.entity_component._.state.closing",
    previous: "ui.common.previous",
    next: "ui.common.next",
    schedule: "ui.panel.config.helpers.types.schedule",
    manual: "ui.panel.lovelace.editor.card.generic.manual",
    hubs: "ui.panel.config.integrations.integration_page.entries_hub",
    panel_title: "ui.panel.config.devices.entities.control",
    panel_overview: "panel.home",
    panel_devices: "ui.panel.config.devices.caption",
    panel_detail_heating: "component.climate.entity_component._.state.heat",
    heating_action:
      "component.climate.entity_component._.state_attributes.hvac_action.state.heating",
    panel_detail_light: "ui.panel.lovelace.editor.card.light.name",
    panel_detail_shutter:
      "ui.dialogs.entity_registry.editor.device_classes.cover.shutter",
    panel_detail_states: [
      "ui.panel.config.tools.tabs.states.title",
      "ui.panel.config.developer-tools.tabs.states.title",
    ],
    panel_detail_settings: "ui.dialogs.entity_registry.settings",
    panel_detail_activity: "ui.dialogs.more_info_control.logbook",
    panel_power:
      "ui.dialogs.entity_registry.editor.device_classes.binary_sensor.power",
    panel_schedule: "ui.panel.config.helpers.types.schedule",
    panel_modes: "ui.card.alarm_control_panel.modes_label",
    panel_device_firmware:
      "ui.panel.config.devices.data_table.firmware_version",
    panel_device_serial:
      "component.wiser.entity.sensor.signal.state_attributes.serial_number.name",
    panel_cancel: "ui.common.cancel",
    panel_save: "ui.common.save",
    panel_retry: "ui.panel.app.retry",
    passive_mode: "component.wiser.entity.switch.passive_mode.name",
  };

  const languageFor = (hass) => {
    const language = (
      hass?.locale?.language ||
      hass?.language ||
      (typeof document !== "undefined" ? document.documentElement?.lang : "") ||
      "en-US"
    )
      .replace(/_/g, "-")
      .toLowerCase();
    if (language === "en-gb") return "en-GB";
    const supported = {
      da: "da",
      de: "de",
      es: "es",
      fi: "fi",
      fr: "fr",
      hu: "hu",
      nb: "nb",
      no: "nb",
      nl: "nl",
      pt: "pt",
      sv: "sv",
    };
    const matched = supported[language.split("-")[0]];
    if (matched) return matched;
    return "en-US";
  };

  const translationLoads = new WeakMap();
  const translationContexts = new WeakMap();
  const translatedLanguages = new WeakMap();
  const localizerContexts = new WeakMap();
  const translationContext = (hass) =>
    hass.connection ||
    translationContexts.get(hass) ||
    (hass.localize && localizerContexts.get(hass.localize)) ||
    hass;
  const translationLanguage = (hass) =>
    hass.locale?.language || hass.language || "en";
  const ensureTranslations = (hass) => {
    if (!hass?.loadFragmentTranslation && !hass?.loadBackendTranslation)
      return undefined;
    const context = translationContext(hass);
    let cache = translationLoads.get(context);
    if (!cache) {
      cache = new Map();
      translationLoads.set(context, cache);
    }
    const language = translationLanguage(hass);
    if (cache.get(language)?.promise) return cache.get(language).promise;
    const entry = { localizers: [] };
    cache.set(language, entry);
    const fragments = [
      ...new Set(
        Object.values(nativeKeys)
          .flat()
          .map((key) => /^ui\.panel\.([^.]+)\./.exec(key)?.[1])
          .filter((fragment) => fragment && fragment !== "app"),
      ),
    ];
    const requests = [];
    if (hass.loadFragmentTranslation)
      requests.push(
        ...fragments.map((fragment) =>
          Promise.resolve().then(() => hass.loadFragmentTranslation(fragment)),
        ),
      );
    if (hass.loadBackendTranslation) {
      requests.push(
        Promise.resolve().then(() =>
          hass.loadBackendTranslation("entity_component", [
            "binary_sensor",
            "switch",
            "cover",
            "select",
            "sensor",
            "climate",
            "water_heater",
            "light",
          ]),
        ),
      );
      requests.push(
        Promise.resolve().then(() =>
          hass.loadBackendTranslation("entity", ["wiser"]),
        ),
      );
    }
    entry.promise = Promise.all(requests)
      .then((localizers) => {
        entry.localizers = localizers.filter(
          (value) => typeof value === "function",
        );
      })
      .catch((error) => {
        // Retry on a later HA update and retain the original English diagnostic.
        console.error(
          "Unable to load Home Assistant Controls translations",
          error,
        );
        entry.promise = undefined;
      });
    return entry.promise;
  };

  const localize = (hass, key, values = {}) => {
    const nativeKey = nativeKeys[key];
    const native =
      nativeKey &&
      [nativeKey]
        .flat()
        .map((key) => nativeText(hass, key))
        .find(Boolean);
    const language = languageFor(hass);
    const fallback =
      languages[language]?.[key] || languages["en-US"]?.[key] || key;
    const value = nativeKey
      ? native && native !== nativeKey
        ? native
        : ""
      : fallback;
    return value.replace(/\{(\w+)\}/g, (token, name) =>
      String(values[name] ?? token),
    );
  };

  const nativeText = (hass, key, ...args) => {
    // A copied HA context can retain our wrapper while its profile language changes.
    const wrapperLanguage =
      hass?.localize && translatedLanguages.get(hass.localize);
    const value =
      !hass ||
      (wrapperLanguage && wrapperLanguage !== translationLanguage(hass))
        ? undefined
        : hass.localize?.(key, ...args);
    if (value && value !== key) return value;
    const entry =
      hass &&
      translationLoads
        .get(translationContext(hass))
        ?.get(translationLanguage(hass));
    return (
      entry?.localizers
        .map((lookup) => lookup(key, ...args))
        .find((text) => text && text !== key) || ""
    );
  };
  const withTranslations = (hass) => {
    // Publish a fresh context so native children redraw before HA updates its localizer.
    const translated = {
      ...hass,
      localize: (key, ...args) => nativeText(hass, key, ...args),
    };
    translationContexts.set(translated, translationContext(hass));
    translatedLanguages.set(translated.localize, translationLanguage(hass));
    localizerContexts.set(translated.localize, translationContext(hass));
    return translated;
  };

  // Keep the original diagnostic in English; HA supplies user-language UI text.
  const errorMessage = async (hass, error, service, fallback = "") => {
    console.error("Wiser request failed", service, error?.cause || error);
    if (error?.translation_domain && error?.translation_key) {
      try {
        const loaded = await hass?.loadBackendTranslation?.("exceptions", [
          error.translation_domain,
        ]);
        const key = `component.${error.translation_domain}.exceptions.${error.translation_key}.message`;
        const value = (
          typeof loaded === "function" ? loaded : hass?.localize
        )?.(key, error.translation_placeholders || {});
        if (value && value !== key) return value;
      } catch (_error) {
        /* Retain the server diagnostic if translations cannot load. */
      }
    }
    const key = "ui.notification_toast.action_failed";
    const value = hass?.localize?.(key, { service });
    return (
      fallback ||
      error?.message ||
      (value && value !== key ? value : String(error))
    );
  };

  const entityLabel = (hass, state, entry) => {
    // Only full registry entries distinguish shared defaults from custom names.
    if (!state || !entry || !Object.hasOwn(entry, "original_name"))
      return undefined;
    if (entry.name) return entry.name;
    if (entry.platform !== "wiser") return undefined;
    const domain = state.entity_id.split(".")[0];
    const key =
      entry.translation_key &&
      `component.wiser.entity.${domain}.${entry.translation_key}.name`;
    // Registry entries omit the values used by dynamic entity names. Preserve
    // their tokens during HA formatting, then use the backend name below.
    // Checking afterwards alone is too late: HA logs MISSING_VALUE first.
    const ownLabel =
      key &&
      nativeText(hass, key, {
        channel: "{channel}",
        name: "{name}",
        sensor: "{sensor}",
      });
    if (ownLabel) return !/\{[^}]+\}/.test(ownLabel) ? ownLabel : undefined;
    // An attribute-only translation key must still retain the native class name.
    const label =
      ["sensor", "binary_sensor"].includes(domain) &&
      state.attributes?.device_class &&
      nativeText(
        hass,
        `component.${domain}.entity_component.${state.attributes.device_class}.name`,
      );
    return label || undefined;
  };

  const nativeAttribute = (key) =>
    ({
      current_lift: "current_position",
      current_tilt: "current_tilt_position",
    })[key] || key;

  const attributeLabel = (hass, key, state) => {
    if (key === "current_state" && state) return localize(hass, "state") || key;
    key = nativeAttribute(key);
    const fallback = key
      .replaceAll("_", " ")
      .replace(/^./, (character) => character.toUpperCase());
    const native = state && hass?.formatEntityAttributeName?.(state, key);
    if (native && native !== fallback) return native;
    if (["respect_summer_comfort", "respect_seasonal_comfort"].includes(key)) {
      const label = nativeText(
        hass,
        `component.wiser.entity.switch.${key}.name`,
      );
      if (label) return label;
    }
    return native || fallback;
  };

  const attributeValue = (hass, value, key = "", state) => {
    // The original entity supplies the registry translation key and device class.
    // Pass the value explicitly for attributes merged from related entities.
    if (state && ["unknown", "unavailable"].includes(state.state)) {
      return (
        hass?.formatEntityState?.(state) ||
        hass?.localize?.(`state.default.${state.state}`) ||
        state.state
      );
    }
    if (
      key === "next_day_change" &&
      typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
      // This is a calendar day, not a timestamp: never shift it by the user's timezone.
      const date = new Date(`${value}T12:00:00Z`);
      if (!Number.isNaN(date.getTime())) {
        return new Intl.DateTimeFormat(
          (
            hass?.locale?.language ||
            hass?.language ||
            languageFor(hass)
          ).replaceAll("_", "-"),
          { weekday: "long", timeZone: "UTC" },
        ).format(date);
      }
    }
    if (typeof value === "boolean") {
      const native = nativeText(
        hass,
        `component.binary_sensor.entity_component._.state.${value ? "on" : "off"}`,
      );
      if (native) return native;
    }
    if (
      ["covering_type", "facade"].includes(key) &&
      typeof value === "string" &&
      ["unknown", "unavailable"].includes(value.toLowerCase())
    ) {
      const native = nativeText(hass, `state.default.${value.toLowerCase()}`);
      if (native) return native;
    }
    if (key === "covering_type" && typeof value === "string") {
      const native = nativeText(
        hass,
        `component.cover.entity_component.${value.toLowerCase()}.name`,
      );
      if (native) return native;
    }
    if (key === "facade" && typeof value === "string") {
      const direction = value.toLowerCase().replaceAll(/[ _-]/g, "");
      const cardinal =
        {
          north: "n",
          northeast: "ne",
          east: "e",
          southeast: "se",
          south: "s",
          southwest: "sw",
          west: "w",
          northwest: "nw",
        }[direction] || direction;
      const native = nativeText(
        hass,
        `ui.card.weather.cardinal_direction.${cardinal}`,
      );
      if (native) return native;
    }
    if (key === "current_state" && state)
      return hass?.formatEntityState?.(state) || state.state;
    key = nativeAttribute(key);
    return (
      (state && hass?.formatEntityAttributeValue?.(state, key, value)) ||
      (value == null
        ? hass?.localize?.("state.default.unknown")
        : String(value))
    );
  };

  window.WiserRoomsLocalize = {
    languageFor,
    localize,
    ensureTranslations,
    withTranslations,
    attributeLabel,
    attributeValue,
    entityLabel,
    errorMessage,
  };
})();
