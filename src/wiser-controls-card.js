/* Wiser controls dashboard card. Bundled with the integration. */
(() => {
  const CARD_VERSION = "__WISER_CARD_VERSION__";
  console.info(
    `%c WISER-CONTROLS-CARD %c ${CARD_VERSION} `,
    "color:#000;background:#3dcd58;font-weight:bold;padding:2px 6px;border-radius:4px 0 0 4px;",
    "color:#3dcd58;background:#000;font-weight:bold;padding:2px 6px;border-radius:0 4px 4px 0;",
  );
  const {
    localize: text,
    languageFor,
    errorMessage,
    ensureTranslations,
    withTranslations,
  } = window.WiserRoomsLocalize;
  const DEVICE_TYPES = ["heating", "hot_water", "shutters", "lights", "plugs"];
  const FEATURES = ["modes", "temperature", "advance"];
  const LEGACY_CONFIG_KEYS = {
    room_columns: "device_columns",
    mobile_room_columns: "mobile_device_columns",
    room_types: "device_types",
    room_order: "device_order",
    room_configuration: "device_configuration",
    room_options: "device_options",
  };
  const CARD_CONFIG_ORDER = [
    "type",
    "title",
    "device_columns",
    "mobile_device_columns",
    "admin_only_header_controls",
    "header_button_style",
    "hubs",
    "hub_configs",
    "split_hubs",
    "device_types",
    "split_heating_channels",
    "entities",
    "excluded_entities",
    "device_order",
    "temperature_status",
    "temperature_focus",
    "device_configuration",
    "master_options_by_type",
    "device_options",
    "secondary_status",
    "features",
    "tap_action",
    "hold_action",
    "double_tap_action",
    "icon_tap_action",
    "icon_hold_action",
    "icon_double_tap_action",
    "grid_options",
  ];
  const ROOM_CONFIG_ORDER = [
    "name",
    "icon",
    "color",
    "show_entity_picture",
    "hide_state",
    "state_content",
    "temperature_status",
    "temperature_focus",
    "show_temperatures",
    "show_next_schedule",
    "show_heating_glow",
    "secondary_status",
    "features_position",
    "features",
    "tap_action",
    "hold_action",
    "double_tap_action",
    "icon_tap_action",
    "icon_hold_action",
    "icon_double_tap_action",
  ];
  const NATIVE_FEATURE_ORDER = [
    "type",
    "entity",
    "entities",
    "state_content",
    "show_labels",
    "preset_modes",
    "show_boost_remaining",
  ];
  const SECONDARY_STATUS_ORDER = [
    "entity",
    "entities",
    "state_content",
    "show_labels",
  ];
  const SHARED_CARD_CONFIG_KEYS = new Set([
    "type",
    "title",
    "device_columns",
    "mobile_device_columns",
    "admin_only_header_controls",
    "header_button_style",
    "split_hubs",
    "hub_configs",
    "grid_options",
  ]);
  const WISER_PRESET_ALIASES = {
    advance_schedule: ["advance_schedule", "Advance Schedule"],
    cancel_overrides: ["cancel_overrides", "Cancel Overrides"],
    boost_30m: ["boost_30m", "Boost 30m"],
    boost_1h: ["boost_1h", "Boost 1h"],
    boost_2h: ["boost_2h", "Boost 2h"],
    boost_3h: ["boost_3h", "Boost 3h"],
  };
  const WISER_PRESET_MODES = Object.keys(WISER_PRESET_ALIASES);
  const BOOST_PRESET_MODES = ["boost_30m", "boost_1h", "boost_2h", "boost_3h"];
  const BOOST_DURATIONS = [30, 60, 120, 180];
  const presetKey = (value) =>
    WISER_PRESET_MODES.find(
      (key) => key === value || WISER_PRESET_ALIASES[key].includes(value),
    );
  const presetMode = (state, value) => {
    const key = presetKey(value);
    const supported = state?.attributes?.preset_modes;
    return key && Array.isArray(supported)
      ? WISER_PRESET_ALIASES[key].find((mode) => supported.includes(mode))
      : undefined;
  };
  const supportsPreset = (state, value) => Boolean(presetMode(state, value));
  const LEGACY_SECONDARY_STATUS_FEATURE = "wiser-secondary-status-feature";
  const LEGACY_OVERRIDE_STATUS_FEATURE = "wiser-override-status-feature";
  const NEXT_SCHEDULE_FEATURE = "wiser-next-schedule-feature";
  const PASSIVE_MODE_FEATURE = "wiser-passive-mode-feature";
  const HOT_WATER_MODES_FEATURE = "opentherm-hot-water-control-modes-feature";
  const HOT_WATER_PRESETS_FEATURE =
    "opentherm-hot-water-control-presets-feature";
  const WISER_NAME_TYPE = "wiser_name";
  const WISER_NAME_LABEL = "Wiser name";
  const WISER_NAME_PICKER_VALUE = "___wiser_name___";
  const WISER_NAME_PICKER_PATCHED = Symbol("wiser-name-picker-patched");
  const TARGET_OVERRIDE_PENDING_MS = 5000;
  const entityRegistryRequests = new WeakMap();
  const wiserConfigEntryRequests = new WeakMap();
  const entityRegistryEntries = (hass) => {
    const key = hass.connection || hass;
    let request = entityRegistryRequests.get(key);
    if (!request) {
      request = hass
        .callWS({ type: "config/entity_registry/list" })
        .catch((error) => {
          entityRegistryRequests.delete(key);
          throw error;
        });
      entityRegistryRequests.set(key, request);
    }
    return request;
  };
  const wiserConfigEntries = (hass) => {
    const key = hass.connection || hass;
    let request = wiserConfigEntryRequests.get(key);
    if (!request) {
      request = hass
        .callWS({ type: "config_entries/get", domain: "wiser" })
        .then((entries) => (Array.isArray(entries) ? entries : []))
        .catch((error) => {
          wiserConfigEntryRequests.delete(key);
          throw error;
        });
      wiserConfigEntryRequests.set(key, request);
    }
    return request;
  };
  const isLegacySecondaryFeature = (feature) =>
    feature?.type === `custom:${LEGACY_SECONDARY_STATUS_FEATURE}`;
  const isLegacyOverrideFeature = (feature) =>
    feature?.type === `custom:${LEGACY_OVERRIDE_STATUS_FEATURE}`;
  const isIconFeature = (feature) =>
    [NEXT_SCHEDULE_FEATURE, PASSIVE_MODE_FEATURE].includes(
      feature?.type?.replace(/^custom:/, ""),
    );
  const normalizedStateContent = (value) =>
    Array.isArray(value) && value.length
      ? value
      : typeof value === "string" && value
        ? [value]
        : ["state"];
  const normalizedSecondaryStateContent = (value) =>
    Array.isArray(value)
      ? value.filter(Boolean)
      : typeof value === "string" && value
        ? [value]
        : [];
  const featureForRoom = (feature, id) => {
    if (
      !feature.entities ||
      typeof feature.entities !== "object" ||
      Array.isArray(feature.entities)
    )
      return feature;
    const resolved = { ...feature };
    const entity = feature.entities[id];
    delete resolved.entities;
    if (typeof entity === "string" && entity) resolved.entity = entity;
    else delete resolved.entity;
    return resolved;
  };
  const secondaryStatusFromFeature = (feature) => {
    if (!isLegacySecondaryFeature(feature)) return undefined;
    const status = { ...feature };
    delete status.type;
    if (status.override_end_time) {
      status.state_content = [
        ...new Set([
          ...normalizedStateContent(status.state_content),
          "override_end_time",
        ]),
      ];
      delete status.override_end_time;
    } else status.state_content = normalizedStateContent(status.state_content);
    return status;
  };
  const migrateLegacyOptions = (value) => {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      !Array.isArray(value.features)
    )
      return value;
    const legacy = value.features.find(isLegacySecondaryFeature);
    const overrideEnd = value.features.some(isLegacyOverrideFeature);
    if (!legacy && !overrideEnd) return value;
    const migrated = {
      ...value,
      features: value.features.filter(
        (feature) =>
          !isLegacySecondaryFeature(feature) &&
          !isLegacyOverrideFeature(feature),
      ),
    };
    if (!migrated.secondary_status && legacy)
      migrated.secondary_status = secondaryStatusFromFeature(legacy);
    if (overrideEnd) {
      const status =
        migrated.secondary_status &&
        typeof migrated.secondary_status === "object" &&
        !Array.isArray(migrated.secondary_status)
          ? { ...migrated.secondary_status }
          : {};
      status.state_content = [
        ...new Set([
          ...normalizedSecondaryStateContent(status.state_content),
          "override_end_time",
        ]),
      ];
      migrated.secondary_status = status;
    }
    return migrated;
  };
  const migrateLegacyConfig = (value) => {
    let config = migrateLegacyOptions(value);
    if (Array.isArray(config.hub_configs)) {
      config = {
        ...config,
        hub_configs: config.hub_configs.map((options) => {
          const migrated = migrateLegacyConfig(options);
          return { ...migrated, hub: options.hub };
        }),
      };
    }
    if (
      config.device_options &&
      typeof config.device_options === "object" &&
      !Array.isArray(config.device_options)
    ) {
      config = {
        ...config,
        device_options: Object.fromEntries(
          Object.entries(config.device_options).map(([id, options]) => [
            id,
            migrateLegacyOptions(options),
          ]),
        ),
      };
    }
    if (
      config.master_options_by_type &&
      typeof config.master_options_by_type === "object" &&
      !Array.isArray(config.master_options_by_type)
    ) {
      config = {
        ...config,
        master_options_by_type: Object.fromEntries(
          Object.entries(config.master_options_by_type).map(
            ([type, options]) => [type, migrateLegacyOptions(options)],
          ),
        ),
      };
    }
    return config;
  };
  const secondaryStatusForRoom = (config, id, state) => {
    const options = roomConfig(config, id);
    const direct = options.secondary_status;
    if (direct && typeof direct === "object" && !Array.isArray(direct)) {
      if (!normalizedSecondaryStateContent(direct.state_content).length)
        return undefined;
      return { kind: "secondary-status", ...featureForRoom(direct, id) };
    }
    return undefined;
  };
  const normalizeConfig = (value) => {
    const config = { ...(value || {}) };
    for (const [legacy, current] of Object.entries(LEGACY_CONFIG_KEYS)) {
      if (!Object.hasOwn(config, current) && Object.hasOwn(config, legacy))
        config[current] = config[legacy];
      delete config[legacy];
    }
    if (config.type === "custom:wiser-rooms-card")
      config.type = "custom:wiser-controls-card";
    return migrateLegacyConfig(config);
  };
  const masterMode = (config) => config.device_configuration === "master";
  const typeForEntity = (id) =>
    id?.startsWith("water_heater.")
      ? "hot_water"
      : id?.startsWith("cover.")
        ? "shutters"
        : id?.startsWith("light.")
          ? "lights"
          : id?.startsWith("switch.")
            ? "plugs"
            : "heating";
  const masterOptions = (config, id) =>
    config.master_options_by_type?.[typeForEntity(id)];
  const roomConfig = (config, id) => ({
    ...config,
    ...(masterMode(config)
      ? masterOptions(config, id)
      : config.device_options?.[id]),
  });
  const temperatureVisibility = (options) =>
    options.temperature_status ||
    (options.show_temperatures === false
      ? "none"
      : options.temperature_focus === "current_only"
        ? "current"
        : options.temperature_focus === "none"
          ? "none"
          : "both");
  const temperatureFocus = (options) =>
    options.temperature_focus === "target" ? "target" : "current";
  const temperatureStatus = (options) => {
    const visibility = temperatureVisibility(options);
    return visibility === "both"
      ? temperatureFocus(options)
      : visibility === "none"
        ? "none"
        : `${visibility}_only`;
  };
  const temperatureReading = (options, current, target) => {
    const visibility = temperatureVisibility(options);
    if (visibility === "current") return escape(current);
    if (visibility === "target") return escape(target);
    return temperatureFocus(options) === "target"
      ? `<small>${escape(current)}</small> ${escape(target)}`
      : `${escape(current)}<small> ${escape(target)}</small>`;
  };
  const heatingGlow = (options) =>
    options.show_heating_glow === true
      ? "low"
      : ["low", "high"].includes(options.show_heating_glow)
        ? options.show_heating_glow
        : "off";
  const isNativeFeatureList = (value) =>
    Array.isArray(value) &&
    value.every(
      (feature) =>
        feature && typeof feature === "object" && !Array.isArray(feature),
    );
  const uniqueNativeFeatures = (list) =>
    list.filter(
      (feature, index) =>
        list.findIndex((item) => item.type === feature.type) === index,
    );
  const fallbackFeatures = (config) =>
    config.features === undefined ? FEATURES : [];
  const featureOrder = () =>
    FEATURES.map((value, index) => `--feature-${value}:${index}`).join(";");
  const nativeFeatures = (config, id, state) => {
    const supported = Array.isArray(state?.attributes?.preset_modes)
      ? state.attributes.preset_modes
      : [];
    const presetModes = WISER_PRESET_MODES.map((mode) =>
      presetMode(state, mode),
    ).filter(Boolean);
    if (!presetModes.length) presetModes.push("Advance Schedule");
    const list =
      config.features ??
      (id.startsWith("water_heater.")
        ? [
            { type: `custom:${HOT_WATER_MODES_FEATURE}` },
            { type: "target-temperature" },
            { type: `custom:${HOT_WATER_PRESETS_FEATURE}` },
          ]
        : FEATURES.flatMap((value) => {
            const cover = id.startsWith("cover.");
            const light = id.startsWith("light.");
            if (light)
              return value === "modes"
                ? [{ type: "toggle" }]
                : value === "temperature"
                  ? [{ type: "light-brightness" }]
                  : [];
            if (id.startsWith("switch."))
              return value === "modes" ? [{ type: "toggle" }] : [];
            if (value === "modes")
              return [
                { type: cover ? "cover-open-close" : "climate-hvac-modes" },
              ];
            if (value === "temperature")
              return [
                { type: cover ? "cover-position" : "target-temperature" },
              ];
            return cover
              ? []
              : [{ type: "climate-preset-modes", preset_modes: presetModes }];
          }));
    return uniqueNativeFeatures(
      list.map((feature) =>
        feature.type === "climate-preset-modes" &&
        !Array.isArray(feature.preset_modes)
          ? { ...feature, preset_modes: presetModes }
          : feature,
      ),
    );
  };
  const validNativeFeatures = (value) =>
    Array.isArray(value) &&
    value.every(
      (feature) =>
        feature &&
        typeof feature === "object" &&
        typeof feature.type === "string" &&
        feature.type.length,
    );
  const validAction = (value) =>
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof value.action === "string";
  const orderedObject = (value, order, transform = {}) => {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return value;
    const result = {};
    for (const key of order)
      if (Object.hasOwn(value, key))
        result[key] = transform[key] ? transform[key](value[key]) : value[key];
    for (const key of Object.keys(value))
      if (!Object.hasOwn(result, key)) result[key] = value[key];
    for (const key of Object.getOwnPropertySymbols(value))
      result[key] = value[key];
    return result;
  };
  const orderedNativeFeatures = (value) =>
    Array.isArray(value)
      ? value.map((feature) => orderedObject(feature, NATIVE_FEATURE_ORDER))
      : value;
  const orderedSecondaryStatus = (value) =>
    orderedObject(value, SECONDARY_STATUS_ORDER);
  const compactRoomConfig = (value) => {
    if (!value || typeof value !== "object" || Array.isArray(value))
      return value;
    const compact = { ...value };
    if (JSON.stringify(compact.name) === '[{"type":"area"}]')
      delete compact.name;
    if (compact.color === "state") delete compact.color;
    if (compact.show_entity_picture === false)
      delete compact.show_entity_picture;
    if (compact.hide_state === false) delete compact.hide_state;
    if (compact.temperature_focus === "current")
      delete compact.temperature_focus;
    if (compact.show_temperatures === true) delete compact.show_temperatures;
    if (compact.show_next_schedule === true) delete compact.show_next_schedule;
    if (
      compact.show_heating_glow === false ||
      compact.show_heating_glow === "off"
    )
      delete compact.show_heating_glow;
    if (compact.features_position === "bottom")
      delete compact.features_position;
    return compact;
  };
  const orderedRoomConfig = (value) =>
    orderedObject(compactRoomConfig(value), ROOM_CONFIG_ORDER, {
      secondary_status: orderedSecondaryStatus,
      features: orderedNativeFeatures,
    });
  const orderedRoomMap = (value) =>
    Object.fromEntries(
      Object.entries(value || {}).flatMap(([id, options]) => {
        const ordered = orderedRoomConfig(options);
        return ordered && Object.keys(ordered).length ? [[id, ordered]] : [];
      }),
    );
  const orderedMasterTypes = (value) =>
    Object.fromEntries(
      DEVICE_TYPES.flatMap((type) => {
        if (!value || !Object.hasOwn(value, type)) return [];
        const ordered = orderedRoomConfig(value[type]);
        return ordered && Object.keys(ordered).length ? [[type, ordered]] : [];
      }),
    );
  const orderedCardConfig = (value) => {
    const compact = { ...(value || {}) };
    if (compact.temperature_focus === "current")
      delete compact.temperature_focus;
    const ordered = orderedObject(compact, CARD_CONFIG_ORDER, {
      hub_configs: (configs) =>
        Array.isArray(configs)
          ? configs.map((config) => {
              const { hub, ...options } = config;
              return { hub, ...orderedCardConfig(options) };
            })
          : configs,
      master_options_by_type: orderedMasterTypes,
      device_options: orderedRoomMap,
      secondary_status: orderedSecondaryStatus,
      features: orderedNativeFeatures,
    });
    if (
      ordered.master_options_by_type &&
      !Object.keys(ordered.master_options_by_type).length
    )
      delete ordered.master_options_by_type;
    if (ordered.device_options && !Object.keys(ordered.device_options).length)
      delete ordered.device_options;
    return ordered;
  };
  let nativeLoading;
  const loadNativeFeatures = () => {
    if (!nativeLoading)
      nativeLoading = (async () => {
        if (!customElements.get("hui-tile-card")) {
          if (!window.loadCardHelpers)
            throw new Error("Home Assistant card helpers are unavailable");
          const helpers = await window.loadCardHelpers();
          await helpers.createCardElement({
            type: "tile",
            entity: "climate.wiser_feature_loader",
          });
          await customElements.whenDefined("hui-tile-card");
        }
        const Tile = customElements.get("hui-tile-card");
        await Tile.getConfigElement();
        if (
          !customElements.get("hui-card-features-editor") ||
          !customElements.get("hui-card-features")
        )
          throw new Error(
            "Native Tile features are unavailable in this Home Assistant version",
          );
      })().catch((error) => {
        nativeLoading = undefined;
        throw error;
      });
    return nativeLoading;
  };
  const PREVIEW_ROOM = Symbol.for("wiser-rooms-card-preview-room");
  const PREVIEW_ROOMS = Symbol.for("wiser-rooms-card-preview-rooms");
  const PREVIEW_ALL_TYPES = Symbol.for("wiser-rooms-card-preview-all-types");
  const escape = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const unbrandName = (value) => {
    const name = String(value ?? "");
    const unbranded = name.replace(/^wiser\s+/i, "").trimStart();
    return unbranded || name;
  };
  const wiserName = (state) => String(state?.attributes?.name ?? "");
  const resolvedEntityName = (state, configuredName) => {
    const resolve = (item) =>
      item?.type === WISER_NAME_TYPE
        ? { type: "text", text: wiserName(state) }
        : item;
    return Array.isArray(configuredName)
      ? configuredName.map(resolve)
      : resolve(configuredName);
  };
  const entityDisplayName = (hass, state, configuredName) => {
    if (state && typeof hass?.formatEntityName === "function") {
      try {
        const formatted = hass.formatEntityName(
          state,
          resolvedEntityName(state, configuredName),
        );
        if (typeof formatted === "string" && formatted.trim())
          return unbrandName(formatted);
      } catch (_) {}
    }
    if (typeof configuredName === "string") return unbrandName(configuredName);
    return unbrandName(
      state?.attributes?.name ||
        state?.attributes?.friendly_name ||
        state?.entity_id ||
        "",
    );
  };
  const findInShadowRoots = (root, selector) => {
    if (!root?.querySelector) return undefined;
    const match = root.querySelector(selector);
    if (match) return match;
    for (const element of root.querySelectorAll?.("*") || []) {
      const nested = findInShadowRoots(element.shadowRoot, selector);
      if (nested) return nested;
    }
    return undefined;
  };
  const extendWiserNamePicker = (picker) => {
    // Home Assistant does not expose a public extension API for composed-name sources.
    if (
      !picker ||
      typeof picker._getFilteredItems !== "function" ||
      typeof picker._setValue !== "function"
    )
      return false;
    if (picker[WISER_NAME_PICKER_PATCHED]) return true;
    picker[WISER_NAME_PICKER_PATCHED] = true;
    const originalValidTypes = picker._validTypes?.bind(picker);
    const originalFormatItem = picker._formatItem?.bind(picker);
    const originalPickerValueChanged = picker._pickerValueChanged?.bind(picker);
    const originalGetPickerValue = picker._getPickerValue?.bind(picker);
    const originalGetFilteredItems = picker._getFilteredItems.bind(picker);
    const pickerState = (state) => {
      if (state?.entity_id) return state;
      const entityId = typeof state === "string" ? state : picker.entityId;
      return picker._stateObj || picker.hass?.states?.[entityId];
    };
    if (originalValidTypes)
      picker._validTypes = (...args) => {
        const types = new Set(originalValidTypes(...args));
        if (wiserName(pickerState(args[0]))) types.add(WISER_NAME_TYPE);
        return types;
      };
    if (originalFormatItem)
      picker._formatItem = (item) =>
        item?.type === WISER_NAME_TYPE
          ? WISER_NAME_LABEL
          : originalFormatItem(item);
    if (originalGetPickerValue)
      picker._getPickerValue = () => {
        const item =
          picker._editIndex != null
            ? picker._items?.[picker._editIndex]
            : undefined;
        return item?.type === WISER_NAME_TYPE
          ? WISER_NAME_PICKER_VALUE
          : originalGetPickerValue();
      };
    picker._getFilteredItems = () => {
      const items = originalGetFilteredItems();
      const secondary = wiserName(pickerState());
      if (!secondary) return items;
      const current =
        picker._editIndex != null
          ? picker._items?.[picker._editIndex]
          : undefined;
      const selected = picker._items?.some(
        (item) => item?.type === WISER_NAME_TYPE,
      );
      if (selected && current?.type !== WISER_NAME_TYPE) return items;
      const primary = WISER_NAME_LABEL;
      return [
        ...items,
        {
          id: WISER_NAME_PICKER_VALUE,
          primary,
          secondary,
          search_labels: { primary, secondary, id: WISER_NAME_PICKER_VALUE },
          sorting_label: primary,
        },
      ];
    };
    if (originalPickerValueChanged)
      picker._pickerValueChanged = (event) => {
        if (event?.detail?.value !== WISER_NAME_PICKER_VALUE)
          return originalPickerValueChanged(event);
        event.stopPropagation?.();
        if (picker.disabled) return;
        const items = [...(picker._items || [])];
        const item = { type: WISER_NAME_TYPE };
        if (picker._editIndex != null) {
          items[picker._editIndex] = item;
          picker._editIndex = undefined;
        } else items.push(item);
        picker._setValue(items);
        if (picker._picker) picker._picker.value = undefined;
      };
    picker.requestUpdate?.();
    return true;
  };
  const available = (state) =>
    state && !["unknown", "unavailable"].includes(state.state);
  const tileLightColor = (state) => {
    if (
      !state?.entity_id.startsWith("light.") ||
      !Array.isArray(state.attributes.rgb_color)
    )
      return undefined;
    const [r, g, b] = state.attributes.rgb_color.map(Number);
    if (![r, g, b].every(Number.isFinite)) return undefined;
    const value = Math.max(r, g, b);
    const chroma = value - Math.min(r, g, b);
    const rawHue =
      chroma &&
      (value === r
        ? (g - b) / chroma
        : value === g
          ? 2 + (b - r) / chroma
          : 4 + (r - g) / chroma);
    const hue = 60 * (rawHue < 0 ? rawHue + 6 : rawHue);
    let saturation = value && chroma / value;
    let adjustedValue = value;
    if (saturation < 0.4) {
      if (saturation < 0.1) adjustedValue = 225;
      else saturation = 0.4;
    }
    const component = (offset) => {
      const key = (offset + hue / 60) % 6;
      const result =
        adjustedValue -
        adjustedValue * saturation * Math.max(Math.min(key, 4 - key, 1), 0);
      return Math.round(Math.min(Math.max(result, 0), 255))
        .toString(16)
        .padStart(2, "0");
    };
    return `#${component(5)}${component(3)}${component(1)}`;
  };
  const isShutter = (state) =>
    state?.entity_id.startsWith("cover.") &&
    Object.hasOwn(state.attributes, "shutter_id");
  const isLight = (state) =>
    state?.entity_id.startsWith("light.") &&
    Object.hasOwn(state.attributes, "product_type");
  const isPlug = (state) =>
    state?.entity_id.startsWith("switch.") &&
    Object.hasOwn(state.attributes, "output_state") &&
    Object.hasOwn(state.attributes, "schedule_id");
  const storedHotWaterStates = new WeakSet();
  const isOpenThermHotWater = (state) =>
    state?.entity_id.startsWith("water_heater.") &&
    state.attributes?.wiser_opentherm_hot_water === true;
  const isStoredHotWaterClimate = (state) =>
    state?.entity_id.startsWith("climate.") &&
    !Object.hasOwn(state.attributes || {}, "heating_type") &&
    Object.hasOwn(state.attributes || {}, "current_control_source") &&
    Object.hasOwn(state.attributes || {}, "control_output_state");
  const isStoredHotWaterSwitch = (state) =>
    state?.entity_id.startsWith("switch.") && storedHotWaterStates.has(state);
  const isHotWater = (state) =>
    isOpenThermHotWater(state) ||
    isStoredHotWaterClimate(state) ||
    isStoredHotWaterSwitch(state);
  const isSuggestedEntity = (state) =>
    (state?.entity_id.startsWith("climate.") &&
      Object.hasOwn(state.attributes, "heating_type")) ||
    isShutter(state) ||
    isLight(state) ||
    isPlug(state) ||
    isOpenThermHotWater(state) ||
    isStoredHotWaterClimate(state);
  const deviceType = (state) =>
    isHotWater(state)
      ? "hot_water"
      : isShutter(state)
        ? "shutters"
        : isLight(state)
          ? "lights"
          : isPlug(state)
            ? "plugs"
            : "heating";
  const heatingChannel = (state) => {
    const value = state?.attributes?.hydronic_channel_selection;
    const values = (Array.isArray(value) ? value : [value])
      .filter(
        (item) => item !== undefined && item !== null && String(item).trim(),
      )
      .map((item) => String(item).trim());
    if (!values.length) return null;
    const label = values.join(" + ").replace(/^(?:heating\s+)?channel\s+/i, "");
    return { key: values.join("|"), label };
  };
  const heatingChannelGroups = (rooms) => {
    const groups = new Map();
    for (const room of rooms.filter((room) => deviceType(room) === "heating")) {
      const channel = heatingChannel(room);
      const key = channel?.key || "unassigned";
      if (!groups.has(key))
        groups.set(key, { key, label: channel?.label || "", rooms: [] });
      groups.get(key).rooms.push(room);
    }
    return [...groups.values()];
  };
  const heatingChannelTitle = (hass, channel) => {
    const key = "component.wiser.entity.sensor.heating_channel.name";
    const native = hass?.localize?.(key, { channel });
    return native && native !== key
      ? native
      : text(hass, "heating_channel", { channel });
  };
  const supportsNativeFeature = (feature, id) => {
    const type = feature?.type || "";
    if (
      [NEXT_SCHEDULE_FEATURE, PASSIVE_MODE_FEATURE].some(
        (name) => type === `custom:${name}`,
      )
    )
      return id.startsWith("climate.");
    if (type === "toggle")
      return id.startsWith("light.") || id.startsWith("switch.");
    if (type.startsWith("light-")) return id.startsWith("light.");
    if (type.startsWith("cover-")) return id.startsWith("cover.");
    if (
      type === `custom:${HOT_WATER_MODES_FEATURE}` ||
      type === `custom:${HOT_WATER_PRESETS_FEATURE}`
    )
      return id.startsWith("water_heater.");
    if (type === "target-temperature")
      return id.startsWith("climate.") || id.startsWith("water_heater.");
    if (type.startsWith("climate-")) return id.startsWith("climate.");
    return true;
  };
  const configuredNativeFeatures = (config, id, state) => {
    const options = roomConfig(config, id);
    const configured = nativeFeatures(options, id, state);
    if (!masterMode(config) || !Array.isArray(options.features))
      return configured;
    const compatible = configured.filter((feature) =>
      supportsNativeFeature(feature, id),
    );
    if (!configured.length || compatible.length) return compatible;
    const defaults = nativeFeatures(
      { ...options, features: undefined },
      id,
      state,
    ).filter((feature) => supportsNativeFeature(feature, id));
    return defaults;
  };
  const MANUAL_OVERRIDE_COLOR =
    "var(--state-climate-heat-color, var(--primary-color))";
  const isScheduleAdvanced = (room) =>
    room?.state === "auto" && room.attributes.schedule_advanced === true;
  const scheduleAdvancePreset = (room) =>
    room?.state === "auto" && room.attributes.schedule_id
      ? presetMode(
          room,
          isScheduleAdvanced(room) ? "cancel_overrides" : "advance_schedule",
        )
      : undefined;
  const isHeatingOverride = (room) =>
    deviceType(room) === "heating" &&
    available(room) &&
    Boolean(
      room.attributes.is_override ||
      room.attributes.is_boosted ||
      isScheduleAdvanced(room),
    );
  const overrideEnd = (room) => {
    const value =
      room.attributes.boost_end || room.attributes.next_schedule_datetime;
    const end = value
      ? new Date(value)
      : room.attributes.is_boosted &&
          Number.isFinite(room.attributes.boost_time_remaining)
        ? new Date(
            Date.now() +
              Math.max(0, room.attributes.boost_time_remaining) * 60000,
          )
        : null;
    return end && Number.isFinite(end.getTime()) ? end : null;
  };
  const overrideMinutes = (room) => {
    if (room.attributes.is_boosted) return boostMinutesRemaining(room);
    const end = overrideEnd(room);
    return end
      ? Math.max(0, Math.ceil((end.getTime() - Date.now()) / 60000))
      : null;
  };
  const formatDuration = (minutes, hass, unit = "min") => {
    if (!Number.isFinite(minutes)) return "";
    // Computed durations have no backing sensor; HA owns their display format.
    const display = {
      entity_id: "sensor.wiser_override_duration",
      state: String(unit === "h" ? minutes / 60 : minutes),
      attributes: { device_class: "duration", unit_of_measurement: unit },
    };
    const native = hass?.formatEntityState?.(display);
    if (native) return native;
    // Preview contexts without HA formatters still use localized unit labels.
    return new Intl.NumberFormat(languageFor(hass), {
      style: "unit",
      unit: unit === "h" ? "hour" : "minute",
      unitDisplay: "short",
      maximumFractionDigits: 0,
    }).format(unit === "h" ? minutes / 60 : minutes);
  };
  const boostMinutesRemaining = (state) => {
    if (!state?.attributes?.is_boosted) return null;
    const reported = state.attributes.boost_time_remaining;
    if (Number.isFinite(reported)) return Math.max(0, Math.ceil(reported));
    const end = new Date(state.attributes.boost_end).getTime();
    if (Number.isFinite(end))
      return Math.max(0, Math.ceil((end - Date.now()) / 60000));
    return null;
  };
  const storedHotWaterBoostRemaining = (state) =>
    isStoredHotWaterSwitch(state) &&
    available(state) &&
    state.attributes.is_boosted
      ? Date.parse(state.attributes.boost_end) - Date.now()
      : NaN;
  const boostPresetWidthMode = (width) =>
    width >= 180 ? "full" : width >= 105 ? "compact" : "icon";
  const hotWaterPresetMode = (state, value) => {
    const preset = state?.attributes?.opentherm_presets?.find(
      (preset) => preset?.name === value || preset?.mode === value,
    );
    return preset?.mode || preset?.name || value;
  };
  const hotWaterPresetLabel = (hass, state, mode) =>
    hass?.formatEntityState?.(state, mode) || mode;
  const hotWaterPresetModes = (state) => {
    const attributes = state?.attributes || {};
    const presets = Array.isArray(attributes.opentherm_presets)
      ? attributes.opentherm_presets
      : [];
    const names = presets.length
      ? presets.map((preset) => preset?.mode || preset?.name).filter(Boolean)
      : attributes.preset_modes ||
        (attributes.operation_list || []).filter((mode) =>
          /^boost(?:\b|_)/i.test(mode),
        );
    return [...new Set(names)].filter(
      (name) =>
        !Array.isArray(attributes.operation_list) ||
        attributes.operation_list.includes(name),
    );
  };
  const requestBoostPresetUpdate = (feature) =>
    typeof feature.requestUpdate === "function"
      ? feature.requestUpdate()
      : feature._render?.();
  const boostPresetState = (feature) => feature?._stateObj || feature?.stateObj;
  const controlsCardForPresetFeature = (feature) => {
    let element = feature;
    while (element) {
      const host = element.getRootNode?.()?.host;
      if (!host) return undefined;
      if (["wiser-controls-card", "wiser-rooms-card"].includes(host.localName))
        return host;
      element = host;
    }
    return undefined;
  };
  const isControlsCardPresetFeature = (feature) =>
    Boolean(controlsCardForPresetFeature(feature));
  const boostPresetLayoutTarget = (feature) =>
    feature.getRootNode?.()?.host || feature;
  const updateBoostPresetWidth = (feature) => {
    const width =
      boostPresetLayoutTarget(feature).getBoundingClientRect?.().width || 0;
    const previousMode = boostPresetWidthMode(
      feature.__wiserControlsBoostWidth || 0,
    );
    feature.__wiserControlsBoostWidth = width;
    if (boostPresetWidthMode(width) !== previousMode)
      requestBoostPresetUpdate(feature);
  };
  const augmentBoostPresetOptions = (feature, options) => {
    const state = boostPresetState(feature);
    const minutes = boostMinutesRemaining(state);
    const mode = boostPresetWidthMode(
      feature.__wiserControlsBoostWidth || feature.clientWidth || 0,
    );
    if (
      !isControlsCardPresetFeature(feature) ||
      feature._config?.style === "icons" ||
      !Number.isFinite(minutes) ||
      mode === "icon"
    )
      return options;
    const hass = feature._hass;
    const remaining =
      minutes > 0
        ? formatDuration(minutes, hass)
        : `<${formatDuration(1, hass)}`;
    const value = String(state.attributes.preset_mode || "boost");
    // Stable preset values must be formatted by HA, including the active boost status.
    const name =
      options.find((option) => option.value === value)?.label ||
      hass?.formatEntityAttributeValue?.(state, "preset_mode", value) ||
      value.replace(/\s+<?\d+m$/i, "").trim();
    return [
      { value, label: mode === "full" ? `${name} · ${remaining}` : remaining },
      ...options.filter((option) => option.value !== value),
    ];
  };
  const styleBoostPresetIcons = async (feature) => {
    const control = feature.shadowRoot?.querySelector("ha-control-select");
    if (!control) return;
    await control.updateComplete;
    const root = control.shadowRoot;
    if (!root) return;
    let style = root.querySelector("style.wiser-boost-countdown");
    const state = boostPresetState(feature);
    const minutes = boostMinutesRemaining(state);
    const show =
      isControlsCardPresetFeature(feature) &&
      feature._config?.style === "icons" &&
      feature._config.show_boost_remaining === true &&
      available(state) &&
      Number.isFinite(minutes);
    const count =
      control.options?.length || feature._getOptions?.().length || 0;
    // Preserve every preset icon and reserve additional space for the timer.
    const minimum =
      count * 32 + Math.max(0, count - 1) * 4 + 8 + (show ? 84 : 0);
    boostPresetLayoutTarget(feature).style?.setProperty(
      "--wiser-preset-min-width",
      `${minimum}px`,
    );
    let countdown = root.querySelector(".wiser-preset-countdown");
    if (!show) {
      style?.remove();
      countdown?.remove();
      control.style.removeProperty("--wiser-boost-remaining");
      return;
    }
    if (!style) {
      style = document.createElement("style");
      style.className = "wiser-boost-countdown";
      style.textContent = `
        .wiser-preset-countdown {
          position:relative; display:flex; align-items:center; justify-content:center;
          gap:4px; flex:0 0 80px; color:var(--secondary-text-color);
          background:transparent; pointer-events:none;
        }
        .wiser-boost-icon { display:inline-flex; margin:0!important; --mdc-icon-size:20px; }
        .wiser-preset-countdown::after {
          content:var(--wiser-boost-remaining); white-space:nowrap;
          font-size:12px; font-variant-numeric:tabular-nums;
        }
      `;
      root.append(style);
    }
    const container = root.querySelector(".container");
    if (container && !countdown) {
      countdown = document.createElement("span");
      countdown.className = "wiser-preset-countdown";
      const icon = document.createElement("ha-icon");
      icon.className = "wiser-boost-icon";
      icon.icon = "mdi:timer-outline";
      countdown.append(icon);
      container.append(countdown);
    }
    const hass =
      feature.hass ||
      feature._hass ||
      controlsCardForPresetFeature(feature)?._hass;
    const label = formatDuration(minutes, hass);
    countdown?.setAttribute?.("role", "timer");
    countdown?.setAttribute?.("aria-label", label);
    control.style.setProperty("--wiser-boost-remaining", JSON.stringify(label));
  };
  const syncBoostPresetFeature = (feature) => {
    updateBoostPresetWidth(feature);
    if (!feature.__wiserControlsBoostLayoutFrame) {
      const schedule =
        typeof requestAnimationFrame === "function"
          ? requestAnimationFrame
          : (callback) => setTimeout(callback, 0);
      feature.__wiserControlsBoostLayoutFrame = schedule(() => {
        feature.__wiserControlsBoostLayoutFrame = undefined;
        if (feature.isConnected !== false) updateBoostPresetWidth(feature);
      });
    }
    if (
      !feature.__wiserControlsBoostObserver &&
      typeof ResizeObserver !== "undefined"
    ) {
      feature.__wiserControlsBoostObserver = new ResizeObserver((entries) => {
        const nextWidth = entries[0]?.contentRect?.width || 0;
        const oldMode = boostPresetWidthMode(
          feature.__wiserControlsBoostWidth || 0,
        );
        feature.__wiserControlsBoostWidth = nextWidth;
        if (boostPresetWidthMode(nextWidth) !== oldMode)
          requestBoostPresetUpdate(feature);
      });
      feature.__wiserControlsBoostObserver.observe(
        boostPresetLayoutTarget(feature),
      );
    }
    clearTimeout(feature.__wiserControlsBoostTimer);
    const state = boostPresetState(feature);
    if (
      !isControlsCardPresetFeature(feature) ||
      !state?.attributes?.is_boosted
    ) {
      feature.__wiserControlsBoostTimer = undefined;
      return;
    }
    const end = overrideEnd(state)?.getTime();
    const untilNextMinute = Number.isFinite(end)
      ? (((end - Date.now()) % 60000) + 60000) % 60000
      : 60000;
    feature.__wiserControlsBoostTimer = setTimeout(
      () => {
        feature.__wiserControlsBoostTimer = undefined;
        if (feature.isConnected !== false) requestBoostPresetUpdate(feature);
      },
      Math.max(untilNextMinute + 50, 1000),
    );
  };
  const disconnectBoostPresetFeature = (feature) => {
    clearTimeout(feature.__wiserControlsBoostTimer);
    if (feature.__wiserControlsBoostLayoutFrame) {
      if (typeof cancelAnimationFrame === "function")
        cancelAnimationFrame(feature.__wiserControlsBoostLayoutFrame);
      else clearTimeout(feature.__wiserControlsBoostLayoutFrame);
    }
    feature.__wiserControlsBoostObserver?.disconnect();
    feature.__wiserControlsBoostTimer =
      feature.__wiserControlsBoostLayoutFrame =
      feature.__wiserControlsBoostObserver =
        undefined;
  };
  let boostPresetPatchPromise;
  const renderHotWaterPresetIcons = (feature, state) => {
    const supported = hotWaterPresetModes(state);
    const modes = [
      ...new Set(
        (feature._config.preset_modes || supported).map((mode) =>
          hotWaterPresetMode(state, mode),
        ),
      ),
    ].filter((mode) => supported.includes(mode));
    let control = feature._wiserIconControl;
    if (!control) {
      const style = document.createElement("style");
      style.textContent = `
        :host { display:block; height:var(--feature-height,42px); }
        ha-control-select {
          --control-select-thickness:var(--feature-height,42px);
          --control-select-border-radius:var(--feature-border-radius,12px);
          --control-select-color:var(--feature-color,var(--state-water_heater-active-color,var(--primary-color)));
        }
      `;
      control = document.createElement("ha-control-select");
      control.hideOptionLabel = true;
      control.label =
        feature._hass?.localize?.("ui.card.climate.preset") || "Preset";
      control.addEventListener("value-changed", feature._valueChanged);
      feature._wiserIconControl = control;
      feature._wiserIconSignature = undefined;
      feature.shadowRoot.replaceChildren(style, control);
    }
    const signature = JSON.stringify(
      modes.map((mode) => [
        mode,
        feature._presetIcon?.(mode, state),
        hotWaterPresetLabel(feature._hass, state, mode),
      ]),
    );
    if (signature !== feature._wiserIconSignature) {
      control.options = modes.map((mode) => {
        const icon = document.createElement("ha-icon");
        icon.icon = feature._presetIcon?.(mode, state) || "mdi:water";
        const label = hotWaterPresetLabel(feature._hass, state, mode);
        return { value: mode, label, ariaLabel: label, icon };
      });
      feature._wiserIconSignature = signature;
    }
    control.value = modes.includes(state.state) ? state.state : undefined;
    control.disabled = !available(state);
    feature.style.display = modes.length ? "" : "none";
    feature.style.gridRow = "";
  };
  const patchHotWaterPresetFeature = async () => {
    if (typeof customElements.whenDefined !== "function") return;
    await customElements.whenDefined(HOT_WATER_PRESETS_FEATURE);
    const Feature = customElements.get(HOT_WATER_PRESETS_FEATURE);
    if (!Feature || Feature.prototype.__wiserPresetOptions) return;
    const prototype = Feature.prototype;
    const originalAvailableModes = prototype._availableModes;
    prototype._availableModes = function (state) {
      if (!isControlsCardPresetFeature(this) || !this._config?.style)
        return originalAvailableModes.call(this, state);
      const supported = hotWaterPresetModes(state);
      return [
        ...new Set(
          (this._config.preset_modes || supported).map((mode) =>
            hotWaterPresetMode(state, mode),
          ),
        ),
      ].filter((mode) => supported.includes(mode));
    };
    const originalRender = prototype._render;
    prototype._render = function (...args) {
      const icons =
        isControlsCardPresetFeature(this) &&
        this._config?.style === "icons" &&
        this._stateObj;
      let result;
      if (icons) {
        clearTimeout(this._boostCountdownTimer);
        renderHotWaterPresetIcons(this, this._stateObj);
      } else {
        if (this._wiserIconControl) {
          this._wiserIconControl =
            this._select =
            this._selects =
            this._renderSignature =
              undefined;
        }
        result = originalRender.apply(this, args);
      }
      if (!isControlsCardPresetFeature(this)) return result;
      syncBoostPresetFeature(this);
      void styleBoostPresetIcons(this);
      return result;
    };
    const originalDisconnected = prototype.disconnectedCallback;
    prototype.disconnectedCallback = function (...args) {
      disconnectBoostPresetFeature(this);
      return originalDisconnected?.apply(this, args);
    };
    Feature.getConfigElement = async () =>
      document.createElement("wiser-hot-water-presets-editor");
    const entry = window.customCardFeatures.find(
      (item) => item.type === HOT_WATER_PRESETS_FEATURE,
    );
    if (entry) entry.configurable = true;
    prototype.__wiserPresetOptions = true;
  };
  const patchBoostPresetFeature = () =>
    (boostPresetPatchPromise ||= (async () => {
      if (typeof customElements.whenDefined !== "function") return;
      await customElements.whenDefined("hui-climate-preset-modes-card-feature");
      const Feature = customElements.get(
        "hui-climate-preset-modes-card-feature",
      );
      if (!Feature || Feature.prototype.__wiserControlsBoostPatched) return;
      const prototype = Feature.prototype;
      const originalGetOptions = prototype._getOptions;
      prototype._getOptions = function (...args) {
        const options = originalGetOptions.apply(this, args);
        return augmentBoostPresetOptions(this, options);
      };
      const originalUpdated = prototype.updated;
      prototype.updated = function (...args) {
        const result = originalUpdated?.apply(this, args);
        syncBoostPresetFeature(this);
        void styleBoostPresetIcons(this);
        return result;
      };
      const originalDisconnected = prototype.disconnectedCallback;
      prototype.disconnectedCallback = function (...args) {
        disconnectBoostPresetFeature(this);
        return originalDisconnected?.apply(this, args);
      };
      prototype.__wiserControlsBoostPatched = true;
      const originalGetConfigElement = Feature.getConfigElement;
      if (originalGetConfigElement)
        Feature.getConfigElement = async function (...args) {
          return extendBoostPresetEditor(
            await originalGetConfigElement.apply(this, args),
          );
        };
    })());
  // HA 2026.7's numeric attribute formatter applies the user's number preferences.
  // These are display-only values; entity data and service payloads remain numeric.
  const formatDisplayNumber = (hass, value, precision = 2) => {
    const number = Number(value.toFixed(precision));
    const display = {
      entity_id: "sensor.wiser_display",
      state: String(number),
      attributes: {},
    };
    return (
      hass?.formatEntityAttributeValue?.(display, "reading", number) ??
      new Intl.NumberFormat(languageFor(hass), {
        maximumFractionDigits: precision,
      }).format(number)
    );
  };
  const formatScheduleDateTime = (hass, date) => {
    const locale = hass?.locale || {};
    const language = locale.language || hass?.language || "en";
    const preference = locale.time_format;
    const amPm =
      preference === "12" ||
      (preference !== "24" &&
        new Intl.DateTimeFormat(
          preference === "system" ? undefined : language,
          { hour: "numeric" },
        ).resolvedOptions().hour12 === true);
    // Match HA's time preference and server/local timezone choice, with native Intl labels.
    return new Intl.DateTimeFormat(language, {
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: amPm ? "h12" : "h23",
      ...(locale.time_zone === "server" && hass?.config?.time_zone
        ? { timeZone: hass.config.time_zone }
        : {}),
    }).format(date);
  };
  const overrideEndValue = (room, hass) => {
    if (!room || !isHeatingOverride(room)) return text(hass, "no_override");
    const end = overrideEnd(room);
    const endTime = end ? formatScheduleDateTime(hass, end) : undefined;
    const remaining = formatDuration(overrideMinutes(room), hass);
    return endTime
      ? `${endTime}${remaining ? ` · ${text(hass, "remaining", { time: remaining })}` : ""}`
      : remaining
        ? text(hass, "remaining", { time: remaining })
        : text(hass, "unavailable");
  };
  const withOverrideEnd = (state, hass) =>
    state
      ? {
          ...state,
          attributes: {
            ...state.attributes,
            override_end_time: overrideEndValue(state, hass),
          },
        }
      : state;
  const NATIVE_CURRENT_ACTION =
    "component.climate.entity_component._.state_attributes.hvac_action";
  const currentActionContexts = new WeakMap();
  // Keep the water-heater attribute raw and reuse HA's climate translations.
  // Scope the aliases to this card's displays and editor; never modify global hass.
  const withNativeCurrentAction = (hass) => {
    if (currentActionContexts.has(hass)) return currentActionContexts.get(hass);
    const isCurrentAction = (state, attribute) =>
      isOpenThermHotWater(state) && attribute === "current_action";
    const scoped = {
      ...hass,
      localize: (key, ...args) => {
        const prefix =
          /^(?:component\.water_heater\.entity_component\._|component\.wiser\.entity\.water_heater\.opentherm_hot_water)\.state_attributes\.current_action(?=\.)/;
        return hass.localize?.(
          key.replace(prefix, NATIVE_CURRENT_ACTION),
          ...args,
        );
      },
      formatEntityAttributeName: (state, attribute) =>
        isCurrentAction(state, attribute)
          ? hass.localize?.(`${NATIVE_CURRENT_ACTION}.name`)
          : hass.formatEntityAttributeName?.(state, attribute),
    };
    currentActionContexts.set(hass, scoped);
    return scoped;
  };
  const stateContentLabel = (hass, state, content) => {
    if (isOpenThermHotWater(state) && content === "current_action")
      return hass?.localize?.(`${NATIVE_CURRENT_ACTION}.name`) || content;
    if (content === "state") return text(hass, "state") || content;
    const nativeName =
      state && hass?.formatEntityAttributeName?.(state, content);
    if (nativeName) return nativeName;
    const domain = state?.entity_id?.split(".")[0];
    const key = domain
      ? `component.${domain}.entity_component._.state_attributes.${content}.name`
      : "";
    const localized = key && hass?.localize?.(key);
    if (localized && localized !== key) return localized;
    return content
      .replaceAll("_", " ")
      .replace(/^./, (letter) =>
        letter.toLocaleUpperCase(hass?.locale?.language || hass?.language),
      );
  };
  const selectedTypes = (config) =>
    Array.isArray(config?.device_types) && config.device_types.length
      ? DEVICE_TYPES.filter((type) => config.device_types.includes(type))
      : DEVICE_TYPES;
  const compareDeviceTypes = (hass, left, right) =>
    text(hass, left).localeCompare(text(hass, right), languageFor(hass), {
      sensitivity: "base",
    });
  const sortedDeviceTypes = (hass) =>
    [...DEVICE_TYPES].sort((left, right) =>
      compareDeviceTypes(hass, left, right),
    );
  const isRoom = (entry, state) => {
    if (
      entry?.platform === "wiser" &&
      !entry.disabled_by &&
      state?.entity_id.startsWith("switch.") &&
      entry.translation_key === "hot_water"
    )
      storedHotWaterStates.add(state);
    return (
      entry?.platform === "wiser" &&
      !entry.disabled_by &&
      state &&
      ((entry.entity_id.startsWith("climate.") &&
        Object.hasOwn(state.attributes, "heating_type")) ||
        isShutter(state) ||
        isLight(state) ||
        isPlug(state) ||
        isHotWater(state))
    );
  };
  const matchesType = (state, types = DEVICE_TYPES) =>
    types.includes(deviceType(state));
  const matchesHub = (entry, hubs) =>
    !hubs?.length || hubs.includes(entry.config_entry_id);

  const isEditorPreview = (element) => {
    if (element.hasAttribute?.("editor-preview")) return true;
    for (
      let current = element;
      current;
      current =
        current.parentElement ||
        current.assignedSlot ||
        current.getRootNode?.()?.host ||
        null
    ) {
      if (
        ["hui-dialog-edit-card", "hui-dialog-edit-badge"].includes(
          current.localName,
        )
      )
        return true;
    }
    return false;
  };
  const orderRooms = (rooms, order = []) => {
    const positions = new Map(order.map((id, index) => [id, index]));
    return rooms.sort(
      (a, b) =>
        (positions.get(a.entity_id) ?? Infinity) -
          (positions.get(b.entity_id) ?? Infinity) ||
        (
          a.attributes.name ||
          a.attributes.friendly_name ||
          a.entity_id
        ).localeCompare(
          b.attributes.name || b.attributes.friendly_name || b.entity_id,
        ),
    );
  };

  class WiserRoomsCard extends HTMLElement {
    static panelApiVersion = 1;
    static orderConfig(config) {
      return orderedCardConfig(normalizeConfig(config));
    }
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this._entries = null;
      this._hubs = null;
      this._headerObserver =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver(() => this._layoutHeaders());
      this._observedHeaders = new Set();
      this._observedBulkHeaders = new Set();
      this._busy = false;
      this._temperatureQueue = new Map();
      this._targets = new Map();
      this._boostMenuOpen = false;
      this._hotWaterBoostMenuOpen = false;
      this._error = "";
      this.shadowRoot.addEventListener("click", (event) => this._click(event));
      this.shadowRoot.addEventListener("dblclick", (event) =>
        this._doubleClick(event),
      );
      this.shadowRoot.addEventListener("pointerdown", (event) =>
        this._pointerDown(event),
      );
      this.shadowRoot.addEventListener("pointerup", () => this._pointerEnd());
      this.shadowRoot.addEventListener("pointercancel", () =>
        this._pointerEnd(),
      );
      this.shadowRoot.addEventListener("pointerleave", () =>
        this._pointerEnd(),
      );
      this.shadowRoot.addEventListener("change", (event) =>
        this._change(event),
      );
      this.shadowRoot.addEventListener("focusout", () =>
        setTimeout(() => this._render(), 0),
      );
    }
    connectedCallback() {
      this._layoutHeaders();
      if (this._config && this._hass && !this._hubCardsMode)
        this._scheduleStoredHotWaterBoostUpdate(this._rooms());
    }
    disconnectedCallback() {
      clearTimeout(this._storedHotWaterBoostTimer);
      this._headerObserver?.disconnect();
      this._observedHeaders.clear();
      this._observedBulkHeaders.clear();
    }
    _scheduleStoredHotWaterBoostUpdate(rooms) {
      clearTimeout(this._storedHotWaterBoostTimer);
      if (!this.isConnected) return;
      const delays = rooms
        .map((room) =>
          isHotWater(room) && available(room) && room.attributes.is_boosted
            ? Date.parse(room.attributes.boost_end) - Date.now()
            : NaN,
        )
        .filter((remaining) => remaining > 0)
        .map((remaining) => remaining % 60_000 || 60_000);
      if (delays.length)
        this._storedHotWaterBoostTimer = setTimeout(
          () => this._render(),
          Math.min(...delays),
        );
    }
    _layoutHeaders() {
      const headers = new Set(this.shadowRoot.querySelectorAll?.(".top") || []);
      for (const header of this._observedHeaders)
        if (!headers.has(header))
          this._headerObserver?.unobserve(header.closest(".room"));
      for (const header of headers) {
        const room = header.closest(".room");
        if (!this._observedHeaders.has(header))
          this._headerObserver?.observe(room);
        const content = room.querySelector(".room-content");
        content.style.zoom = "1";
        const name = header.querySelector(".name strong");
        const temps = header.querySelector(".temps");
        const gap = parseFloat(getComputedStyle(header).columnGap) || 0;
        const status = header.querySelector(".status");
        header.style.setProperty(
          "--status-width",
          `${getComputedStyle(status).display === "none" ? 0 : status.scrollWidth}px`,
        );
        const needed =
          38 +
          gap * 2 +
          name.scrollWidth +
          (getComputedStyle(temps).display === "none" ? 0 : temps.scrollWidth);
        header.classList.toggle(
          "inline-readings",
          needed <= header.clientWidth,
        );
      }
      this._observedHeaders = headers;
      const bulkHeaders = new Set(
        this.shadowRoot.querySelectorAll?.(
          'header[data-key="header"], .section-title',
        ) || [],
      );
      for (const header of this._observedBulkHeaders)
        if (!bulkHeaders.has(header)) this._headerObserver?.unobserve(header);
      for (const header of bulkHeaders) {
        if (!this._observedBulkHeaders.has(header))
          this._headerObserver?.observe(header);
        const summary = header.firstElementChild;
        const actions = header.querySelector(".bulk-actions");
        if (!summary || !actions) continue;
        // Measure the labelled controls first so widening the card restores
        // their text instead of keeping a previously compact header.
        header.classList.remove("compact-actions");
        const measureText = (node) => {
          if (!node?.textContent) return 0;
          const probe = document.createElement("span");
          const style = getComputedStyle(node);
          probe.textContent = node.textContent;
          probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${style.font}`;
          header.append(probe);
          const width = probe.getBoundingClientRect().width;
          probe.remove();
          return width;
        };
        const summaryWidth = Math.max(
          0,
          ...Array.from(summary.children).map(measureText),
        );
        const actionItems = Array.from(actions.children);
        const actionGap = parseFloat(getComputedStyle(actions).columnGap) || 0;
        const measureActions = () =>
          actionItems.reduce(
            (width, item) => width + item.getBoundingClientRect().width,
            0,
          ) +
          Math.max(0, actionItems.length - 1) * actionGap;
        const headerStyle = getComputedStyle(header);
        const available =
          header.clientWidth -
          (parseFloat(headerStyle.paddingLeft) || 0) -
          (parseFloat(headerStyle.paddingRight) || 0);
        const headerGap = parseFloat(headerStyle.columnGap) || 0;
        const titleWidth = measureText(summary.querySelector("h2, h3"));
        header.classList.toggle(
          "compact-actions",
          titleWidth + measureActions() + headerGap > available,
        );
        const actionsWidth = measureActions();
        header.classList.toggle(
          "stacked-summary",
          summaryWidth + actionsWidth + headerGap > available,
        );
      }
      this._observedBulkHeaders = bulkHeaders;
    }
    _combinedHubConfig(config) {
      const { hub_configs: hubConfigs = [], ...combined } = config;
      delete combined.split_hubs;
      if (!this._entries?.length) return combined;
      const byHub = new Map(
        hubConfigs.map((options) => [options.hub, options]),
      );
      const includedHubs = new Set(
        config.hubs?.length ? config.hubs : byHub.keys(),
      );
      const deviceOptions = {};
      const excluded = new Set();
      const order = [];
      const entities = [];
      let usesEntities = false;
      let splitHeatingChannels = false;
      for (const entry of this._entries) {
        if (!includedHubs.has(entry.config_entry_id)) continue;
        const state = this._hass?.states?.[entry.entity_id];
        if (!isRoom(entry, state)) continue;
        const hubConfig = byHub.get(entry.config_entry_id) || {};
        const selected = selectedTypes(hubConfig).includes(deviceType(state));
        const explicitlyIncluded =
          !Array.isArray(hubConfig.entities) ||
          hubConfig.entities.includes(entry.entity_id);
        if (
          !selected ||
          !explicitlyIncluded ||
          hubConfig.excluded_entities?.includes(entry.entity_id)
        )
          excluded.add(entry.entity_id);
        if (Array.isArray(hubConfig.entities)) {
          usesEntities = true;
          if (hubConfig.entities.includes(entry.entity_id))
            entities.push(entry.entity_id);
        }
        const sharedOptions = Object.fromEntries(
          ROOM_CONFIG_ORDER.filter((key) => Object.hasOwn(hubConfig, key)).map(
            (key) => [key, hubConfig[key]],
          ),
        );
        const specific = masterMode(hubConfig)
          ? masterOptions(hubConfig, entry.entity_id) || {}
          : hubConfig.device_options?.[entry.entity_id] || {};
        deviceOptions[entry.entity_id] = { ...sharedOptions, ...specific };
        splitHeatingChannels ||= hubConfig.split_heating_channels === true;
      }
      for (const hubConfig of hubConfigs) {
        for (const id of hubConfig.device_order || [])
          if (!order.includes(id)) order.push(id);
      }
      combined.excluded_entities = [...excluded];
      combined.device_order = order;
      combined.device_options = deviceOptions;
      if (usesEntities) combined.entities = entities;
      else delete combined.entities;
      if (splitHeatingChannels) combined.split_heating_channels = true;
      else delete combined.split_heating_channels;
      delete combined.device_configuration;
      delete combined.master_options_by_type;
      return combined;
    }
    _applySourceConfig() {
      const source = this._sourceConfig || {};
      const effective =
        Array.isArray(source.hub_configs) && !source.split_hubs
          ? this._combinedHubConfig(source)
          : source;
      this._config = {
        device_columns: 1,
        temperature_focus: "current",
        ...effective,
      };
    }
    setConfig(config) {
      config = normalizeConfig(config);
      if (
        config.entities !== undefined &&
        (!Array.isArray(config.entities) ||
          config.entities.some(
            (id) =>
              typeof id !== "string" ||
              !/^(climate|cover|light|switch|water_heater)\./.test(id),
          ))
      ) {
        throw new Error(
          "entities must be a list of supported Wiser entity IDs",
        );
      }
      if (
        config.excluded_entities !== undefined &&
        (!Array.isArray(config.excluded_entities) ||
          config.excluded_entities.some(
            (id) =>
              typeof id !== "string" ||
              !/^(climate|cover|light|switch|water_heater)\./.test(id),
          ))
      ) {
        throw new Error(
          "excluded_entities must be a list of supported Wiser entity IDs",
        );
      }
      if (
        config.device_order !== undefined &&
        (!Array.isArray(config.device_order) ||
          config.device_order.some(
            (id) =>
              typeof id !== "string" ||
              !/^(climate|cover|light|switch|water_heater)\./.test(id),
          ))
      ) {
        throw new Error(
          "device_order must be a list of supported Wiser entity IDs",
        );
      }
      if (
        config.hubs !== undefined &&
        (!Array.isArray(config.hubs) ||
          config.hubs.some((id) => typeof id !== "string" || !id.length))
      ) {
        throw new Error("hubs must be a list of Wiser config entry IDs");
      }
      if (
        config.hub_configs !== undefined &&
        (!Array.isArray(config.hub_configs) ||
          config.hub_configs.some(
            (value) =>
              !value ||
              typeof value !== "object" ||
              Array.isArray(value) ||
              typeof value.hub !== "string" ||
              !value.hub,
          ) ||
          new Set(config.hub_configs.map((value) => value.hub)).size !==
            config.hub_configs.length)
      ) {
        throw new Error(
          "hub_configs must contain one unique configuration per hub",
        );
      }
      if (
        config.split_hubs !== undefined &&
        typeof config.split_hubs !== "boolean"
      )
        throw new Error("split_hubs must be true or false");
      if (
        config.admin_only_header_controls !== undefined &&
        typeof config.admin_only_header_controls !== "boolean"
      )
        throw new Error("admin_only_header_controls must be true or false");
      if (
        config.header_button_style !== undefined &&
        !["icon_only", "icon_text"].includes(config.header_button_style)
      )
        throw new Error("header_button_style must be icon_only or icon_text");
      if (
        config.device_columns !== undefined &&
        (!Number.isInteger(config.device_columns) ||
          config.device_columns < 1 ||
          config.device_columns > 6)
      ) {
        throw new Error("device_columns must be a whole number from 1 to 6");
      }
      if (
        config.device_types !== undefined &&
        (!Array.isArray(config.device_types) ||
          !config.device_types.length ||
          new Set(config.device_types).size !== config.device_types.length ||
          config.device_types.some((type) => !DEVICE_TYPES.includes(type)))
      )
        throw new Error(
          "device_types must contain one or more unique supported device types",
        );
      if (
        config.split_heating_channels !== undefined &&
        typeof config.split_heating_channels !== "boolean"
      )
        throw new Error("split_heating_channels must be true or false");
      if (
        config.temperature_status !== undefined &&
        !["current", "target", "both", "none"].includes(
          config.temperature_status,
        )
      )
        throw new Error("Invalid temperature visibility");
      if (
        config.temperature_focus !== undefined &&
        !["current_only", "current", "target", "none"].includes(
          config.temperature_focus,
        )
      )
        throw new Error("Invalid temperature status");
      if (
        config.features !== undefined &&
        !validNativeFeatures(config.features)
      )
        throw new Error("features must contain native feature objects");
      if (config.device_options !== undefined) {
        if (
          !config.device_options ||
          typeof config.device_options !== "object" ||
          Array.isArray(config.device_options)
        )
          throw new Error("device_options must be an entity settings map");
        for (const [id, options] of Object.entries(config.device_options)) {
          if (
            !/^(climate|cover|light|switch|water_heater)\./.test(id) ||
            !options ||
            typeof options !== "object" ||
            Array.isArray(options)
          )
            throw new Error("Invalid room options");
          if (
            options.features !== undefined &&
            !validNativeFeatures(options.features)
          )
            throw new Error("Invalid room features");
          if (
            options.features_position !== undefined &&
            !["bottom", "inline"].includes(options.features_position)
          )
            throw new Error("Invalid room features_position");
          if (
            options.temperature_status !== undefined &&
            !["current", "target", "both", "none"].includes(
              options.temperature_status,
            )
          )
            throw new Error("Invalid room temperature visibility");
          if (
            options.temperature_focus !== undefined &&
            !["current_only", "current", "target", "none"].includes(
              options.temperature_focus,
            )
          )
            throw new Error("Invalid room temperature status");
          for (const key of [
            "tap_action",
            "icon_tap_action",
            "hold_action",
            "icon_hold_action",
            "double_tap_action",
            "icon_double_tap_action",
          ])
            if (options[key] !== undefined && !validAction(options[key]))
              throw new Error(`Invalid room ${key}`);
        }
      }
      for (const key of [
        "tap_action",
        "icon_tap_action",
        "hold_action",
        "icon_hold_action",
        "double_tap_action",
        "icon_double_tap_action",
      ])
        if (config[key] !== undefined && !validAction(config[key]))
          throw new Error(`Invalid ${key}`);
      this._sourceConfig = config;
      this._applySourceConfig();
      if (this._hass && !this._hubs && !this._hubsLoading) this._discoverHubs();
      this._render();
    }
    static getStubConfig() {
      return { type: "custom:wiser-controls-card", title: "Wiser controls" };
    }
    static async getConfigElement() {
      await loadNativeFeatures();
      return document.createElement("wiser-controls-card-editor");
    }
    getCardSize() {
      return (
        2 +
        Math.ceil(this._rooms().length / (this._config?.device_columns || 1)) *
          1.6
      );
    }
    getGridOptions() {
      return { columns: 9, min_columns: 9 };
    }
    set hass(hass) {
      this._hass = hass;
      const loading = ensureTranslations(hass);
      if (loading && loading !== this._translationRequest) {
        this._translationRequest = loading;
        void loading.then(() => {
          if (this._translationRequest !== loading || !this._hass) return;
          this._hass = withTranslations(this._hass);
          updateFeatureTranslations(this._hass);
          this._render();
        });
      }
      updateFeatureTranslations(hass);
      if (!this._nativeReady && !this._nativePending) {
        this._nativePending = true;
        loadNativeFeatures()
          .then(() => {
            this._nativeReady = true;
            this._render();
          })
          .catch(async (error) => {
            this._error = await errorMessage(
              this._hass,
              error,
              "wiser/controls/load",
              text(this._hass, "panel_load_error"),
            );
            this._render();
          })
          .finally(() => {
            this._nativePending = false;
          });
      }
      if (!this._entries && !this._loading && !this._discoveryFailed)
        this._discover();
      if (!this._hubs && !this._hubsLoading) this._discoverHubs();
      this._render();
    }
    async _discover() {
      this._loading = true;
      this._discoveryFailed = false;
      this._error = "";
      try {
        this._entries = await entityRegistryEntries(this._hass);
        this._applySourceConfig();
      } catch (error) {
        this._discoveryFailed = true;
        this._error = await errorMessage(
          this._hass,
          error,
          "config/entity_registry/list",
          text(this._hass, "panel_load_error"),
        );
      } finally {
        this._loading = false;
        this._render();
      }
    }
    async _discoverHubs() {
      this._hubsLoading = true;
      try {
        this._hubs = await wiserConfigEntries(this._hass);
      } catch (_) {
        this._hubs = [];
      } finally {
        this._hubsLoading = false;
        this._render();
      }
    }
    _hubConfigEntries() {
      if (!Array.isArray(this._config?.hub_configs)) return [];
      const selected = this._config.hubs?.length
        ? new Set(this._config.hubs)
        : null;
      const titles = new Map(
        (this._hubs || []).map((entry) => [
          entry.entry_id,
          entry.title || entry.entry_id,
        ]),
      );
      return this._config.hub_configs.flatMap((config) => {
        const id = config?.hub;
        if (!id || (selected && !selected.has(id))) return [];
        return [{ name: titles.get(id) || id, id, config }];
      });
    }
    _effectiveHubConfig(entry) {
      const {
        hub: _hub,
        title: _title,
        device_columns: _columns,
        mobile_device_columns: _mobileColumns,
        split_hubs: _splitHubs,
        ...hubConfig
      } = entry.config;
      const selectedRoom = this._config[PREVIEW_ROOM];
      const previewRooms = (this._config[PREVIEW_ROOMS] || []).filter((id) =>
        this._entries?.some(
          (item) => item.entity_id === id && item.config_entry_id === entry.id,
        ),
      );
      const selectedBelongsToHub = this._entries?.some(
        (item) =>
          item.entity_id === selectedRoom && item.config_entry_id === entry.id,
      );
      return {
        ...hubConfig,
        type: "custom:wiser-controls-card",
        title: entry.name,
        device_columns: this._config.device_columns,
        mobile_device_columns: this._config.mobile_device_columns,
        admin_only_header_controls: this._config.admin_only_header_controls,
        header_button_style: this._config.header_button_style,
        hubs: [entry.id],
        _panel_hide_title: this._hubConfigEntries().length === 1,
        [PREVIEW_ALL_TYPES]: isEditorPreview(this),
        [PREVIEW_ROOM]: selectedBelongsToHub ? selectedRoom : undefined,
        [PREVIEW_ROOMS]: previewRooms,
      };
    }
    _renderHubCards(entries) {
      const signature = entries
        .map((entry) => `${entry.name}:${entry.id}`)
        .join("|");
      if (!this._hubCardsMode || signature !== this._hubCardsSignature) {
        this._headerObserver?.disconnect();
        this._observedHeaders.clear();
        this.shadowRoot.innerHTML = `<style>:host{display:block}.hub-cards{display:grid;gap:12px}.hub-cards wiser-controls-card{display:block}</style><ha-card><header><h2></h2></header><div class="hub-cards"></div></ha-card>`;
        this._hubCards = new Map();
        this._hubCardsMode = true;
        this._hubCardsSignature = signature;
      }
      if (typeof this.shadowRoot.querySelector !== "function") return;
      const title = String(
        this._config.title ?? text(this._hass, "wiser_controls"),
      ).trim();
      const header = this.shadowRoot.querySelector("header");
      header.hidden = !title;
      header.querySelector("h2").textContent = title;
      const container = this.shadowRoot.querySelector(".hub-cards");
      const active = new Set(entries.map((entry) => entry.id));
      for (const [id, card] of this._hubCards)
        if (!active.has(id)) {
          card.remove();
          this._hubCards.delete(id);
        }
      for (const entry of entries) {
        let card = this._hubCards.get(entry.id);
        if (!card) {
          card = document.createElement("wiser-controls-card");
          card.dataset.hub = entry.id;
          this._hubCards.set(entry.id, card);
          container.append(card);
        }
        card.setConfig(this._effectiveHubConfig(entry));
        card.hass = this._hass;
      }
    }
    _rooms() {
      if (!this._hass || !this._entries) return [];
      const preview = isEditorPreview(this);
      const previewRoom = preview ? this._config[PREVIEW_ROOM] : undefined;
      const previewAllTypes =
        preview && this._config[PREVIEW_ALL_TYPES] === true;
      const rooms = this._entries
        .filter(
          (entry) =>
            isRoom(entry, this._hass.states[entry.entity_id]) &&
            matchesHub(entry, this._config?.hubs) &&
            matchesType(
              this._hass.states[entry.entity_id],
              selectedTypes(this._config),
            ) &&
            (previewAllTypes ||
              !this._config?.excluded_entities?.includes(entry.entity_id) ||
              entry.entity_id === previewRoom),
        )
        .map((entry) => this._hass.states[entry.entity_id]);
      if (this._config?.entities?.length)
        return this._config.entities
          .map((id) => rooms.find((room) => room.entity_id === id))
          .filter(Boolean);
      return orderRooms(rooms, this._config?.device_order);
    }
    _hubGroups(rooms) {
      const entries = new Map(
        (this._entries || []).map((entry) => [entry.entity_id, entry]),
      );
      const titles = new Map(
        (this._hubs || []).map((entry) => [
          entry.entry_id,
          entry.title || entry.entry_id,
        ]),
      );
      const groups = new Map();
      for (const room of rooms) {
        const id = entries.get(room.entity_id)?.config_entry_id || "unassigned";
        if (!groups.has(id))
          groups.set(id, { key: id, title: titles.get(id) || id, rooms: [] });
        groups.get(id).rooms.push(room);
      }
      return [...groups.values()];
    }
    _name(room) {
      const name = roomConfig(this._config || {}, room.entity_id).name;
      return entityDisplayName(this._hass, room, name ?? [{ type: "area" }]);
    }
    _externalTemperature(room) {
      const attributes = room.attributes;
      const source = attributes.external_temperature_sensor;
      if (
        !room.entity_id.startsWith("climate.") ||
        attributes.is_external_temperature_feedback !== true ||
        typeof source !== "string" ||
        !/^sensor\.[a-z0-9_]+$/.test(source)
      )
        return null;
      const sourceState = this._hass.states[source];
      const delta = attributes.external_temperature_delta_entity_id;
      const deltaId =
        typeof delta === "string" &&
        /^sensor\.[a-z0-9_]+$/.test(delta) &&
        this._hass.states[delta]
          ? delta
          : null;
      return {
        available:
          attributes.external_temperature_available === true &&
          available(sourceState),
        sourceName: sourceState
          ? entityDisplayName(this._hass, sourceState)
          : source,
        history:
          sourceState || deltaId
            ? [
                ...new Set([
                  room.entity_id,
                  ...(sourceState ? [source] : []),
                  ...(deltaId ? [deltaId] : []),
                ]),
              ]
            : [],
      };
    }
    _roomIconMarkup(room, icon, status) {
      const main = `<button class="state-icon" data-entity="${escape(room.entity_id)}" data-interaction="icon" title="${escape(status)} — ${escape(text(this._hass, "details"))}" aria-label="${escape(this._name(room))}: ${escape(status)}">${this._contentIcon(room, icon)}</button>`;
      const external = this._externalTemperature(room);
      if (!external) return main;
      const title = `${text(this._hass, external.available ? "external_temperature_source" : "external_temperature_unavailable", { name: external.sourceName })} · ${text(this._hass, "compare_temperature_history")}`;
      return `<div class="state-icon-container">${main}<button type="button" class="external-temperature-badge${external.available ? "" : " unavailable"}" data-action="external-temperature-history" data-entity="${escape(room.entity_id)}" title="${escape(title)}" aria-label="${escape(title)}" ${external.history.length ? "" : "disabled"}><ha-tile-badge><ha-icon icon="${external.available ? "mdi:thermometer" : "mdi:thermometer-alert"}"></ha-icon></ha-tile-badge></button></div>`;
    }
    _openExternalTemperatureHistory(room) {
      const entities = this._externalTemperature(room)?.history;
      if (!entities?.length) return;
      this._runAction(room, {
        action: "navigate",
        navigation_path: `/history?entity_id=${encodeURIComponent(entities.join(","))}`,
      });
    }
    _contentClass(options) {
      const status = temperatureStatus(options);
      return `${options.hide_state ? "hide-status" : ""} ${status === "none" ? "hide-temps" : ""} ${status === "current_only" ? "current-only" : status === "target_only" ? "target-only" : ""} ${options.show_next_schedule === false ? "hide-next" : ""}`;
    }
    _contentIcon(room, fallback) {
      const options = roomConfig(this._config, room.entity_id);
      return `<ha-state-icon data-room-icon="${escape(room.entity_id)}" icon="${escape(options.icon || fallback)}"></ha-state-icon>`;
    }
    _currentActionMarkup(state, content) {
      if (!isOpenThermHotWater(state) || content !== "current_action")
        return undefined;
      const action = available(state) ? state.attributes.current_action : null;
      const key =
        !available(state) && state.state === "unavailable"
          ? "state.default.unavailable"
          : action == null
            ? "state.default.unknown"
            : `${NATIVE_CURRENT_ACTION}.state.${action}`;
      return `<span data-current-action="${escape(state.entity_id)}">${escape(this._hass.localize?.(key) || action || "—")}</span>`;
    }
    _contentStatus(room) {
      const configured = roomConfig(this._config, room.entity_id).state_content;
      const content =
        configured === undefined
          ? this._defaultStateContent(room.entity_id)
          : Array.isArray(configured)
            ? configured
            : [configured];
      return content
        .map(
          (item) =>
            `<span class="status-item" title="${escape(stateContentLabel(this._hass, room, item))}">${this._currentActionMarkup(room, item) ?? `<state-display data-room-status="${escape(room.entity_id)}" data-status-content="${escape(item)}"></state-display>`}</span>`,
        )
        .join('<span class="status-separator"> · </span>');
    }
    _defaultStateContent(id) {
      return id.startsWith("climate.") ? ["hvac_action"] : ["state"];
    }
    _contentColor(room, fallback) {
      const color = roomConfig(this._config, room.entity_id).color;
      if (!available(room) || ["off", "closed"].includes(room.state))
        return fallback;
      if (color && color !== "state") {
        if (/^#[0-9a-f]{3,8}$/i.test(color)) return color;
        if (/^[a-z][a-z0-9-]*$/i.test(color)) return `var(--${color}-color)`;
      }
      return tileLightColor(room) || fallback;
    }
    _nativeStateColor(room) {
      if (!available(room))
        return "var(--state-unavailable-color,var(--disabled-text-color))";
      const domain = room.entity_id.split(".")[0];
      const state = String(room.state)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
      const inactive = [
        "off",
        "closed",
        "idle",
        "standby",
        "unknown",
        "unavailable",
      ].includes(state);
      const activity = inactive ? "inactive" : "active";
      const deviceClass = String(room.attributes.device_class || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
      const properties = [
        ...(deviceClass
          ? [`--state-${domain}-${deviceClass}-${state}-color`]
          : []),
        `--state-${domain}-${state}-color`,
        `--state-${domain}-${activity}-color`,
        `--state-${activity}-color`,
      ];
      return properties.reduceRight(
        (fallback, property) => `var(${property},${fallback})`,
        "var(--secondary-text-color)",
      );
    }
    _temperature(value, source, attribute) {
      if (typeof value !== "number" || !Number.isFinite(value)) return "—";
      const unit = this._hass.config?.unit_system?.temperature || "°C";
      if (source && attribute && this._hass.formatEntityAttributeValue) {
        const display = this._hass.formatEntityAttributeValue(
          source,
          attribute,
          value,
        );
        // Core temperature attributes include units; Wiser schedule attributes do not.
        const nativeUnit = [
          "temperature",
          "current_temperature",
          "target_temp_low",
          "target_temp_high",
        ].includes(attribute);
        if (typeof display === "string" && display)
          return display + (nativeUnit ? "" : unit);
      }
      return `${formatDisplayNumber(this._hass, value, 1)}${unit}`;
    }
    async _service(room, service, values, resume = false) {
      if (
        !available(room) ||
        isShutter(room) ||
        !this._rooms().some((r) => r.entity_id === room.entity_id)
      )
        return;
      const temperatureEdit = service === "set_temperature";
      if (
        temperatureEdit &&
        (room.state === "off" || !Number.isFinite(values.temperature))
      )
        return;
      if (this._busy) {
        if (temperatureEdit && this._temperatureSending) {
          this._temperatureQueue.set(room.entity_id, values.temperature);
          this._targets.set(room.entity_id, {
            value: values.temperature,
            expires: Date.now() + 30000,
          });
        }
        return;
      }
      this._temperatureSending = temperatureEdit;
      if (temperatureEdit)
        this._targets.set(room.entity_id, {
          value: values.temperature,
          expires: Date.now() + 30000,
        });
      this._busy = true;
      this._error = "";
      this._render();
      try {
        await this._hass.callService("climate", service, {
          entity_id: room.entity_id,
          ...values,
        });
        const cancelPreset = presetMode(room, "cancel_overrides");
        if (
          resume &&
          !isScheduleAdvanced(room) &&
          (room.attributes.is_override || room.attributes.is_boosted) &&
          cancelPreset
        ) {
          await this._hass.callService("climate", "set_preset_mode", {
            entity_id: room.entity_id,
            preset_mode: cancelPreset,
          });
        }
      } catch (error) {
        if (!this._temperatureQueue.has(room.entity_id))
          this._targets.delete(room.entity_id);
        this._error = `${this._name(room)}: ${await errorMessage(this._hass, error, `climate.${service}`)}`;
      } finally {
        this._busy = false;
        this._temperatureSending = false;
        const queued = this._temperatureQueue.entries().next().value;
        if (queued) {
          const [id, temperature] = queued;
          this._temperatureQueue.delete(id);
          const current = this._rooms().find((r) => r.entity_id === id);
          if (current)
            await this._service(current, "set_temperature", { temperature });
        }
        this._render();
      }
    }
    async _shutterService(room, service, position) {
      const feature = {
        open_cover: 1,
        close_cover: 2,
        set_cover_position: 4,
        stop_cover: 8,
      }[service];
      if (
        this._busy ||
        !available(room) ||
        !isShutter(room) ||
        !feature ||
        !(room.attributes.supported_features & feature) ||
        !this._rooms().some((item) => item.entity_id === room.entity_id)
      )
        return;
      if (
        service === "set_cover_position" &&
        (!Number.isFinite(position) || position < 0 || position > 100)
      )
        return;
      this._busy = true;
      this._error = "";
      this._render();
      try {
        await this._hass.callService("cover", service, {
          entity_id: room.entity_id,
          ...(service === "set_cover_position" ? { position } : {}),
        });
      } catch (error) {
        this._error = `${this._name(room)}: ${await errorMessage(this._hass, error, `cover.${service}`)}`;
      } finally {
        this._busy = false;
        this._render();
      }
    }
    _headerItems(room) {
      const secondary = secondaryStatusForRoom(
        this._config,
        room.entity_id,
        room,
      );
      return secondary ? [secondary] : [];
    }
    _secondaryMarkup(room) {
      return this._headerItems(room)
        .map((feature, index) => {
          const id = feature.entity || room.entity_id;
          const state = this._hass.states[id];
          const showLabels = feature.show_labels === true;
          const items = normalizedStateContent(feature.state_content)
            .map((item) => {
              const sourceId =
                item === "override_end_time" ? room.entity_id : id;
              const source = this._hass.states[sourceId];
              const label =
                item === "override_end_time"
                  ? text(this._hass, "override_end_time")
                  : stateContentLabel(this._hass, source, item);
              return `<span class="secondary-status-item" title="${escape(label)}">${showLabels ? `<span class="secondary-status-label">${escape(label)}</span>` : ""}${this._currentActionMarkup(source, item) ?? `<state-display data-secondary-status="${escape(sourceId)}" data-secondary-content="${escape(item)}"></state-display>`}</span>`;
            })
            .join("");
          return `<button type="button" class="secondary-status ${showLabels ? "labelled" : ""}" data-key="secondary-${index}" data-action="secondary-more-info" data-entity="${escape(id)}" title="${escape(state ? entityDisplayName(this._hass, state) : id)}" ${state ? "" : "disabled"}>${items}</button>`;
        })
        .join("");
    }
    _nativeMarkup(room) {
      const position =
        roomConfig(this._config, room.entity_id).features_position || "bottom";
      const list = configuredNativeFeatures(this._config, room.entity_id, room);
      if (!list.length) return "";
      const isRangeTemperature = (feature) => {
        const state = this._hass?.states[feature.entity] || room;
        return (
          feature.type === "target-temperature" &&
          typeof state.attributes.target_temp_low === "number" &&
          typeof state.attributes.target_temp_high === "number"
        );
      };
      const host = (feature, index) =>
        `<hui-card-features class="features-${position}${isIconFeature(feature) ? " feature-icon-only" : ""}${position === "inline" && isRangeTemperature(feature) ? " feature-range" : ""}${["climate-preset-modes", `custom:${HOT_WATER_PRESETS_FEATURE}`].includes(feature.type) && feature.style === "icons" ? " feature-preset-icons" : ""}" data-key="features-${escape(room.entity_id)}-${escape(feature.type)}" data-room-features="${escape(room.entity_id)}" data-feature-index="${index}" style="--feature-height:40px"></hui-card-features>`;
      if (position === "inline")
        return `<div class="features-inline-row">${list.map(host).join("")}</div>`;
      const rows = [];
      list.forEach((feature, index) => {
        if (isIconFeature(feature) && rows.length)
          rows.at(-1).push([feature, index]);
        else rows.push([[feature, index]]);
      });
      return rows
        .map((row) =>
          row.length > 1
            ? `<div class="features-bottom-row">${row.map(([feature, index]) => host(feature, index)).join("")}</div>`
            : host(row[0][0], row[0][1]),
        )
        .join("");
    }
    _previewClasses(room, preview, previewRoom) {
      if (!preview) return "";
      return `${previewRoom === room.entity_id ? "preview-selected" : ""} ${this._config.excluded_entities?.includes(room.entity_id) ? "preview-hidden" : ""}`.trim();
    }
    _setTargetOverrideControlStyle(control, active) {
      const controlRoot = control.shadowRoot;
      let layerStyle = controlRoot?.querySelector?.(
        "style.wiser-target-override",
      );
      if (active) {
        control.style.setProperty(
          "--control-number-buttons-background-color",
          MANUAL_OVERRIDE_COLOR,
        );
        control.style.setProperty(
          "--control-number-buttons-background-opacity",
          "1",
        );
        control.style.setProperty("color", "var(--text-primary-color, #fff)");
        if (controlRoot && !layerStyle) {
          layerStyle = document.createElement("style");
          layerStyle.className = "wiser-target-override";
          layerStyle.textContent =
            ".value::before{display:none}.value{background-color:var(--control-number-buttons-background-color)}";
          controlRoot.append(layerStyle);
        }
      } else {
        control.style.removeProperty(
          "--control-number-buttons-background-color",
        );
        control.style.removeProperty(
          "--control-number-buttons-background-opacity",
        );
        control.style.removeProperty("color");
        layerStyle?.remove?.();
      }
    }
    async _styleTargetOverride(element, state) {
      element._wiserTargetOverrideState = state;
      await element.updateComplete;
      const currentState = element._wiserTargetOverrideState;
      const attributes = currentState?.attributes || {};
      const passive =
        attributes.is_passive === true &&
        typeof attributes.target_temp_low === "number" &&
        typeof attributes.target_temp_high === "number";
      this._passiveOverrideTargets ||= new Map();
      this._passiveOverridePending ||= new Map();
      let activeTargets;
      if (passive) {
        const id = currentState.entity_id;
        if (!attributes.is_override) {
          const pending = this._passiveOverridePending.get(id);
          activeTargets =
            pending > Date.now()
              ? this._passiveOverrideTargets.get(id) || new Set()
              : new Set();
          if (!activeTargets.size) {
            this._passiveOverrideTargets.delete(id);
            this._passiveOverridePending.delete(id);
          }
        } else if (
          Object.hasOwn(attributes, "is_passive_lower_override") ||
          Object.hasOwn(attributes, "is_passive_upper_override")
        ) {
          activeTargets = new Set([
            ...(attributes.is_passive_lower_override ? ["low"] : []),
            ...(attributes.is_passive_upper_override ? ["high"] : []),
          ]);
          this._passiveOverrideTargets.set(id, activeTargets);
          this._passiveOverridePending.delete(id);
        } else {
          activeTargets = this._passiveOverrideTargets.get(id);
          if (!activeTargets?.size) {
            activeTargets = new Set([
              /override/i.test(attributes.target_temperature_origin || "")
                ? "low"
                : "high",
            ]);
            this._passiveOverrideTargets.set(id, activeTargets);
          }
          this._passiveOverridePending.delete(id);
        }
      }
      for (const wrapper of element.shadowRoot?.querySelectorAll?.(
        "hui-card-feature",
      ) || []) {
        await wrapper.updateComplete;
        const feature = wrapper.shadowRoot?.querySelector?.(
          "hui-target-temperature-card-feature",
        );
        if (!feature) continue;
        await feature.updateComplete;
        for (const control of feature.shadowRoot?.querySelectorAll?.(
          "ha-control-number-buttons",
        ) || []) {
          const attribute =
            control.target === "low"
              ? "target_temp_low"
              : control.target === "high"
                ? "target_temp_high"
                : "temperature";
          const label = this._hass.formatEntityAttributeName?.(
            currentState,
            attribute,
          );
          if (label) control.label = label;
          const active =
            !isScheduleAdvanced(currentState) &&
            (passive
              ? activeTargets.has(control.target)
              : Boolean(attributes.is_override));
          this._setTargetOverrideControlStyle(control, active);
          if (passive && !control._wiserOverrideListener) {
            control._wiserOverrideListener = () => {
              const latest = element._wiserTargetOverrideState;
              if (!latest) return;
              const targets =
                this._passiveOverrideTargets.get(latest.entity_id) || new Set();
              targets.add(control.target);
              this._passiveOverrideTargets.set(latest.entity_id, targets);
              const pendingUntil = Date.now() + TARGET_OVERRIDE_PENDING_MS;
              this._passiveOverridePending.set(latest.entity_id, pendingUntil);
              const pendingTimer = setTimeout(() => {
                if (
                  this._passiveOverridePending.get(latest.entity_id) !==
                  pendingUntil
                )
                  return;
                this._passiveOverridePending.delete(latest.entity_id);
                if (
                  !this._hass.states[latest.entity_id]?.attributes.is_override
                ) {
                  this._passiveOverrideTargets.delete(latest.entity_id);
                  this._syncNativeFeatures();
                }
              }, TARGET_OVERRIDE_PENDING_MS + 100);
              pendingTimer?.unref?.();
              this._setTargetOverrideControlStyle(control, true);
            };
            control.addEventListener(
              "value-changed",
              control._wiserOverrideListener,
            );
          }
        }
      }
    }
    _syncNativeFeatures() {
      for (const icon of this.shadowRoot.querySelectorAll?.(
        "ha-state-icon[data-room-icon]",
      ) || []) {
        const id = icon.dataset.roomIcon;
        icon.stateObj = this._hass.states[id];
      }
      for (const display of this.shadowRoot.querySelectorAll?.(
        "state-display[data-room-status]",
      ) || []) {
        const id = display.dataset.roomStatus;
        display.hass = this._hass;
        display.stateObj = withOverrideEnd(this._hass.states[id], this._hass);
        display.content = display.dataset.statusContent
          ? [display.dataset.statusContent]
          : (roomConfig(this._config, id).state_content ??
            this._defaultStateContent(id));
      }
      for (const display of this.shadowRoot.querySelectorAll?.(
        "state-display[data-secondary-status]",
      ) || []) {
        const id = display.dataset.secondaryStatus;
        display.hass = this._hass;
        display.stateObj = withOverrideEnd(this._hass.states[id], this._hass);
        display.content = [display.dataset.secondaryContent];
        display.timestampTooltip = true;
      }
      for (const element of this.shadowRoot.querySelectorAll?.(
        "hui-card-features",
      ) || []) {
        const id = element.dataset.roomFeatures;
        const allFeatures = configuredNativeFeatures(
          this._config,
          id,
          this._hass.states[id],
        );
        const featureIndex = element.dataset.featureIndex;
        const config =
          featureIndex === undefined
            ? allFeatures
            : allFeatures.slice(Number(featureIndex), Number(featureIndex) + 1);
        element.hass = this._hass;
        element.context = { entity_id: id };
        const configuredColor = roomConfig(this._config, id).color;
        element.color =
          configuredColor && configuredColor !== "state"
            ? configuredColor
            : undefined;
        element.stateObj = this._hass.states[id];
        element.columns = 1;
        if (element._wiserConfig !== JSON.stringify(config)) {
          element.features = config;
          element._wiserConfig = JSON.stringify(config);
        }
        void this._styleTargetOverride(
          element,
          config.some((feature) => feature.type === "target-temperature")
            ? this._hass.states[id]
            : undefined,
        );
      }
    }
    _renderShutter(room, preview, previewRoom) {
      const options = roomConfig(this._config, room.entity_id);
      const id = escape(room.entity_id),
        a = room.attributes;
      const disabled = this._busy || !available(room);
      const position =
        typeof a.current_position === "number" ? a.current_position : null;
      const color = this._nativeStateColor(room);
      const secondary = this._secondaryMarkup(room);
      const reading =
        position === null
          ? "—"
          : escape(
              this._hass.formatEntityAttributeValue?.(
                room,
                "current_position",
                position,
              ) ?? `${position}%`,
            );
      const header = secondary
        ? `<div class="top has-secondary ${this._contentClass(options)}"><button class="state-icon" data-entity="${id}" data-interaction="icon" aria-label="${escape(text(this._hass, "details"))}">${this._contentIcon(room, room.state === "closed" ? "mdi:window-shutter" : "mdi:window-shutter-open")}</button>
        <div class="secondary-layout"><div class="secondary-heading-line"><button class="name" data-entity="${id}" data-interaction="card"><strong>${escape(this._name(room))}</strong></button><div class="temps">${reading}</div></div>
        <div class="secondary-primary-line"><span class="status">${this._contentStatus(room)}</span>${options.hide_state ? secondary : ""}<div class="next">${escape(a.room || "")}</div></div>${options.hide_state ? "" : secondary}</div></div>`
        : `<div class="top ${this._contentClass(options)}"><button class="state-icon" data-entity="${id}" data-interaction="icon" aria-label="${escape(text(this._hass, "details"))}">${this._contentIcon(room, room.state === "closed" ? "mdi:window-shutter" : "mdi:window-shutter-open")}</button>
        <div class="room-heading"><div class="identity"><button class="name" data-entity="${id}" data-interaction="card"><strong>${escape(this._name(room))}</strong></button><span class="status">${this._contentStatus(room)}</span></div>
        <div class="readings"><div class="temps">${reading}</div><div class="next">${escape(a.room || "")}</div></div></div></div>`;
      return `<section data-key="${id}" data-entity="${id}" class="room ${this._previewClasses(room, preview, previewRoom)}" style="--room-native-state-color:${color};--room-state-color:${this._contentColor(room, color)};${featureOrder(options)}"><div class="room-content">
        ${header}
        ${
          this._nativeReady || options.features !== undefined
            ? this._nativeMarkup(room)
            : fallbackFeatures(options).some(
                  (feature) =>
                    feature === "modes" ||
                    (feature === "temperature" && a.supported_features & 4),
                )
              ? `<div class="controls">${
                  fallbackFeatures(options).includes("modes")
                    ? `<div class="modes" role="group" aria-label="${escape(text(this._hass, "shutters"))}">${[
                        ["open_cover", 1, "arrow-up"],
                        ["stop_cover", 8, "stop"],
                        ["close_cover", 2, "arrow-down"],
                      ]
                        .map(
                          ([service, feature, icon]) =>
                            `<button class="mode" data-action="shutter" data-entity="${id}" data-service="${service}" title="${escape(text(this._hass, service))}" aria-label="${escape(text(this._hass, service))}" ${disabled || !(a.supported_features & feature) ? "disabled" : ""}><ha-icon icon="mdi:${icon}"></ha-icon></button>`,
                        )
                        .join("")}</div>`
                    : ""
                }
        ${fallbackFeatures(options).includes("temperature") && a.supported_features & 4 ? `<input type="number" data-entity="${id}" data-field="position" aria-label="${escape(this._name(room))} ${escape(text(this._hass, "position"))} %" title="${escape(text(this._hass, "position"))} (%)" value="${position ?? ""}" min="0" max="100" step="1" ${disabled ? "disabled" : ""}>` : ""}</div>`
              : ""
        }</div></section>`;
    }
    _deviceSchedule(state) {
      const attributes = state.attributes;
      // Older integrations omit this field; absence does not mean unassigned.
      if (
        isStoredHotWaterSwitch(state) &&
        !Object.hasOwn(attributes, "schedule_id")
      )
        return "";
      const date = attributes.next_schedule_datetime
        ? new Date(attributes.next_schedule_datetime)
        : null;
      const time =
        date && Number.isFinite(date.getTime())
          ? formatScheduleDateTime(this._hass, date)
          : attributes.next_schedule_change;
      const nextState =
        this._hass.formatEntityAttributeValue?.(state, "next_schedule_state") ??
        attributes.next_schedule_state ??
        "";
      return attributes.schedule_id && time
        ? `${text(this._hass, "next")} ${time} · ${nextState}`
        : attributes.schedule_id
          ? attributes.schedule_name
          : text(this._hass, "no_schedule");
    }
    _formatPower(value, unit = "W", source, attribute) {
      const reading = String(value).trim();
      const numeric = Number(reading);
      if (!Number.isFinite(numeric)) return reading;
      const normalizedUnit = String(unit).trim().toLowerCase();
      const watts = normalizedUnit === "kw" ? numeric * 1000 : numeric;
      const useKilowatts =
        ["w", "kw"].includes(normalizedUnit) && Math.abs(watts) >= 1000;
      const displayed = useKilowatts ? watts / 1000 : numeric;
      const formatted =
        source && attribute && this._hass.formatEntityAttributeValue
          ? (this._hass.formatEntityAttributeValue(
              source,
              attribute,
              displayed,
            ) ?? formatDisplayNumber(this._hass, displayed))
          : formatDisplayNumber(this._hass, displayed);
      return `${formatted}${useKilowatts ? "kW" : unit}`;
    }
    _powerReading(device) {
      for (const key of ["power", "current_power", "power_usage"]) {
        const value = device.attributes[key];
        if (value !== undefined && value !== null && value !== "") {
          const unit =
            device.attributes[`${key}_unit`] ||
            device.attributes.power_unit ||
            "W";
          return this._formatPower(value, unit, device, key);
        }
      }
      const entry = this._entries?.find(
        (item) => item.entity_id === device.entity_id,
      );
      if (!entry?.device_id) return "";
      for (const candidate of this._entries) {
        if (
          candidate.disabled_by ||
          !candidate.entity_id?.startsWith("sensor.") ||
          candidate.device_id !== entry.device_id ||
          (candidate.config_entry_id &&
            entry.config_entry_id &&
            candidate.config_entry_id !== entry.config_entry_id)
        )
          continue;
        const state = this._hass.states[candidate.entity_id];
        if (!available(state) || state.attributes.device_class !== "power")
          continue;
        const unit = state.attributes.unit_of_measurement || "W";
        return (
          this._hass.formatEntityState?.(state) ||
          this._formatPower(state.state, unit)
        );
      }
      return "";
    }
    _renderPoweredDevice(state, preview, previewRoom) {
      const options = roomConfig(this._config, state.entity_id);
      const id = escape(state.entity_id),
        light = isLight(state),
        hotWater = isStoredHotWaterSwitch(state),
        on = state.state === "on";
      const status = !available(state)
        ? text(this._hass, "unavailable")
        : on
          ? text(this._hass, "on")
          : text(this._hass, "off");
      const disabled = this._busy || !available(state) ? "disabled" : "";
      const brightness =
        light && typeof state.attributes.brightness === "number"
          ? Math.round((state.attributes.brightness / 255) * 100)
          : null;
      const reading = light
        ? brightness === null
          ? "—"
          : (this._hass.formatEntityAttributeValue?.(
              state,
              "brightness",
              state.attributes.brightness,
            ) ?? `${brightness}%`)
        : on
          ? this._powerReading(state) || status
          : status;
      const icon = light
        ? on
          ? "mdi:lightbulb"
          : "mdi:lightbulb-outline"
        : hotWater
          ? on
            ? "mdi:water-boiler"
            : "mdi:water-boiler-off"
          : "mdi:power-socket-uk";
      const color = this._nativeStateColor(state);
      const useNative = this._nativeReady || options.features !== undefined;
      const native = useNative ? this._nativeMarkup(state) : "";
      const brightnessControl = light
        ? `<input type="number" data-entity="${id}" data-field="brightness" aria-label="${escape(this._name(state))} ${escape(text(this._hass, "brightness"))} %" title="${escape(text(this._hass, "brightness"))}" value="${brightness ?? ""}" min="1" max="100" step="1" ${disabled}>`
        : "";
      const fallbackControls = useNative
        ? ""
        : `<div class="controls">${brightnessControl}<button data-action="device" data-entity="${id}" data-service="turn_${on ? "off" : "on"}" aria-label="${escape(text(this._hass, on ? "turn_off" : "turn_on"))}: ${escape(this._name(state))}" title="${escape(text(this._hass, on ? "turn_off" : "turn_on"))}" ${disabled}><ha-icon icon="mdi:power"></ha-icon></button></div>`;
      const secondary = this._secondaryMarkup(state);
      const remaining = storedHotWaterBoostRemaining(state);
      const countdown =
        remaining > 0
          ? formatDuration(Math.ceil(remaining / 60_000), this._hass)
          : "";
      const boostStatus = countdown
        ? `<span class="status-separator"> · </span><span class="status-item">${escape(text(this._hass, "boost"))} · ${escape(countdown)}</span>`
        : "";
      const statusMarkup = this._contentStatus(state) + boostStatus;
      const next =
        options.show_next_schedule === false || countdown
          ? ""
          : escape(this._deviceSchedule(state));
      const readingMarkup =
        options.show_temperatures === false ? "" : escape(reading);
      const header = secondary
        ? `<div class="top has-secondary ${this._contentClass(options)}"><button class="state-icon" data-entity="${id}" data-interaction="icon" aria-label="${escape(text(this._hass, "details"))}">${this._contentIcon(state, icon)}</button>
        <div class="secondary-layout"><div class="secondary-heading-line"><button class="name" data-entity="${id}" data-interaction="card"><strong>${escape(this._name(state))}</strong></button><div class="temps">${readingMarkup}</div></div>
        <div class="secondary-primary-line"><span class="status">${statusMarkup}</span>${options.hide_state ? secondary : ""}<div class="next">${next}</div></div>${options.hide_state ? "" : secondary}</div></div>`
        : `<div class="top ${this._contentClass(options)}"><button class="state-icon" data-entity="${id}" data-interaction="icon" aria-label="${escape(text(this._hass, "details"))}">${this._contentIcon(state, icon)}</button>
        <div class="room-heading"><div class="identity"><button class="name" data-entity="${id}" data-interaction="card"><strong>${escape(this._name(state))}</strong></button><span class="status">${statusMarkup}</span></div>
        <div class="readings"><div class="temps">${readingMarkup}</div><div class="next">${next}</div></div></div></div>`;
      return `<section data-key="${id}" data-entity="${id}" class="room device-${light ? "light" : hotWater ? "hot-water" : "plug"} ${on ? "powered" : ""} ${this._previewClasses(state, preview, previewRoom)}" style="--room-native-state-color:${color};--room-state-color:${this._contentColor(state, color)};${featureOrder(options)}"><div class="room-content">
        ${header}
        ${fallbackControls}${native}</div></section>`;
    }
    _renderHotWater(state, preview, previewRoom) {
      const options = roomConfig(this._config, state.entity_id);
      const id = escape(state.entity_id),
        a = state.attributes;
      const active = available(state) && state.state !== "off";
      const target = this._temperature(a.temperature, state, "temperature");
      const current = this._temperature(
        a.current_temperature,
        state,
        "current_temperature",
      );
      const reading = temperatureReading(options, current, target);
      const nextDate = a.next_schedule_event
        ? new Date(a.next_schedule_event)
        : null;
      const nextTime =
        nextDate && Number.isFinite(nextDate.getTime())
          ? formatScheduleDateTime(this._hass, nextDate)
          : "";
      const showSchedule = options.show_next_schedule !== false;
      const nextDetail =
        showSchedule &&
        (state.state.toLowerCase() === "auto" || a.is_boosted) &&
        nextTime
          ? `${nextTime}${Number.isFinite(a.next_schedule_temp) ? ` · ${this._temperature(a.next_schedule_temp, state, "next_schedule_temp")}` : ""}`
          : "";
      const next = !showSchedule
        ? ""
        : nextDetail
          ? `${text(this._hass, "next")} ${nextDetail}`
          : a.schedule_name || text(this._hass, "no_schedule");
      const nextMarkup = nextDetail
        ? `<ha-icon icon="mdi:calendar-clock"></ha-icon><span>${escape(nextDetail)}</span>`
        : escape(next);
      const secondary = this._secondaryMarkup(state);
      const icon = !available(state)
        ? "mdi:alert-circle-outline"
        : active
          ? "mdi:water-boiler"
          : "mdi:water-boiler-off";
      const color = this._nativeStateColor(state);
      const header = secondary
        ? `<div class="top has-secondary ${this._contentClass(options)}"><button class="state-icon" data-entity="${id}" data-interaction="icon" aria-label="${escape(text(this._hass, "details"))}">${this._contentIcon(state, icon)}</button>
        <div class="secondary-layout"><div class="secondary-heading-line"><button class="name" data-entity="${id}" data-interaction="card"><strong>${escape(this._name(state))}</strong></button><div class="temps">${reading}</div></div>
        <div class="secondary-primary-line"><span class="status">${this._contentStatus(state)}</span>${options.hide_state ? secondary : ""}<div class="next schedule-next" title="${escape(next)}" aria-label="${escape(next)}">${nextMarkup}</div></div>${options.hide_state ? "" : secondary}</div></div>`
        : `<div class="top aligned-header ${this._contentClass(options)}"><button class="state-icon" data-entity="${id}" data-interaction="icon" aria-label="${escape(text(this._hass, "details"))}">${this._contentIcon(state, icon)}</button>
        <div class="secondary-layout"><div class="secondary-heading-line"><button class="name" data-entity="${id}" data-interaction="card"><strong>${escape(this._name(state))}</strong></button><div class="temps">${reading}</div></div>
        <div class="secondary-primary-line"><span class="status">${this._contentStatus(state)}</span><div class="next schedule-next" title="${escape(next)}" aria-label="${escape(next)}">${nextMarkup}</div></div></div></div>`;
      return `<section data-key="${id}" data-entity="${id}" class="room device-hot-water ${active ? "powered" : ""} ${this._previewClasses(state, preview, previewRoom)}" style="--room-native-state-color:${color};--room-state-color:${this._contentColor(state, color)};${featureOrder(options)}"><div class="room-content">
        ${header}${this._nativeMarkup(state)}</div></section>`;
    }
    async _deviceService(state, service, data = {}) {
      const domain = isLight(state)
        ? "light"
        : isPlug(state) || isStoredHotWaterSwitch(state)
          ? "switch"
          : "";
      if (
        this._busy ||
        !domain ||
        !available(state) ||
        !["turn_on", "turn_off"].includes(service) ||
        !this._rooms().some((item) => item.entity_id === state.entity_id)
      )
        return;
      this._busy = true;
      this._error = "";
      this._render();
      try {
        await this._hass.callService(domain, service, {
          entity_id: state.entity_id,
          ...data,
        });
      } catch (error) {
        this._error = `${this._name(state)}: ${await errorMessage(this._hass, error, `${domain}.${service}`)}`;
      } finally {
        this._busy = false;
        this._render();
      }
    }
    async _bulkFailureMessage(
      targets,
      results,
      serviceFor,
      entityFor = (target) => target,
    ) {
      // Keep each failed entity and its original diagnostic; HA translates the error.
      const failures = targets.flatMap((target, index) =>
        results[index].status === "rejected"
          ? [{ target, error: results[index].reason }]
          : [],
      );
      return (
        await Promise.all(
          failures.map(async ({ target, error }) => {
            const service =
              typeof serviceFor === "function"
                ? serviceFor(target)
                : serviceFor;
            return `${this._name(entityFor(target))}: ${await errorMessage(this._hass, error, service)}`;
          }),
        )
      ).join("; ");
    }
    async _allOff() {
      if (this._busy) return;
      const rooms = this._rooms().filter(
        (room) =>
          !isShutter(room) &&
          available(room) &&
          room.state !== "off" &&
          room.attributes.hvac_modes?.includes("off"),
      );
      if (!rooms.length) return;
      this._busy = true;
      this._error = "";
      this._render();
      const results = await Promise.allSettled(
        rooms.map(async (room) =>
          this._hass.callService("climate", "set_hvac_mode", {
            entity_id: room.entity_id,
            hvac_mode: "off",
          }),
        ),
      );
      this._error = await this._bulkFailureMessage(
        rooms,
        results,
        "climate.set_hvac_mode",
      );
      this._busy = false;
      this._render();
    }
    async _cancelAllOverrides() {
      if (this._busy) return;
      const rooms = this._rooms().filter(
        (room) =>
          isHeatingOverride(room) && supportsPreset(room, "cancel_overrides"),
      );
      if (!rooms.length) return;
      this._busy = true;
      this._error = "";
      this._render();
      const results = await Promise.allSettled(
        rooms.map((room) =>
          this._hass.callService("climate", "set_preset_mode", {
            entity_id: room.entity_id,
            preset_mode: presetMode(room, "cancel_overrides"),
          }),
        ),
      );
      this._error = await this._bulkFailureMessage(
        rooms,
        results,
        "climate.set_preset_mode",
      );
      this._busy = false;
      this._render();
    }
    _heatingScheduleTargets() {
      return this._rooms().filter(
        (room) =>
          deviceType(room) === "heating" &&
          available(room) &&
          Boolean(room.attributes.schedule_id) &&
          room.attributes.hvac_modes?.includes("auto") &&
          (room.state !== "auto" || isHeatingOverride(room)),
      );
    }
    async _followHeatingSchedule() {
      if (this._busy || !selectedTypes(this._config).includes("heating"))
        return;
      const rooms = this._heatingScheduleTargets();
      if (!rooms.length) return;
      this._busy = true;
      this._error = "";
      this._render();
      const results = await Promise.allSettled(
        rooms.map((room) =>
          this._hass.callService("climate", "set_hvac_mode", {
            entity_id: room.entity_id,
            hvac_mode: "auto",
          }),
        ),
      );
      this._error = await this._bulkFailureMessage(
        rooms,
        results,
        "climate.set_hvac_mode",
      );
      this._busy = false;
      this._render();
    }
    async _boostAll(requestedPreset) {
      const key = presetKey(requestedPreset);
      if (
        this._busy ||
        !BOOST_PRESET_MODES.includes(key) ||
        !selectedTypes(this._config).includes("heating")
      )
        return;
      const rooms = this._rooms().filter(
        (room) =>
          deviceType(room) === "heating" &&
          available(room) &&
          supportsPreset(room, key),
      );
      if (!rooms.length) return;
      this._busy = true;
      this._error = "";
      this._render();
      const results = await Promise.allSettled(
        rooms.map((room) =>
          this._hass.callService("climate", "set_preset_mode", {
            entity_id: room.entity_id,
            preset_mode: presetMode(room, key),
          }),
        ),
      );
      this._error = await this._bulkFailureMessage(
        rooms,
        results,
        "climate.set_preset_mode",
      );
      this._busy = false;
      this._render();
    }
    _boostDurationLabel(minutes) {
      return formatDuration(
        minutes,
        this._hass,
        minutes >= 60 && minutes % 60 === 0 ? "h" : "min",
      );
    }
    _hotWaterBoostOptions(room) {
      if (!available(room)) return [];
      if (isStoredHotWaterSwitch(room)) {
        const hub = this._entries?.find(
          (entry) => entry.entity_id === room.entity_id,
        )?.config_entry_id;
        if (!hub) return [];
        return BOOST_DURATIONS.map((minutes) => ({
          key: String(minutes),
          label: this._boostDurationLabel(minutes),
          domain: "wiser",
          service: "boost_hotwater",
          data: { hub, time_period: minutes },
        }));
      }
      if (!isOpenThermHotWater(room)) return [];
      const { opentherm_presets: presets, operation_list: operations } =
        room.attributes;
      if (!Array.isArray(presets) || !Array.isArray(operations)) return [];
      return presets
        .filter(
          (preset) =>
            Number.isInteger(preset?.duration_minutes) &&
            preset.duration_minutes > 0 &&
            operations.includes(preset.mode || preset.name),
        )
        .map((preset) => {
          const duration = this._boostDurationLabel(preset.duration_minutes);
          const value =
            this._hass.config?.unit_system?.temperature === "°F"
              ? preset.temperature * 1.8 + 32
              : preset.temperature;
          const temperature = Number.isFinite(preset.temperature)
            ? this._temperature(value)
            : "";
          return {
            key: preset.mode || preset.name,
            label: temperature ? `${temperature} · ${duration}` : duration,
            domain: "water_heater",
            service: "set_operation_mode",
            data: {
              entity_id: room.entity_id,
              operation_mode: preset.mode || preset.name,
            },
          };
        });
    }
    async _boostHotWater(entityId, key) {
      if (this._busy || !selectedTypes(this._config).includes("hot_water"))
        return;
      const room = this._rooms().find((room) => room.entity_id === entityId);
      const option =
        room &&
        this._hotWaterBoostOptions(room).find(
          (option) => option.key === hotWaterPresetMode(room, key),
        );
      if (!option) {
        this._render();
        return;
      }
      this._busy = true;
      this._error = "";
      this._render();
      try {
        await this._hass.callService(
          option.domain,
          option.service,
          option.data,
        );
      } catch (error) {
        this._error = `${this._name(room)}: ${await errorMessage(this._hass, error, `${option.domain}.${option.service}`)}`;
      } finally {
        this._busy = false;
        this._render();
      }
    }
    _hotWaterBoostCancelTarget(room) {
      if (!isHotWater(room) || !available(room) || !room.attributes.is_boosted)
        return null;
      if (isOpenThermHotWater(room)) {
        const mode = room.attributes.operation_list?.find(
          (value) => String(value).toLowerCase() === "auto",
        );
        return mode
          ? {
              room,
              domain: "water_heater",
              service: "set_operation_mode",
              data: { entity_id: room.entity_id, operation_mode: mode },
            }
          : null;
      }
      if (isStoredHotWaterSwitch(room)) {
        const hub = this._entries?.find(
          (entry) => entry.entity_id === room.entity_id,
        )?.config_entry_id;
        return hub
          ? {
              room,
              domain: "wiser",
              service: "boost_hotwater",
              data: { hub, time_period: 0 },
            }
          : null;
      }
      return supportsPreset(room, "cancel_overrides")
        ? {
            room,
            domain: "climate",
            service: "set_preset_mode",
            data: {
              entity_id: room.entity_id,
              preset_mode: presetMode(room, "cancel_overrides"),
            },
          }
        : null;
    }
    async _cancelHotWaterBoosts() {
      if (this._busy || !selectedTypes(this._config).includes("hot_water"))
        return;
      const targets = this._rooms()
        .map((room) => this._hotWaterBoostCancelTarget(room))
        .filter(Boolean);
      if (!targets.length) return;
      this._hotWaterBoostMenuOpen = false;
      this._busy = true;
      this._error = "";
      this._render();
      const results = await Promise.allSettled(
        targets.map((target) =>
          this._hass.callService(target.domain, target.service, target.data),
        ),
      );
      this._error = await this._bulkFailureMessage(
        targets,
        results,
        (target) => `${target.domain}.${target.service}`,
        (target) => target.room,
      );
      this._busy = false;
      this._render();
    }
    async _cancelAllBoosts() {
      if (this._busy || !selectedTypes(this._config).includes("heating"))
        return;
      const rooms = this._rooms().filter(
        (room) =>
          deviceType(room) === "heating" &&
          available(room) &&
          room.attributes.is_boosted &&
          supportsPreset(room, "cancel_overrides"),
      );
      if (!rooms.length) return;
      this._busy = true;
      this._error = "";
      this._render();
      const results = await Promise.allSettled(
        rooms.map((room) =>
          this._hass.callService("climate", "set_preset_mode", {
            entity_id: room.entity_id,
            preset_mode: presetMode(room, "cancel_overrides"),
          }),
        ),
      );
      this._error = await this._bulkFailureMessage(
        rooms,
        results,
        "climate.set_preset_mode",
      );
      this._busy = false;
      this._render();
    }
    async _closeAll() {
      if (this._busy || !selectedTypes(this._config).includes("shutters"))
        return;
      const shutters = this._rooms().filter(
        (room) =>
          isShutter(room) &&
          available(room) &&
          room.state !== "closed" &&
          room.attributes.supported_features & 2,
      );
      if (!shutters.length) return;
      this._busy = true;
      this._error = "";
      this._render();
      const results = await Promise.allSettled(
        shutters.map(async (room) =>
          this._hass.callService("cover", "close_cover", {
            entity_id: room.entity_id,
          }),
        ),
      );
      this._error = await this._bulkFailureMessage(
        shutters,
        results,
        "cover.close_cover",
      );
      this._busy = false;
      this._render();
    }
    async _allDevicesOff(type) {
      if (
        this._busy ||
        !["lights", "plugs", "hot_water"].includes(type) ||
        !selectedTypes(this._config).includes(type)
      )
        return;
      const devices = this._rooms().filter(
        (state) =>
          deviceType(state) === type &&
          available(state) &&
          (type === "hot_water" ? state.state !== "off" : state.state === "on"),
      );
      if (!devices.length) return;
      this._busy = true;
      this._error = "";
      this._render();
      const results = await Promise.allSettled(
        devices.map((state) =>
          isOpenThermHotWater(state)
            ? this._hass.callService("water_heater", "turn_off", {
                entity_id: state.entity_id,
              })
            : isStoredHotWaterClimate(state)
              ? this._hass.callService("climate", "set_hvac_mode", {
                  entity_id: state.entity_id,
                  hvac_mode: "off",
                })
              : this._hass.callService(
                  isLight(state) ? "light" : "switch",
                  "turn_off",
                  { entity_id: state.entity_id },
                ),
        ),
      );
      this._error = await this._bulkFailureMessage(devices, results, (state) =>
        isOpenThermHotWater(state)
          ? "water_heater.turn_off"
          : isStoredHotWaterClimate(state)
            ? "climate.set_hvac_mode"
            : `${isLight(state) ? "light" : "switch"}.turn_off`,
      );
      this._busy = false;
      this._render();
    }
    _scheduleModeTarget(device) {
      const entry = this._entries?.find(
        (item) => item.entity_id === device.entity_id,
      );
      if (!entry?.device_id) return null;
      for (const candidate of this._entries) {
        if (
          !candidate.entity_id?.startsWith("select.") ||
          candidate.device_id !== entry.device_id ||
          (candidate.config_entry_id &&
            entry.config_entry_id &&
            candidate.config_entry_id !== entry.config_entry_id)
        )
          continue;
        const state = this._hass.states[candidate.entity_id];
        const auto = state?.attributes?.options?.find(
          (option) => String(option).toLowerCase() === "auto",
        );
        if (
          available(state) &&
          auto &&
          String(state.state).toLowerCase() !== "auto"
        )
          return { device, select: state, option: auto };
      }
      return null;
    }
    _scheduleModeTargets(type) {
      if (type === "hot_water")
        return this._rooms()
          .filter((device) => deviceType(device) === type && available(device))
          .flatMap((device) => {
            if (isOpenThermHotWater(device)) {
              const auto = device.attributes.operation_list?.find(
                (mode) => mode.toLowerCase() === "auto",
              );
              return device.state.toLowerCase() !== "auto" && auto
                ? [
                    {
                      device,
                      domain: "water_heater",
                      service: "set_operation_mode",
                      data: { operation_mode: auto },
                    },
                  ]
                : [];
            }
            if (isStoredHotWaterClimate(device))
              return device.attributes.hvac_modes?.includes("auto") &&
                (device.state !== "auto" ||
                  device.attributes.is_override ||
                  device.attributes.is_boosted)
                ? [
                    {
                      device,
                      domain: "climate",
                      service: "set_hvac_mode",
                      data: { hvac_mode: "auto" },
                      cancelOverride: Boolean(
                        (device.attributes.is_override ||
                          device.attributes.is_boosted) &&
                        supportsPreset(device, "cancel_overrides"),
                      ),
                    },
                  ]
                : [];
            const target = this._scheduleModeTarget(device);
            return target
              ? [
                  {
                    ...target,
                    domain: "select",
                    service: "select_option",
                    data: {
                      entity_id: target.select.entity_id,
                      option: target.option,
                    },
                  },
                ]
              : [];
          });
      if (!["shutters", "lights", "plugs"].includes(type)) return [];
      return this._rooms()
        .filter(
          (device) =>
            deviceType(device) === type &&
            available(device) &&
            Boolean(device.attributes.schedule_id),
        )
        .map((device) => this._scheduleModeTarget(device))
        .filter(Boolean);
    }
    async _resumeSchedules(type) {
      if (this._busy || !selectedTypes(this._config).includes(type)) return;
      const targets = this._scheduleModeTargets(type);
      if (!targets.length) return;
      this._busy = true;
      this._error = "";
      this._render();
      const results = await Promise.allSettled(
        targets.map(async (target) => {
          if (!target.domain)
            return this._hass.callService("select", "select_option", {
              entity_id: target.select.entity_id,
              option: target.option,
            });
          await this._hass.callService(target.domain, target.service, {
            entity_id: target.device.entity_id,
            ...target.data,
          });
          if (target.cancelOverride)
            await this._hass.callService("climate", "set_preset_mode", {
              entity_id: target.device.entity_id,
              preset_mode: presetMode(target.device, "cancel_overrides"),
            });
        }),
      );
      this._error = await this._bulkFailureMessage(
        targets,
        results,
        (target) =>
          target.domain
            ? `${target.domain}.${target.service}`
            : "select.select_option",
        (target) => target.device,
      );
      this._busy = false;
      this._render();
    }
    _click(event) {
      const button = event.target.closest("button,ha-button");
      if (
        this._hotWaterBoostMenuOpen &&
        !button?.closest?.(".hot-water-boost-menu")
      ) {
        this._hotWaterBoostMenuOpen = false;
        this._render();
      }
      if (!button || button.disabled) {
        if (!button) {
          const target = this._interactionTarget(event);
          if (target) {
            this._tap(event, target.room, target.scope);
            return;
          }
        }
        if (this._boostMenuOpen) {
          this._boostMenuOpen = false;
          this._render();
        }
        return;
      }
      const headerAction = button.dataset.action;
      if (
        !this._headerControlsAllowed() &&
        ([
          "hot-water-boost-menu",
          "hot-water-boost-option",
          "cancel-hot-water-boosts",
          "boost-menu",
          "boost-duration",
          "all-off",
          "cancel-overrides",
          "follow-schedule",
          "cancel-all-boosts",
          "all-close",
          "all-lights-off",
          "all-plugs-off",
          "all-hot_water-off",
        ].includes(headerAction) ||
          headerAction?.startsWith("resume-"))
      )
        return;
      if (button.dataset.action === "hot-water-boost-menu") {
        this._boostMenuOpen = false;
        this._hotWaterBoostMenuOpen = !this._hotWaterBoostMenuOpen;
        this._render();
        return;
      }
      if (button.dataset.action === "hot-water-boost-option") {
        this._hotWaterBoostMenuOpen = false;
        return this._boostHotWater(
          button.dataset.entity,
          button.dataset.boostOption,
        );
      }
      if (button.dataset.action === "cancel-hot-water-boosts")
        return this._cancelHotWaterBoosts();
      if (button.dataset.action === "boost-menu") {
        this._boostMenuOpen = !this._boostMenuOpen;
        this._render();
        return;
      }
      if (button.dataset.action === "all-off") {
        this._allOff();
        return;
      }
      if (button.dataset.action === "cancel-overrides") {
        this._cancelAllOverrides();
        return;
      }
      if (button.dataset.action === "follow-schedule") {
        this._followHeatingSchedule();
        return;
      }
      if (button.dataset.action === "cancel-all-boosts") {
        this._cancelAllBoosts();
        return;
      }
      if (button.dataset.action === "boost-duration") {
        this._boostMenuOpen = false;
        this._boostAll(button.dataset.boostMode);
        return;
      }
      if (button.dataset.action === "all-close") {
        this._closeAll();
        return;
      }
      if (button.dataset.action === "all-lights-off") {
        this._allDevicesOff("lights");
        return;
      }
      if (button.dataset.action === "all-plugs-off") {
        this._allDevicesOff("plugs");
        return;
      }
      if (button.dataset.action === "all-hot_water-off") {
        this._allDevicesOff("hot_water");
        return;
      }
      if (button.dataset.action?.startsWith("resume-")) {
        this._resumeSchedules(button.dataset.action.slice(7));
        return;
      }
      if (button.dataset.action === "retry") {
        this._discover();
        return;
      }
      if (button.dataset.action === "external-temperature-history") {
        const room = this._rooms().find(
          (item) => item.entity_id === button.dataset.entity,
        );
        if (room) this._openExternalTemperatureHistory(room);
        return;
      }
      if (button.dataset.action === "secondary-more-info") {
        const entityId = this._config._panel_card_click
          ? button.closest?.(".room[data-entity]")?.dataset.entity
          : button.dataset.entity;
        if (entityId && this._hass.states[entityId])
          this.dispatchEvent(
            new CustomEvent("hass-more-info", {
              detail: { entityId },
              bubbles: true,
              composed: true,
            }),
          );
        return;
      }
      const room = this._rooms().find(
        (r) => r.entity_id === button.dataset.entity,
      );
      if (room && button.dataset.action === "shutter") {
        this._shutterService(room, button.dataset.service);
        return;
      }
      if (room && button.dataset.action === "device") {
        this._deviceService(room, button.dataset.service);
        return;
      }
      if (room && button.dataset.action === "mode") {
        const mode = button.dataset.mode;
        if (
          room.attributes.hvac_modes?.includes(mode) &&
          (mode !== "auto" || room.attributes.schedule_id)
        ) {
          this._service(
            room,
            "set_hvac_mode",
            { hvac_mode: mode },
            mode === "auto",
          );
        }
        return;
      }
      if (room && button.dataset.action === "advance") {
        const preset = scheduleAdvancePreset(room);
        if (preset)
          this._service(room, "set_preset_mode", { preset_mode: preset });
        return;
      }
      if (room)
        this._tap(
          event,
          room,
          this._config._panel_card_click
            ? "card"
            : button.dataset.interaction === "icon"
              ? "icon"
              : "card",
        );
    }
    _interactionTarget(event) {
      const button = event.target.closest?.(
        "button[data-entity][data-interaction]:not([data-action])",
      );
      const room =
        button && !button.disabled
          ? this._rooms().find(
              (room) => room.entity_id === button.dataset.entity,
            )
          : null;
      if (room)
        return {
          room,
          scope: button.dataset.interaction === "icon" ? "icon" : "card",
        };
      if (
        event.target.closest?.(
          "button[data-action='external-temperature-history']",
        )
      )
        return null;
      if (event.target.closest?.("hui-card-features,input,select,textarea"))
        return null;
      const card = event.target.closest?.(".room[data-entity]");
      const cardRoom =
        card &&
        this._rooms().find((item) => item.entity_id === card.dataset.entity);
      return cardRoom ? { room: cardRoom, scope: "card" } : null;
    }
    _headerControlsAllowed() {
      return (
        this._config?.admin_only_header_controls !== true ||
        this._hass?.user?.is_admin === true
      );
    }
    _action(room, key) {
      const configured = roomConfig(this._config, room.entity_id)[key];
      if (configured) return configured;
      if (key === "tap_action") return { action: "more-info" };
      if (key === "icon_tap_action")
        return {
          action: isLight(room) || isPlug(room) ? "toggle" : "more-info",
        };
      return { action: "none" };
    }
    _runAction(room, config) {
      if (!config || config.action === "none") return;
      if (
        config.confirmation &&
        typeof window.confirm === "function" &&
        !window.confirm(
          config.confirmation.text || text(this._hass, "confirm_action"),
        )
      )
        return;
      const entityId = config.entity || config.entity_id || room.entity_id;
      if (config.action === "more-info") {
        this.dispatchEvent(
          new CustomEvent("hass-more-info", {
            detail: { entityId },
            bubbles: true,
            composed: true,
          }),
        );
      } else if (config.action === "toggle") {
        const domain = entityId.split(".")[0];
        if (domain)
          this._hass.callService(domain, "toggle", { entity_id: entityId });
      } else if (["perform-action", "call-service"].includes(config.action)) {
        const [domain, service] = (
          config.perform_action ||
          config.service ||
          ""
        ).split(".");
        if (domain && service)
          this._hass.callService(
            domain,
            service,
            config.data || config.service_data || {},
            config.target,
          );
      } else if (config.action === "navigate" && config.navigation_path) {
        window.history?.pushState?.(null, "", config.navigation_path);
        window.dispatchEvent?.(new Event("location-changed"));
      } else if (config.action === "url" && config.url_path) {
        window.open?.(config.url_path, "_blank", "noopener,noreferrer");
      }
    }
    _tap(event, room, scope = "card") {
      if (this._holdTriggered === room.entity_id) {
        this._holdTriggered = "";
        return;
      }
      clearTimeout(this._tapTimer);
      const tapKey = scope === "icon" ? "icon_tap_action" : "tap_action";
      const doubleKey =
        scope === "icon" ? "icon_double_tap_action" : "double_tap_action";
      const doubleAction = this._action(room, doubleKey);
      if (doubleAction.action && doubleAction.action !== "none") {
        this._tapTimer = setTimeout(() => {
          this._tapTimer = null;
          this._runAction(room, this._action(room, tapKey));
        }, 250);
      } else this._runAction(room, this._action(room, tapKey));
    }
    _doubleClick(event) {
      const target = this._interactionTarget(event);
      if (!target) return;
      event.preventDefault();
      clearTimeout(this._tapTimer);
      this._tapTimer = null;
      this._runAction(
        target.room,
        this._action(
          target.room,
          target.scope === "icon"
            ? "icon_double_tap_action"
            : "double_tap_action",
        ),
      );
    }
    _pointerDown(event) {
      const target = this._interactionTarget(event);
      if (!target || event.button > 0) return;
      const action = this._action(
        target.room,
        target.scope === "icon" ? "icon_hold_action" : "hold_action",
      );
      if (!action.action || action.action === "none") return;
      clearTimeout(this._holdTimer);
      this._holdTimer = setTimeout(() => {
        this._holdTimer = null;
        this._holdTriggered = target.room.entity_id;
        this._runAction(target.room, action);
      }, 500);
    }
    _pointerEnd() {
      clearTimeout(this._holdTimer);
      this._holdTimer = null;
    }
    _change(event) {
      const input = event.target;
      const room = this._rooms().find(
        (r) => r.entity_id === input.dataset.entity,
      );
      if (!room) return;
      if (
        input.dataset.field === "position" &&
        input.value !== "" &&
        input.checkValidity()
      )
        this._shutterService(room, "set_cover_position", Number(input.value));
      if (
        input.dataset.field === "temperature" &&
        input.value !== "" &&
        input.checkValidity()
      )
        this._service(room, "set_temperature", {
          temperature: Number(input.value),
        });
      if (
        input.dataset.field === "brightness" &&
        input.value !== "" &&
        input.checkValidity()
      )
        this._deviceService(room, "turn_on", {
          brightness_pct: Number(input.value),
        });
    }
    _updateDOM(markup) {
      const template = document.createElement("template");
      template.innerHTML = markup;
      const focused = this.shadowRoot.activeElement;
      const key = (node) =>
        node?.nodeType === 1 ? node.getAttribute("data-key") : null;
      const sync = (parent, source) => {
        let current = parent.firstChild;
        for (const next of Array.from(source.childNodes)) {
          const nextKey = key(next);
          if (nextKey && key(current) !== nextKey) {
            const existing = Array.from(parent.childNodes).find(
              (node) => key(node) === nextKey,
            );
            if (existing) {
              parent.insertBefore(existing, current);
              current = existing;
            }
          }
          if (
            !current ||
            current.nodeType !== next.nodeType ||
            current.nodeName !== next.nodeName ||
            key(current) !== nextKey
          ) {
            const added = next.cloneNode(true);
            parent.insertBefore(added, current);
            continue;
          }
          if (next.nodeType === 3) {
            if (current.nodeValue !== next.nodeValue)
              current.nodeValue = next.nodeValue;
          } else if (next.nodeType === 1) {
            const editing =
              current === focused && current.localName === "input";
            const preserve = (name) =>
              editing && (name === "value" || name === "disabled");
            for (const attribute of Array.from(current.attributes)) {
              if (
                !preserve(attribute.name) &&
                !next.hasAttribute(attribute.name)
              )
                current.removeAttribute(attribute.name);
            }
            for (const attribute of Array.from(next.attributes)) {
              if (
                !preserve(attribute.name) &&
                current.getAttribute(attribute.name) !== attribute.value
              )
                current.setAttribute(attribute.name, attribute.value);
            }
            if (
              current.localName === "input" &&
              !editing &&
              current.value !== next.value
            )
              current.value = next.value;
            // state-display owns its light DOM. Recursing here replaces its
            // rendered state_content with the static fallback on every update.
            if (current.localName !== "state-display") sync(current, next);
          }
          current = current.nextSibling;
        }
        while (current) {
          const unused = current;
          current = current.nextSibling;
          unused.remove();
        }
      };
      sync(this.shadowRoot, template.content);
    }
    _render() {
      clearTimeout(this._storedHotWaterBoostTimer);
      if (!this._config || !this._hass) return;
      const hubConfigs = this._hubConfigEntries();
      if (hubConfigs.length) {
        this._renderHubCards(hubConfigs);
        return;
      }
      if (this._hubCardsMode) {
        this.shadowRoot.innerHTML = "";
        this._hubCardsMode = false;
        this._hubCardsSignature = "";
        this._hubCards = undefined;
      }
      const rooms = this._rooms();
      this._scheduleStoredHotWaterBoostUpdate(rooms);
      const types = selectedTypes(this._config);
      const channelGroups = heatingChannelGroups(rooms);
      const hubGroups = this._hubGroups(rooms);
      const splitHeating =
        this._config.split_heating_channels &&
        channelGroups.filter((group) => group.key !== "unassigned").length > 1;
      const splitHubs =
        this._config.split_hubs &&
        hubGroups.filter((group) => group.key !== "unassigned").length > 1;
      const grouped = types.length > 1 || splitHeating || splitHubs;
      const singleType = types[0];
      const canOff = rooms.some(
        (r) =>
          available(r) &&
          r.state !== "off" &&
          r.attributes.hvac_modes?.includes("off"),
      );
      const overriddenRooms = rooms.filter(isHeatingOverride);
      const boostedRooms = rooms.filter(
        (room) =>
          deviceType(room) === "heating" &&
          available(room) &&
          room.attributes.is_boosted,
      );
      const canCancelOverrides = overriddenRooms.some((room) =>
        supportsPreset(room, "cancel_overrides"),
      );
      const boostModes = BOOST_DURATIONS.map((minutes, index) => [
        WISER_PRESET_ALIASES[BOOST_PRESET_MODES[index]][1],
        minutes,
      ]);
      const canBoostMode = (mode) =>
        rooms.some(
          (room) =>
            deviceType(room) === "heating" &&
            available(room) &&
            supportsPreset(room, mode),
        );
      const canCancelBoosts = boostedRooms.some((room) =>
        supportsPreset(room, "cancel_overrides"),
      );
      const boostRemaining = boostedRooms
        .map(overrideMinutes)
        .filter(Number.isFinite);
      const boostCountdown = boostRemaining.length
        ? formatDuration(Math.min(...boostRemaining), this._hass)
        : "";
      const canFollowSchedule = this._heatingScheduleTargets().length > 0;
      const canClose = rooms.some(
        (room) =>
          isShutter(room) &&
          available(room) &&
          room.state !== "closed" &&
          room.attributes.supported_features & 2,
      );
      const canTurnOff = (type) =>
        rooms.some(
          (state) =>
            deviceType(state) === type &&
            available(state) &&
            (type === "hot_water"
              ? state.state !== "off"
              : state.state === "on"),
        );
      const canResume = (type) => this._scheduleModeTargets(type).length > 0;
      const allOffTitle = escape(
        text(this._hass, "turn_all_off", {
          devices: text(this._hass, "heating"),
        }),
      );
      const allOffAction = (section) =>
        `<ha-button class="off${section ? " section-action" : ""}" data-action="all-off" size="m" appearance="filled" variant="danger" ${this._busy || !canOff ? "disabled" : ""} title="${allOffTitle}" aria-label="${allOffTitle}"><ha-icon slot="start" icon="mdi:power"></ha-icon><span class="action-label">${escape(text(this._hass, "all_off"))}</span></ha-button>`;
      const cancelOverridesTitle = escape(text(this._hass, "cancel_all_title"));
      const cancelOverridesAction = (section) =>
        boostedRooms.length
          ? ""
          : `<ha-button class="off cancel-overrides${section ? " section-action" : ""}" data-action="cancel-overrides" size="m" appearance="filled" variant="brand" ${this._busy || !canCancelOverrides ? "disabled" : ""} title="${cancelOverridesTitle}" aria-label="${cancelOverridesTitle}"><ha-icon slot="start" icon="mdi:restore"></ha-icon><span class="action-label">${escape(text(this._hass, "cancel_overrides"))}${overriddenRooms.length ? ` (${formatDisplayNumber(this._hass, overriddenRooms.length, 0)})` : ""}</span></ha-button>`;
      const followScheduleTitle = escape(
        text(this._hass, "follow_schedule_title"),
      );
      const followScheduleAction = (section) =>
        `<ha-button class="off follow-schedule${section ? " section-action" : ""}" data-action="follow-schedule" size="m" appearance="filled" variant="brand" ${this._busy || !canFollowSchedule ? "disabled" : ""} title="${followScheduleTitle}" aria-label="${followScheduleTitle}"><ha-icon slot="start" icon="mdi:calendar-sync"></ha-icon><span class="action-label">${escape(text(this._hass, "follow_schedule"))}</span></ha-button>`;
      const boostTitle = escape(text(this._hass, "boost_all_title"));
      const cancelBoostsTitle = escape(
        text(this._hass, "cancel_all_boosts_title"),
      );
      const boostAction = (section) =>
        boostedRooms.length
          ? `<ha-button class="off cancel-all-boosts${section ? " section-action" : ""}" data-action="cancel-all-boosts" size="m" appearance="filled" variant="brand" ${this._busy || !canCancelBoosts ? "disabled" : ""} title="${cancelBoostsTitle}" aria-label="${cancelBoostsTitle}"><ha-icon slot="start" icon="mdi:fire-off"></ha-icon><span class="action-label"><span>${escape(text(this._hass, "cancel_all"))}</span>${boostCountdown ? `<small>${escape(boostCountdown)}</small>` : ""}</span></ha-button>`
          : `<div class="boost-menu" data-action="boost-all"><ha-button class="off boost-all${section ? " section-action" : ""}" data-action="boost-menu" size="m" appearance="filled" variant="danger" ${this._busy || !boostModes.some(([mode]) => canBoostMode(mode)) ? "disabled" : ""} title="${boostTitle}" aria-label="${boostTitle}" aria-haspopup="menu" aria-expanded="${this._boostMenuOpen}"><ha-icon slot="start" icon="mdi:fire"></ha-icon><span class="action-label">${escape(text(this._hass, "boost_all"))}</span></ha-button>${this._boostMenuOpen ? `<div class="boost-options" role="menu">${boostModes.map(([mode, minutes]) => `<button role="menuitem" data-action="boost-duration" data-boost-mode="${mode}" ${canBoostMode(mode) ? "" : "disabled"}>${escape(this._boostDurationLabel(minutes))}</button>`).join("")}</div>` : ""}</div>`;
      const heatingActions = (section) =>
        this._headerControlsAllowed()
          ? `<div class="bulk-actions">${boostAction(section)}${followScheduleAction(section)}${cancelOverridesAction(section)}${allOffAction(section)}</div>`
          : "";
      const closeAllTitle = escape(text(this._hass, "close_all_title"));
      const closeAllAction = (section) =>
        `<ha-button class="off close-all${section ? " section-action" : ""}" data-action="all-close" size="m" appearance="filled" variant="brand" ${this._busy || !canClose ? "disabled" : ""} title="${closeAllTitle}" aria-label="${closeAllTitle}"><ha-icon slot="start" icon="mdi:window-shutter"></ha-icon><span class="action-label">${escape(text(this._hass, "close_all"))}</span></ha-button>`;
      const deviceOffAction = (type, section) => {
        const title = escape(
          text(this._hass, "turn_all_off", { devices: text(this._hass, type) }),
        );
        return `<ha-button class="off device-off${section ? " section-action" : ""}" data-action="all-${type}-off" size="m" appearance="filled" variant="brand" ${this._busy || !canTurnOff(type) ? "disabled" : ""} title="${title}" aria-label="${title}"><ha-icon slot="start" icon="mdi:power"></ha-icon><span class="action-label">${escape(text(this._hass, "all_off"))}</span></ha-button>`;
      };
      const resumeSchedulesAction = (type, section) => {
        const title = escape(
          text(this._hass, "return_schedules", {
            devices: text(this._hass, type),
          }),
        );
        return `<ha-button class="off resume-schedules${section ? " section-action" : ""}" data-action="resume-${type}" size="m" appearance="filled" variant="brand" ${this._busy || !canResume(type) ? "disabled" : ""} title="${title}" aria-label="${title}"><ha-icon slot="start" icon="mdi:calendar-sync"></ha-icon><span class="action-label">${escape(text(this._hass, "resume_schedules"))}</span></ha-button>`;
      };
      const hotWaterBoostAction = (section) => {
        const boosted = rooms.filter(
          (room) =>
            isHotWater(room) && available(room) && room.attributes.is_boosted,
        );
        if (boosted.length) {
          const remaining = boosted
            .map(boostMinutesRemaining)
            .filter(Number.isFinite);
          const countdown = remaining.length
            ? formatDuration(Math.min(...remaining), this._hass)
            : "";
          return `<ha-button class="off cancel-all-boosts${section ? " section-action" : ""}" data-action="cancel-hot-water-boosts" size="m" appearance="filled" variant="brand" ${this._busy || !boosted.some((room) => this._hotWaterBoostCancelTarget(room)) ? "disabled" : ""} title="${cancelBoostsTitle}" aria-label="${cancelBoostsTitle}"><ha-icon slot="start" icon="mdi:fire-off"></ha-icon><span class="action-label"><span>${escape(text(this._hass, "cancel_all"))}</span>${countdown ? `<small>${escape(countdown)}</small>` : ""}</span></ha-button>`;
        }
        const targets = rooms
          .filter((room) => isHotWater(room) && available(room))
          .map((room) => ({ room, options: this._hotWaterBoostOptions(room) }))
          .filter((target) => target.options.length);
        if (!targets.length) return "";
        const title = escape(text(this._hass, "boost_hot_water"));
        const items = this._hotWaterBoostMenuOpen
          ? targets
              .map(({ room, options }) => {
                const entry = this._entries?.find(
                  (entry) => entry.entity_id === room.entity_id,
                );
                const hub = this._hubs?.find(
                  (hub) => hub.entry_id === entry?.config_entry_id,
                );
                const heading =
                  targets.length > 1
                    ? `<div class="boost-target">${escape([hub?.title, this._name(room)].filter(Boolean).join(" · "))}</div>`
                    : "";
                return (
                  heading +
                  options
                    .map(
                      (option) =>
                        `<button role="menuitem" data-action="hot-water-boost-option" data-entity="${escape(room.entity_id)}" data-boost-option="${escape(option.key)}">${escape(option.label)}</button>`,
                    )
                    .join("")
                );
              })
              .join("")
          : "";
        return `<div class="boost-menu hot-water-boost-menu"><ha-button class="off boost-all${section ? " section-action" : ""}" data-action="hot-water-boost-menu" size="m" appearance="filled" variant="danger" ${this._busy ? "disabled" : ""} title="${title}" aria-label="${title}" aria-haspopup="menu" aria-expanded="${this._hotWaterBoostMenuOpen}"><ha-icon slot="start" icon="mdi:fire"></ha-icon><span class="action-label">${escape(text(this._hass, "boost"))}</span></ha-button>${items ? `<div class="boost-options" role="menu">${items}</div>` : ""}</div>`;
      };
      const scheduledDeviceActions = (type, section) =>
        this._headerControlsAllowed()
          ? `<div class="bulk-actions">${type === "hot_water" ? hotWaterBoostAction(section) : ""}${resumeSchedulesAction(type, section)}${type === "shutters" ? closeAllAction(section) : deviceOffAction(type, section)}</div>`
          : "";
      const headerAction = grouped
        ? ""
        : singleType === "heating"
          ? heatingActions(false)
          : scheduledDeviceActions(singleType, false);
      const unit = this._hass.config?.unit_system?.temperature || "°C";
      const scopes = splitHubs ? hubGroups : [{ key: "all", title: "", rooms }];
      const groups = grouped
        ? scopes.flatMap((scope) =>
            types.flatMap((type) => {
              const typeRooms = scope.rooms.filter(
                (room) => deviceType(room) === type,
              );
              if (!typeRooms.length) return [];
              if (type === "heating" && splitHeating)
                return heatingChannelGroups(typeRooms).map((channel, index) => {
                  const channelTitle =
                    channel.key === "unassigned"
                      ? text(this._hass, "heating_no_channel")
                      : heatingChannelTitle(this._hass, channel.label);
                  return {
                    key: `${splitHubs ? `hub-${scope.key}-` : ""}heating-channel-${index + 1}`,
                    type,
                    title: channelTitle,
                    hubKey: splitHubs ? scope.key : "",
                    hubTitle: splitHubs ? scope.title : "",
                    rooms: channel.rooms,
                  };
                });
              return [
                {
                  key: `${splitHubs ? `hub-${scope.key}-` : ""}${type}`,
                  type,
                  title:
                    splitHubs || types.length > 1 ? text(this._hass, type) : "",
                  hubKey: splitHubs ? scope.key : "",
                  hubTitle: splitHubs ? scope.title : "",
                  rooms: typeRooms,
                },
              ];
            }),
          )
        : [{ key: singleType, type: singleType, title: "", rooms }];
      groups.forEach((group, index) => {
        group.startsHub =
          splitHubs && groups[index - 1]?.hubKey !== group.hubKey;
        group.endsHub = splitHubs && groups[index + 1]?.hubKey !== group.hubKey;
      });
      const actionTypesShown = new Set();
      for (const group of groups) {
        group.showSectionActions = !actionTypesShown.has(group.type);
        actionTypesShown.add(group.type);
      }
      const groupStatus = (group) => {
        const total = group.rooms.length;
        const unavailable = group.rooms.filter(
          (room) => !available(room),
        ).length;
        const heating =
          group.type === "heating"
            ? group.rooms.filter(
                (room) =>
                  available(room) &&
                  room.state !== "off" &&
                  room.attributes.hvac_action === "heating",
              ).length
            : 0;
        const cooling =
          group.type === "heating"
            ? group.rooms.filter(
                (room) =>
                  available(room) &&
                  room.state !== "off" &&
                  room.attributes.hvac_action === "cooling",
              ).length
            : 0;
        const active = group.rooms.filter(
          (room) =>
            available(room) &&
            (group.type === "heating"
              ? room.state !== "off" &&
                ["heating", "cooling"].includes(room.attributes.hvac_action)
              : group.type === "hot_water"
                ? room.state !== "off"
                : group.type === "shutters"
                  ? room.state !== "closed"
                  : room.state === "on"),
        ).length;
        const plural =
          new Intl.PluralRules(languageFor(this._hass)).select(total) === "one"
            ? "one"
            : "other";
        const noun = text(
          this._hass,
          `${group.type === "heating" ? "room" : group.type === "hot_water" ? "hot_water_control" : group.type === "shutters" ? "shutter" : group.type === "lights" ? "light" : "plug"}_${plural}`,
        );
        const state = text(
          this._hass,
          group.type === "heating"
            ? cooling && !heating
              ? "cooling"
              : cooling
                ? "heating_or_cooling"
                : "heating_action"
            : group.type === "shutters"
              ? "open"
              : "on",
        ).toLocaleLowerCase(languageFor(this._hass));
        const overrides =
          group.type === "heating"
            ? group.rooms.filter(
                (room) => isHeatingOverride(room) && !isScheduleAdvanced(room),
              )
            : [];
        const remaining = overrides
          .map(overrideMinutes)
          .filter(Number.isFinite);
        const overrideStatus = overrides.length
          ? ` · ${formatDisplayNumber(this._hass, overrides.length, 0)} ${text(this._hass, `override_${overrides.length === 1 ? "one" : "other"}`)}${remaining.length ? ` · ${text(this._hass, "next_ends", { time: formatDuration(Math.min(...remaining), this._hass) })}` : ""}`
          : "";
        return `${text(this._hass, "group_status", { active: formatDisplayNumber(this._hass, active, 0), total: formatDisplayNumber(this._hass, total, 0), noun, state })}${overrideStatus}${unavailable ? ` · ${text(this._hass, "unavailable_count", { count: formatDisplayNumber(this._hass, unavailable, 0) })}` : ""}`;
      };
      const configuredTitle = String(
        this._config.title ?? text(this._hass, "wiser_controls"),
      ).trim();
      const title = this._config._panel_hide_title
        ? ""
        : configuredTitle ||
          (!grouped && groups.length ? text(this._hass, singleType) : "");
      const headerStatus =
        grouped || !groups.length ? "" : `<p>${groupStatus(groups[0])}</p>`;
      const cardHeader =
        title || headerStatus || headerAction
          ? `<header data-key="header" class="${title ? "" : "titleless"}"><div>${title ? `<h2>${escape(title)}</h2>` : ""}${headerStatus}</div>${headerAction}</header>`
          : "";
      const preview = isEditorPreview(this);
      const typePreview = preview && this._config[PREVIEW_ALL_TYPES] === true;
      const compactPreview = preview && !typePreview;
      const selectedPreviewRoom = this._config[PREVIEW_ROOM];
      const rememberedPreviewRooms = this._config[PREVIEW_ROOMS] || [];
      const previewRoom =
        selectedPreviewRoom &&
        rooms.some((room) => room.entity_id === selectedPreviewRoom)
          ? selectedPreviewRoom
          : compactPreview
            ? rooms[0]?.entity_id
            : selectedPreviewRoom;
      const highlightedPreviewRoom =
        selectedPreviewRoom || (compactPreview ? previewRoom : undefined);
      const renderGroups =
        compactPreview && previewRoom
          ? groups.filter((group) =>
              group.rooms.some((room) => room.entity_id === previewRoom),
            )
          : groups;
      const cardClasses = [
        preview ? "editor-preview" : "",
        this._config.header_button_style === "icon_only"
          ? "header-controls-icon-only"
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      const markup = `<style data-key="style">
        :host {
          display:block;
          container-type:inline-size
        }
        ha-card {
          overflow:hidden
        }
        ha-card:has(.hot-water-boost-menu .boost-options) {
          overflow:visible
        }
        .hub-section {
          border-top:1px solid var(--divider-color)
        }
        .hub-section+.hub-section {
          margin-top:12px
        }
        .hub-title {
          padding:14px 16px 4px
        }
        .hub-title h2 {
          font-size:20px;
          font-weight:500;
          margin:0
        }
        .hub-section>.room-section {
          border-top:0
        }
        .hub-section>.room-section+.room-section {
          border-top:1px solid var(--divider-color)
        }
        .room-section {
          border-top:1px solid var(--divider-color)
        }
        .room-section+.room-section {
          margin-top:8px
        }
        .section-title {
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:8px;
          margin:0;
          padding:10px 16px;
          background:transparent
        }
        .section-title h3 {
          font-size:18px;
          font-weight:500;
          margin:0
        }
        .section-title-copy {
          min-width:0
        }
        .rooms {
          display:grid;
          grid-template-columns:repeat(var(--room-columns),minmax(0,1fr))
        }
        .room {
          min-width:0
        }
        .room-content {
          container-type:inline-size;
          container-name:room;
          cursor:pointer
        }
        .room.preview-selected,
        .room.preview-hidden {
          isolation:isolate;
          position:relative
        }
        .room.preview-selected::before {
          border:2px solid var(--primary-color);
          border-radius:inherit;
          box-sizing:border-box;
          content:"";
          inset:0;
          pointer-events:none;
          position:absolute;
          z-index:100
        }
        .room.preview-hidden::after {
          background:color-mix(in srgb,var(--card-background-color) 88%,transparent);
          border:2px solid var(--error-color);
          color:var(--error-color);
          content:"HIDDEN";
          font-size:18px;
          font-weight:700;
          inset-inline-start:50%;
          letter-spacing:.12em;
          padding:4px 14px;
          pointer-events:none;
          position:absolute;
          top:50%;
          transform:translate(-50%,-50%) rotate(-18deg);
          z-index:101
        }
        header {
          padding:14px 16px;
          display:flex;
          align-items:center;
          justify-content:space-between;
          gap:8px
        }
        h2 {
          font-size:18px;
          font-weight:500;
          margin:0 0 3px
        }
        p {
          margin:0;
          color:var(--secondary-text-color);
          font-size:12px
        }
        button,input {
          font:inherit;
          color:var(--primary-text-color);
          box-sizing:border-box
        }
        button {
          cursor:pointer;
          border:0;
          border-radius:10px;
          min-height:36px;
          padding:6px;
          background:var(--secondary-background-color)
        }
        button:disabled,input:disabled {
          opacity:.45;
          cursor:default
        }
        button:focus-visible,input:focus-visible {
          outline:2px solid var(--primary-color);
          outline-offset:2px
        }
        .off {
          --ha-button-height:48px;
          --ha-color-on-disabled-normal:var(--secondary-text-color);
          flex-shrink:0
        }
        .off ha-icon {
          --mdc-icon-size:26px
        }
        .bulk-actions {
          display:flex;
          align-items:center;
          justify-content:flex-end;
          flex-wrap:wrap;
          gap:4px
        }
        .boost-menu {
          position:relative;
          flex-shrink:0
        }
        .boost-options {
          position:absolute;
          z-index:20;
          inset:calc(100% + 6px) auto auto 0;
          min-width:140px;
          padding:6px 0;
          border:1px solid var(--divider-color);
          border-radius:10px;
          background:var(--card-background-color,var(--ha-card-background,var(--primary-background-color)));
          box-shadow:var(--ha-card-box-shadow,0 2px 8px rgba(0,0,0,.3))
        }
        .hot-water-boost-menu .boost-options {
          inset-inline: auto 0;
          width: max-content;
          max-width: min(360px, calc(100vw - 40px));
          max-height: 320px;
          overflow-y: auto;
        }
        .hot-water-boost-menu .boost-options button {
          white-space: normal;
        }
        .boost-target {
          padding: 8px 16px 4px;
          color: var(--secondary-text-color);
          font-size: 12px;
        }
        .boost-options button {
          display:block;
          width:100%;
          min-height:40px;
          padding:8px 16px;
          border-radius:0;
          background:transparent;
          text-align:left;
          white-space:nowrap
        }
        .boost-options button:hover:not(:disabled),.boost-options button:focus-visible {
          background:var(--secondary-background-color)
        }
        .cancel-all-boosts .action-label {
          display:flex;
          flex-direction:column;
          align-items:flex-start;
          line-height:16px
        }
        .cancel-all-boosts .action-label small {
          color:var(--secondary-text-color);
          font-size:11px;
          font-weight:400
        }
        .room {
          padding:10px 16px;
          border-top:1px solid var(--divider-color)
        }
        .room.heating-glow {
          background:radial-gradient(ellipse at 50% 42%,color-mix(in srgb,var(--state-climate-heat-color,var(--orange-color,#ff6d00)) var(--wiser-glow-centre,20%),transparent) 0%,color-mix(in srgb,var(--state-climate-heat-color,var(--orange-color,#ff6d00)) var(--wiser-glow-edge,9%),transparent) 48%,transparent 78%)
        }
        .room.heating-glow-high {
          --wiser-glow-centre:40%;
          --wiser-glow-edge:20%
        }
        .top {
          display:grid;
          grid-template-columns:38px auto minmax(0,1fr);
          align-items:center;
          column-gap:10px;
          row-gap:0
        }
        .room-heading,.identity,.readings {
          display:contents
        }
        .top .state-icon {
          grid-column:1;
          grid-row:1 / 3;
          align-self:start;
          transform:translateY(5px)
        }
        .top .name {
          grid-column:2 / -1;
          grid-row:1;
          min-height:0;
          line-height:24px
        }
        .identity>.status {
          grid-column:2;
          grid-row:2;
          justify-self:start;
          margin-top:0;
          line-height:18px
        }
        .top .temps {
          grid-column:3;
          grid-row:2;
          line-height:24px;
          justify-self:end;
          text-align:right
        }
        .readings .next {
          grid-column:2 / -1;
          grid-row:3;
          justify-self:end;
          max-width:100%;
          white-space:normal;
          min-width:0;
          margin-top:2px;
          line-height:18px
        }
        .top.inline-readings .name {
          grid-column:2
        }
        .top.inline-readings .temps {
          grid-row:1
        }
        .top.inline-readings .next {
          grid-row:2;
          max-width:calc(100% - var(--status-width,40px) - 10px)
        }
        .state-icon {
          border-radius:50%;
          height:38px;
          width:38px;
          min-width:38px;
          display:grid;
          place-items:center;
          color:var(--room-state-color);
          background:color-mix(in srgb,var(--room-state-color) 20%,transparent)
        }
        ha-icon,ha-state-icon {
          --mdc-icon-size:24px;
          pointer-events:none
        }
        .controls button {
          display:grid;
          place-items:center
        }
        .controls ha-icon {
          width:22px;
          height:22px;
          --mdc-icon-size:22px
        }
        .name {
          flex:1;
          min-width:0;
          padding:0;
          background:none;
          text-align:left
        }
        .name strong {
          display:inline-block;
          max-width:100%;
          vertical-align:middle;
          font-size:14px;
          font-weight:500;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap
        }
        .status {
          display:block;
          font-size:12px;
          color:var(--secondary-text-color);
          margin-top:3px
        }
        .temps {
          font-size:22px;
          white-space:nowrap;
          font-variant-numeric:tabular-nums
        }
        .temps small {
          font-size:18px;
          color:var(--secondary-text-color)
        }
        .controls>.modes {
          order:var(--feature-modes)
        }
        .controls>input,.controls>button:not([data-action='advance']) {
          order:var(--feature-temperature)
        }
        .controls>button[data-action='advance'] {
          order:var(--feature-advance)
        }
        .controls {
          display:flex;
          gap:4px;
          align-items:center;
          margin-top:8px
        }
        input {
          min-width:0;
          min-height:36px;
          border:0;
          border-radius:8px;
          padding:6px;
          background:var(--secondary-background-color);
          font-size:13px
        }
        input {
          flex:0 1 76px;
          min-width:64px;
          width:76px;
          height:40px;
          min-height:40px;
          font-size:18px;
          font-variant-numeric:tabular-nums;
          text-align:right
        }
        .controls button {
          width:40px;
          height:40px;
          min-height:40px;
          flex-shrink:0
        }
        .modes {
          display:flex;
          flex:1 1 120px;
          min-width:108px;
          border-radius:10px;
          background:var(--secondary-background-color);
          overflow:hidden
        }
        .controls .mode {
          flex:1 1 40px;
          min-width:36px;
          width:40px;
          border-radius:10px;
          background:transparent
        }
        .controls .mode.active {
          color:var(--text-primary-color,#fff);
          background:var(--room-state-color)
        }
        .next {
          min-width:0;
          margin-top:2px;
          text-align:right;
          font-size:12px;
          color:var(--secondary-text-color);
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap
        }
        .message {
          padding:12px 16px;
          line-height:1.5
        }
        .error {
          color:var(--error-color)
        }
        :is(header,.section-title).stacked-summary {
          display:grid;
          grid-template-columns:minmax(0,1fr) auto;
          align-items:start;
          gap:8px
        }
        :is(header,.section-title).stacked-summary>div:first-child {
          display:contents
        }
        :is(header,.section-title).stacked-summary :is(h2,h3) {
          grid-column:1;
          grid-row:1;
          align-self:center;
          white-space:nowrap
        }
        :is(header,.section-title).stacked-summary p {
          grid-column:1 / -1;
          grid-row:2;
          min-width:0;
          text-align:right
        }
        :is(header,.section-title).stacked-summary .bulk-actions {
          width:auto;
          flex-wrap:nowrap;
          justify-content:flex-end;
          grid-column:2;
          grid-row:1
        }
        :is(header,.section-title).compact-actions .bulk-actions .action-label,
        ha-card.header-controls-icon-only .bulk-actions .action-label {
          display:none
        }
        :is(header,.section-title).compact-actions .bulk-actions .off,
        ha-card.header-controls-icon-only header .bulk-actions .off,
        ha-card.header-controls-icon-only .section-title .bulk-actions .off {
          --ha-button-height:40px;
          flex:0 0 44px;
          width:44px;
          min-width:44px;
          position:relative
        }
        :is(header,.section-title).compact-actions .bulk-actions .off ha-icon,
        ha-card.header-controls-icon-only header .bulk-actions .off ha-icon,
        ha-card.header-controls-icon-only .section-title .bulk-actions .off ha-icon {
          position:absolute;
          inset:50% auto auto 50%;
          margin:0;
          transform:translate(-50%,-50%)
        }
        @container (max-width: 480px) {
          header .bulk-actions,.section-title .bulk-actions {
            width:auto;
            flex-wrap:nowrap;
            justify-content:flex-end
          }
          .bulk-actions .action-label {
            display:none
          }
          header .bulk-actions .off,.section-title .bulk-actions .off {
            --ha-button-height:40px;
            flex:0 0 44px;
            width:44px;
            min-width:44px;
            position:relative
          }
          header .bulk-actions .off ha-icon,.section-title .bulk-actions .off ha-icon {
            position:absolute;
            inset:50% auto auto 50%;
            margin:0;
            transform:translate(-50%,-50%)
          }
          .section-title {
            display:grid;
            grid-template-columns:minmax(0,1fr) auto;
            align-items:flex-start;
            gap:10px
          }
          .section-title-copy {
            display:contents
          }
          .section-title h3 {
            grid-column:1;
            grid-row:1;
            align-self:center
          }
          .section-title p {
            grid-column:1 / -1;
            grid-row:2;
            min-width:0
          }
          .section-title .bulk-actions {
            grid-column:2;
            grid-row:1
          }
        }
        @container (max-width: 340px) {
          header {
            padding:12px
          }
          .room {
            padding:10px 12px
          }
          .top {
            column-gap:8px;
            row-gap:0
          }
          .top .temps {
            font-size:20px
          }
          .top .temps small {
            font-size:16px
          }
        }
        @container room (max-width: 210px) {
          .top .temps {
            font-size:18px
          }
          .top .temps small {
            font-size:15px
          }
          .controls {
            flex-wrap:wrap
          }
          .modes {
            flex-basis:100%;
            min-width:0
          }
          .controls .mode {
            min-width:0
          }
          .controls input {
            flex:1 1 64px
          }
        }
        .top.has-secondary,.top.aligned-header {
          grid-template-columns:38px minmax(0,1fr);
          align-items:start;
          min-height:61px
        }
        .top.has-secondary .state-icon,.top.aligned-header .state-icon {
          grid-column:1;
          grid-row:1 / 4
        }
        .secondary-layout {
          grid-column:2;
          min-width:0
        }
        .secondary-heading-line,.secondary-primary-line {
          display:flex;
          align-items:baseline;
          justify-content:space-between;
          gap:10px;
          min-width:0
        }
        .secondary-heading-line {
          align-items:center;
          min-height:24px
        }
        .passive-header .secondary-primary-line {
          align-items:center;
          min-height:24px
        }
        .secondary-heading-line .name {
          min-width:0;
          line-height:20px
        }
        .top .state-icon-container {
          position:relative;
          grid-column:1;
          grid-row:1 / 4;
          align-self:start;
          width:38px;
          height:38px;
          /* Match ha-tile-container's icon slot: badge offsets are measured
             from this padded box, not from the visible icon circle. */
          padding:6px;
          margin:-6px;
          transform:translateY(5px)
        }
        .state-icon-container .state-icon {
          transform:none
        }
        .external-temperature-badge {
          position:absolute;
          top:3px;
          inset-inline-end:3px;
          display:inline-flex;
          align-items:center;
          justify-content:center;
          min-height:0;
          padding:0;
          border:0;
          background:transparent
        }
        .external-temperature-badge ha-icon {
          --mdc-icon-size:inherit
        }
        .external-temperature-badge.unavailable ha-tile-badge {
          --tile-badge-background-color:var(--warning-color,var(--orange-color))
        }
        .external-temperature-badge:focus-visible {
          outline:2px solid var(--primary-color);
          outline-offset:1px
        }
        .secondary-heading-line .temps {
          flex:0 0 auto;
          line-height:24px;
          text-align:right
        }
        .secondary-primary-line .status {
          flex:0 0 auto;
          margin:0;
          line-height:18px
        }
        .secondary-primary-line .next {
          flex:0 1 auto;
          min-width:0;
          max-width:none;
          margin:0 0 0 auto;
          line-height:18px;
          white-space:normal;
          overflow:visible;
          text-overflow:clip;
          text-align:right
        }
        .passive-header {
          min-height:79px
        }
        .passive-range {
          flex:0 0 auto;
          margin-left:auto;
          color:var(--secondary-text-color);
          font-size:18px;
          line-height:18px;
          white-space:nowrap;
          font-variant-numeric:tabular-nums
        }
        .passive-header.target-focus .temps {
          color:var(--secondary-text-color);
          font-size:18px
        }
        .passive-header.target-focus .passive-range {
          color:var(--primary-text-color);
          font-size:22px;
          line-height:24px
        }
        .passive-schedule-line {
          display:flex;
          align-items:baseline;
          justify-content:space-between;
          gap:10px;
          min-width:0;
          min-height:18px
        }
        .passive-schedule-line .secondary-status {
          flex:1 1 auto;
          overflow:hidden
        }
        .passive-schedule-line .next {
          flex:0 0 auto;
          min-width:0;
          max-width:none;
          margin:0;
          line-height:18px;
          white-space:nowrap;
          overflow:visible;
          text-overflow:clip;
          text-align:right
        }
        .schedule-next {
          display:flex;
          align-items:center;
          justify-content:flex-end;
          gap:4px
        }
        .schedule-next ha-icon {
          --mdc-icon-size:16px;
          flex:0 0 16px
        }
        .secondary-primary-line .secondary-status {
          flex:1 1 auto;
          overflow:hidden
        }
        .secondary-layout .secondary-status {
          min-width:0;
          line-height:16px
        }
        .secondary-status {
          display:flex;
          width:100%;
          min-height:0;
          align-items:baseline;
          gap:6px;
          padding:0;
          border:0;
          border-radius:0;
          background:none;
          color:var(--secondary-text-color);
          font-size:12px;
          text-align:start
        }
        .secondary-status-item {
          display:flex;
          min-width:0;
          gap:3px;
          white-space:nowrap
        }
        .secondary-status:not(.labelled) .secondary-status-item+.secondary-status-item::before {
          content:"·"
        }
        .secondary-status-label::after {
          content:":"
        }
        .secondary-status state-display {
          display:block;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap
        }
        hui-card-features.features-bottom {
          display:block;
          margin-top:8px
        }
        .features-bottom-row {
          display:flex;
          align-items:stretch;
          gap:4px;
          margin-top:8px;
          min-width:0
        }
        hui-card-features {
          --feature-color:var(--room-state-color,var(--state-icon-color))
        }
        .features-bottom-row>hui-card-features {
          display:block;
          flex:1 1 0;
          min-width:0;
          margin-top:0
        }
        .features-bottom-row>hui-card-features.feature-icon-only {
          flex:0 0 var(--feature-height,40px)
        }
        .features-inline-row {
          display:flex;
          flex-wrap:wrap;
          align-items:stretch;
          gap:4px;
          margin-top:8px;
          min-width:0
        }
        .features-inline-row>hui-card-features {
          display:block;
          flex:1 1 calc(50% - 2px);
          width:calc(50% - 2px);
          min-width:0
        }
        .features-inline-row>hui-card-features.feature-icon-only {
          flex:0 0 var(--feature-height,40px)
        }
        @container room (min-width:600px) {
          .features-inline-row>hui-card-features:not(.feature-icon-only) {
            flex-basis:calc(33.333% - 3px);
            width:calc(33.333% - 3px)
          }
        }
        .features-inline-row>hui-card-features.feature-range {
          flex:2 1 320px;
          width:auto;
          min-width:min(100%,320px)
        }
        .features-inline-row>hui-card-features.feature-preset-icons {
          flex:1 1 var(--wiser-preset-min-width,280px);
          width:auto;
          min-width:min(100%,var(--wiser-preset-min-width,280px))
        }
        .top.hide-status .status,.top.hide-next .next {
          display:none
        }
        .top.hide-temps .temps,.top.hide-temps .passive-range,.top.current-only .passive-range {
          visibility:hidden;
          pointer-events:none
        }
        .passive-header.target-only .temps {
          visibility:hidden;
          pointer-events:none
        }
        .passive-header.hide-status .secondary-primary-line>.status {
          display:block;
          visibility:hidden
        }
        .state-icon img {
          width:100%;
          height:100%;
          object-fit:cover;
          border-radius:50%
        }
        .status state-display {
          display:inline;
          max-width:100%;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap
        }
        .status-item,.status-separator {
          display:inline
        }
        /* Match native ha-control-select / ha-control-number-buttons backgrounds. */
        .controls {
          --wiser-control-background:color-mix(in srgb,var(--disabled-color) 20%,transparent)
        }
        .controls .modes,.controls>button,.controls>input {
          background:var(--wiser-control-background)
        }
        .controls>button[data-action="advance"][aria-pressed="true"] {
          background:${MANUAL_OVERRIDE_COLOR};
          color:#fff
        }
        .controls button:disabled,.controls input:disabled {
          opacity:1;
          color:var(--disabled-color);
          -webkit-text-fill-color:var(--disabled-color)
        }
        .controls input[data-field='temperature']:disabled {
          color:var(--secondary-text-color);
          -webkit-text-fill-color:var(--secondary-text-color)
        }
        .controls .mode.active:disabled {
          background:var(--disabled-color);
          color:white;
          -webkit-text-fill-color:white
        }
        .editor-preview .room {
          padding:10px 16px
        }
      </style><ha-card data-key="card" class="${cardClasses}">${cardHeader}
          ${this._error ? `<div data-key="error" class="message error" role="alert">${escape(this._error)}${this._discoveryFailed ? `<ha-button data-action="retry" size="s" appearance="outlined" variant="danger">${escape(text(this._hass, "panel_retry"))}</ha-button>` : ""}</div>` : ""}
      ${
        !rooms.length
          ? `<p data-key="empty" class="message">${this._loading ? text(this._hass, "finding") : text(this._hass, "no_devices")}</p>`
          : renderGroups
              .map(
                (group) =>
                  `${group.startsHub ? `<section class="hub-section" data-key="hub-${escape(group.hubKey)}"><div class="hub-title"><h2>${escape(group.hubTitle)}</h2></div>` : ""}${grouped ? `<section class="room-section" data-key="section-${group.key}"><div class="section-title" data-key="heading-${group.key}"><div class="section-title-copy"><h3>${escape(group.title)}</h3><p>${groupStatus(group)}</p></div>${group.showSectionActions ? (group.type === "heating" ? heatingActions(true) : scheduledDeviceActions(group.type, true)) : ""}</div>` : ""}<div class="rooms" data-key="rooms-${group.key}" style="--room-columns:${preview ? 1 : this._config.device_columns}">${group.rooms
                    .map((room) => {
                      const options = roomConfig(this._config, room.entity_id);
                      const groupPreviewRoom = typePreview
                        ? group.rooms.some(
                            (item) => item.entity_id === previewRoom,
                          )
                          ? previewRoom
                          : rememberedPreviewRooms.find((id) =>
                              group.rooms.some((item) => item.entity_id === id),
                            ) || group.rooms[0]?.entity_id
                        : previewRoom;
                      if (preview && groupPreviewRoom !== room.entity_id)
                        return "";
                      if (isOpenThermHotWater(room))
                        return this._renderHotWater(
                          room,
                          preview,
                          highlightedPreviewRoom,
                        );
                      if (isShutter(room))
                        return this._renderShutter(
                          room,
                          preview,
                          highlightedPreviewRoom,
                        );
                      if (
                        isLight(room) ||
                        isPlug(room) ||
                        isStoredHotWaterSwitch(room)
                      )
                        return this._renderPoweredDevice(
                          room,
                          preview,
                          highlightedPreviewRoom,
                        );
                      const a = room.attributes,
                        id = escape(room.entity_id);
                      const pending = this._targets.get(room.entity_id);
                      if (
                        pending &&
                        (Date.now() > pending.expires ||
                          (!this._temperatureSending &&
                            a.temperature === pending.value))
                      )
                        this._targets.delete(room.entity_id);
                      const targetTemperature =
                        this._targets.get(room.entity_id)?.value ??
                        a.temperature;
                      const heating =
                        available(room) &&
                        room.state !== "off" &&
                        a.hvac_action === "heating";
                      const cooling =
                        available(room) &&
                        room.state !== "off" &&
                        a.hvac_action === "cooling";
                      const active = heating || cooling;
                      const status = !available(room)
                        ? text(this._hass, "unavailable")
                        : room.state === "off"
                          ? text(this._hass, "off")
                          : heating
                            ? text(this._hass, "heating_action")
                            : cooling
                              ? text(this._hass, "cooling")
                              : text(this._hass, "idle");
                      const disabled =
                        this._busy || !available(room) ? "disabled" : "";
                      const ranged =
                        typeof a.target_temp_low === "number" &&
                        typeof a.target_temp_high === "number";
                      const passive = ranged && a.is_passive === true;
                      const target = ranged
                        ? `${this._temperature(a.target_temp_low, room, "target_temp_low")} – ${this._temperature(a.target_temp_high, room, "target_temp_high")}`
                        : this._temperature(
                            targetTemperature,
                            room,
                            "temperature",
                          );
                      const scheduled = Boolean(a.schedule_id);
                      const icon = !available(room)
                        ? "mdi:alert-circle-outline"
                        : room.state === "off"
                          ? "mdi:power"
                          : heating
                            ? "mdi:radiator"
                            : cooling
                              ? "mdi:snowflake"
                              : "mdi:radiator-disabled";
                      const nextDate = a.next_schedule_datetime
                        ? new Date(a.next_schedule_datetime)
                        : null;
                      const nextTime =
                        nextDate && Number.isFinite(nextDate.getTime())
                          ? formatScheduleDateTime(this._hass, nextDate)
                          : a.next_schedule_change;
                      const nextDetail =
                        room.state === "auto" && scheduled && nextTime
                          ? `${nextTime} · ${this._temperature(a.next_schedule_temp, room, "next_schedule_temp")}`
                          : "";
                      const next =
                        room.state !== "auto"
                          ? ""
                          : nextDetail
                            ? `${text(this._hass, "next")} ${nextDetail}`
                            : scheduled
                              ? a.schedule_name
                              : text(this._hass, "no_schedule");
                      const nextMarkup = nextDetail
                        ? `<ha-icon icon="mdi:calendar-clock"></ha-icon><span>${escape(nextDetail)}</span>`
                        : escape(next);
                      const stateColor = this._nativeStateColor(room);
                      const secondary = this._secondaryMarkup(room);
                      const temperatureMarkup = temperatureReading(
                        options,
                        this._temperature(
                          a.current_temperature,
                          room,
                          "current_temperature",
                        ),
                        target,
                      );
                      const passiveTemperatureMarkup = escape(
                        this._temperature(
                          a.current_temperature,
                          room,
                          "current_temperature",
                        ),
                      );
                      const advanced = isScheduleAdvanced(room);
                      const advanceTitle = text(
                        this._hass,
                        advanced
                          ? "cancel_schedule_advance"
                          : "advance_schedule",
                      );
                      const statusMarkup = this._contentStatus(room);
                      const headerMarkup = passive
                        ? `<div class="top aligned-header passive-header ${["target", "target_only"].includes(temperatureStatus(options)) ? "target-focus" : ""} ${secondary ? "has-secondary" : ""} ${this._contentClass(options)}">${this._roomIconMarkup(room, icon, status)}
          <div class="secondary-layout"><div class="secondary-heading-line"><button class="name" data-entity="${id}" data-interaction="card" title="${escape(text(this._hass, "details"))}"><strong>${escape(this._name(room))}</strong></button><div class="temps" title="${escape(stateContentLabel(this._hass, room, "current_temperature"))} ${escape(unit)}" aria-label="${escape(stateContentLabel(this._hass, room, "current_temperature"))} ${escape(this._temperature(a.current_temperature, room, "current_temperature"))}">${passiveTemperatureMarkup}</div></div>
          <div class="secondary-primary-line"><span class="status">${statusMarkup}</span><div class="passive-range" title="${escape(stateContentLabel(this._hass, room, "target_temp_low"))} / ${escape(stateContentLabel(this._hass, room, "target_temp_high"))} ${escape(unit)}" aria-label="${escape(stateContentLabel(this._hass, room, "target_temp_low"))} ${escape(this._temperature(a.target_temp_low, room, "target_temp_low"))}; ${escape(stateContentLabel(this._hass, room, "target_temp_high"))} ${escape(this._temperature(a.target_temp_high, room, "target_temp_high"))}">${escape(target)}</div></div>
          <div class="passive-schedule-line">${secondary || ""}<div class="next schedule-next" title="${escape(next)}" aria-label="${escape(next)}">${nextMarkup}</div></div></div></div>`
                        : secondary
                          ? `<div class="top has-secondary ${this._contentClass(options)}">${this._roomIconMarkup(room, icon, status)}
          <div class="secondary-layout"><div class="secondary-heading-line"><button class="name" data-entity="${id}" data-interaction="card" title="${escape(text(this._hass, "details"))}"><strong>${escape(this._name(room))}</strong></button><div class="temps" title="${escape(stateContentLabel(this._hass, room, "current_temperature"))} → ${escape(stateContentLabel(this._hass, room, "temperature"))} ${escape(unit)}" aria-label="${escape(stateContentLabel(this._hass, room, "current_temperature"))} ${escape(this._temperature(a.current_temperature, room, "current_temperature"))}; ${escape(stateContentLabel(this._hass, room, "temperature"))} ${escape(target)}">${temperatureMarkup}</div></div>
          <div class="secondary-primary-line"><span class="status">${statusMarkup}</span>${options.hide_state ? secondary : ""}<div class="next schedule-next" title="${escape(next)}" aria-label="${escape(next)}">${nextMarkup}</div></div>${options.hide_state ? "" : secondary}</div></div>`
                          : `<div class="top aligned-header ${this._contentClass(options)}">${this._roomIconMarkup(room, icon, status)}
          <div class="secondary-layout"><div class="secondary-heading-line"><button class="name" data-entity="${id}" data-interaction="card" title="${escape(text(this._hass, "details"))}"><strong>${escape(this._name(room))}</strong></button><div class="temps" title="${escape(stateContentLabel(this._hass, room, "current_temperature"))} → ${escape(stateContentLabel(this._hass, room, "temperature"))} ${escape(unit)}" aria-label="${escape(stateContentLabel(this._hass, room, "current_temperature"))} ${escape(this._temperature(a.current_temperature, room, "current_temperature"))}; ${escape(stateContentLabel(this._hass, room, "temperature"))} ${escape(target)}">${temperatureMarkup}</div></div>
          <div class="secondary-primary-line"><span class="status">${statusMarkup}</span><div class="next schedule-next" title="${escape(next)}" aria-label="${escape(next)}">${nextMarkup}</div></div></div></div>`;
                      const glow = heating ? heatingGlow(options) : "off";
                      return `<section data-key="${id}" data-entity="${id}" class="room ${heating ? "heating" : cooling ? "cooling" : ""}${glow !== "off" ? " heating-glow" : ""}${glow === "high" ? " heating-glow-high" : ""} ${this._previewClasses(room, preview, highlightedPreviewRoom)}" style="--room-native-state-color:${stateColor};--room-state-color:${this._contentColor(room, stateColor)};${featureOrder(options)}"><div class="room-content">
          ${headerMarkup}
          ${
            this._nativeReady || options.features !== undefined
              ? this._nativeMarkup(room)
              : fallbackFeatures(options).length
                ? `<div class="controls">${
                    fallbackFeatures(options).includes("modes")
                      ? `<div class="modes" role="group" aria-label="${escape(this._name(room))} ${escape(text(this._hass, "mode"))}">${[
                          "auto",
                          "heat",
                          "cool",
                          "off",
                        ]
                          .filter((mode) => a.hvac_modes?.includes(mode))
                          .map((mode) => {
                            const label = text(
                              this._hass,
                              {
                                auto: "schedule",
                                heat: "manual",
                                cool: "cool",
                                off: "off",
                              }[mode],
                            );
                            const modeIcon = {
                              auto: "mdi:thermostat-auto",
                              heat: "mdi:fire",
                              cool: "mdi:snowflake",
                              off: "mdi:power",
                            }[mode];
                            return `<button class="mode ${mode === room.state ? "active" : ""}" data-action="mode" data-entity="${id}" data-mode="${mode}" aria-pressed="${mode === room.state}" aria-label="${label}" title="${label}" ${disabled || (mode === "auto" && !scheduled) ? "disabled" : ""}><ha-icon icon="${modeIcon}"></ha-icon></button>`;
                          })
                          .join("")}</div>`
                      : ""
                  }
          ${fallbackFeatures(options).includes("temperature") ? (ranged ? `<button data-entity="${id}" title="${escape(text(this._hass, "adjust_temperature_range"))}" aria-label="${escape(text(this._hass, "adjust_temperature_range"))}"><ha-icon icon="mdi:thermostat"></ha-icon></button>` : `<input type="number" data-entity="${id}" data-field="temperature" aria-label="${escape(this._name(room))} ${escape(text(this._hass, "target").toLowerCase())}" title="${escape(text(this._hass, "target"))} ${escape(unit)}" value="${typeof targetTemperature === "number" ? targetTemperature : ""}" min="${a.min_temp ?? 5}" max="${a.max_temp ?? 30}" step="${a.target_temp_step || 0.5}" ${disabled || room.state === "off" ? "disabled" : ""}>`) : ""}
          ${fallbackFeatures(options).includes("advance") ? `<button data-action="advance" data-entity="${id}" aria-pressed="${advanced}" aria-label="${escape(advanced ? advanceTitle : text(this._hass, "advance_schedule_for", { name: this._name(room) }))}" title="${escape(advanceTitle)}" ${disabled || !scheduleAdvancePreset(room) ? "disabled" : ""}><ha-icon icon="mdi:calendar-arrow-right"></ha-icon></button>` : ""}</div>`
                : ""
          }</div></section>`;
                    })
                    .join(
                      "",
                    )}</div>${grouped ? "</section>" : ""}${group.endsHub ? "</section>" : ""}`,
              )
              .join("")
      }</ha-card>`;
      this._updateDOM(markup);
      this._syncNativeFeatures();
      this._layoutHeaders();
    }
  }
  class WiserNextScheduleFeature extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = `:host{display:block;height:var(--feature-height,42px);min-width:0}ha-control-button{display:block;width:100%;height:100%;--control-button-border-radius:var(--feature-border-radius,12px);--control-button-background-color:var(--control-number-buttons-background-color,var(--disabled-color));--control-button-background-opacity:var(--control-number-buttons-background-opacity,.2);--disabled-text-color:var(--secondary-text-color);--mdc-icon-size:22px}
        ha-control-button[aria-pressed="true"] {
          --control-button-background-color:${MANUAL_OVERRIDE_COLOR};
          --control-button-background-opacity:1;
          color:#fff
        }`;
      this._button = document.createElement("ha-control-button");
      this._icon = document.createElement("ha-icon");
      this._icon.icon = "mdi:calendar-arrow-right";
      this._button.append(this._icon);
      this._button.addEventListener("click", (event) => {
        event.stopPropagation();
        const id =
          this._config?.entity ||
          this._context?.entity_id ||
          this._stateObj?.entity_id;
        const state = this._hass?.states[id];
        const preset = scheduleAdvancePreset(state);
        if (preset && !this._button.disabled)
          this._hass.callService("climate", "set_preset_mode", {
            entity_id: id,
            preset_mode: preset,
          });
      });
      this.shadowRoot.append(style, this._button);
    }
    static getStubConfig() {
      return { type: `custom:${NEXT_SCHEDULE_FEATURE}` };
    }
    setConfig(config) {
      this._config = { ...config };
      this._render();
    }
    set hass(value) {
      this._hass = value;
      this._render();
    }
    set context(value) {
      this._context = value;
      this._render();
    }
    set stateObj(value) {
      this._stateObj = value;
      this._render();
    }
    _render() {
      if (!this._hass || !this._config) return;
      const id =
        this._config.entity ||
        this._context?.entity_id ||
        this._stateObj?.entity_id;
      const state = this._hass.states[id];
      const advanced = isScheduleAdvanced(state);
      const enabled = Boolean(scheduleAdvancePreset(state));
      this._button.disabled = !enabled;
      this._button.ariaPressed = String(advanced);
      this._button.title = text(
        this._hass,
        advanced
          ? "cancel_schedule_advance"
          : enabled
            ? "advance_schedule"
            : "advance_unavailable",
      );
      this._button.ariaLabel = this._button.title;
    }
  }
  class WiserPassiveModeFeature extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = `
        :host {
          display: block;
          height: var(--feature-height, 42px);
          min-width: 0;
        }

        ha-control-button {
          display: block;
          width: 100%;
          height: 100%;
          --control-button-border-radius: var(--feature-border-radius, 12px);
          --control-button-background-color:
            var(--control-number-buttons-background-color, var(--disabled-color));
          --control-button-background-opacity:
            var(--control-number-buttons-background-opacity, 0.2);
          --disabled-text-color: var(--secondary-text-color);
          --mdc-icon-size: 22px;
        }

        ha-control-button[active] {
          --control-button-background-color:
            var(--state-climate-heat-color, var(--primary-color));
          --control-button-background-opacity: 1;
          color: var(--text-primary-color, #fff);
        }

        ha-control-button[muted-active] {
          --control-button-background-color:
            var(--state-climate-off-color, var(--state-inactive-color, var(--disabled-color)));
          --control-button-background-opacity: 1;
          color: var(--text-primary-color, #fff);
        }
      `;
      this._button = document.createElement("ha-control-button");
      this._icon = document.createElement("ha-icon");
      this._icon.icon = "mdi:thermostat-box";
      this._button.append(this._icon);
      this._button.addEventListener("click", (event) => {
        event.stopPropagation();
        const state = this._hass?.states[this._switchId];
        if (!state || this._button.disabled) return;
        const service = state.state === "on" ? "turn_off" : "turn_on";
        this._hass.callService("switch", service, {
          entity_id: this._switchId,
        });
      });
      this.shadowRoot.append(style, this._button);
    }

    static getStubConfig() {
      return { type: `custom:${PASSIVE_MODE_FEATURE}` };
    }

    setConfig(config) {
      this._config = { ...config };
      this._resolveSwitch();
    }
    set hass(value) {
      this._hass = value;
      this._resolveSwitch();
    }
    set context(value) {
      this._context = value;
      this._resolveSwitch();
    }
    set stateObj(value) {
      this._stateObj = value;
      this._resolveSwitch();
    }

    _climateId() {
      return (
        this._config?.entity ||
        this._context?.entity_id ||
        this._stateObj?.entity_id
      );
    }

    _resolveSwitch() {
      const id = this._climateId();
      if (!this._hass || !this._config || !id) {
        this._render();
        return;
      }
      const key = `${id}:${this._hass.connection ? "connection" : "hass"}`;
      if (key === this._resolvingFor) {
        this._render();
        return;
      }
      this._resolvingFor = key;
      this._switchId = undefined;
      this._render();

      entityRegistryEntries(this._hass)
        .then((entries) => {
          if (this._resolvingFor !== key) return;
          const climate = entries.find((entry) => entry.entity_id === id);
          const candidate =
            climate?.device_id &&
            entries.find((entry) => {
              if (
                entry.device_id !== climate.device_id ||
                entry.platform !== "wiser" ||
                !entry.entity_id.startsWith("switch.")
              )
                return false;
              const state = this._hass.states[entry.entity_id];
              const identity = [
                entry.translation_key,
                entry.original_name,
                entry.entity_id,
                state?.attributes?.friendly_name,
              ]
                .filter(Boolean)
                .join(" ");
              return (
                entry.translation_key === "passive_mode" ||
                /passive[ _-]?mode/i.test(identity)
              );
            });
          this._switchId = candidate?.entity_id;
          this._render();
        })
        .catch(() => {
          if (this._resolvingFor === key) {
            this._switchId = undefined;
            this._render();
          }
        });
    }

    _render() {
      if (!this._button) return;
      const state = this._hass?.states[this._switchId];
      const enabled = Boolean(
        state && !["unknown", "unavailable"].includes(state.state),
      );
      const active = enabled && state.state === "on";
      const climate = this._stateObj || this._hass?.states[this._climateId()];
      const mutedActive = active && climate?.state === "off";
      const highlighted = active && !mutedActive;
      this._button.disabled = !enabled;
      this._button.active = highlighted;
      this._button.mutedActive = mutedActive;
      if (highlighted) this._button.setAttribute?.("active", "");
      else this._button.removeAttribute?.("active");
      if (mutedActive) this._button.setAttribute?.("muted-active", "");
      else this._button.removeAttribute?.("muted-active");
      const status = text(
        this._hass,
        enabled ? (active ? "on" : "off") : "unavailable",
      );
      this._button.title = `${text(this._hass, "passive_mode")}: ${status}`;
      this._button.ariaLabel = this._button.title;
    }
  }
  if (!customElements.get(NEXT_SCHEDULE_FEATURE))
    customElements.define(NEXT_SCHEDULE_FEATURE, WiserNextScheduleFeature);
  if (!customElements.get(PASSIVE_MODE_FEATURE))
    customElements.define(PASSIVE_MODE_FEATURE, WiserPassiveModeFeature);
  window.customCardFeatures = window.customCardFeatures || [];
  if (
    !window.customCardFeatures.some(
      (feature) => feature.type === NEXT_SCHEDULE_FEATURE,
    )
  )
    window.customCardFeatures.push({
      type: NEXT_SCHEDULE_FEATURE,
      name: "Next schedule",
      configurable: false,
      isSupported: (hass, context) =>
        Boolean(
          context?.entity_id?.startsWith("climate.") &&
          hass.states[context.entity_id],
        ),
    });
  if (
    !window.customCardFeatures.some(
      (feature) => feature.type === PASSIVE_MODE_FEATURE,
    )
  )
    window.customCardFeatures.push({
      type: PASSIVE_MODE_FEATURE,
      name: "Passive mode",
      configurable: false,
      isSupported: (hass, context) => {
        const state = hass.states[context?.entity_id];
        return Boolean(
          state?.entity_id?.startsWith("climate.") &&
          Object.hasOwn(state.attributes, "is_passive"),
        );
      },
    });
  const updateFeatureTranslations = (hass) => {
    const names = {
      [NEXT_SCHEDULE_FEATURE]: "next_schedule",
      [PASSIVE_MODE_FEATURE]: "passive_mode",
    };
    for (const feature of window.customCardFeatures)
      if (names[feature.type]) feature.name = text(hass, names[feature.type]);
  };
  /* Editor source is included here by scripts/card-source.cjs. */
  __WISER_CARD_EDITOR__;
  if (!customElements.get("wiser-hot-water-presets-editor"))
    customElements.define(
      "wiser-hot-water-presets-editor",
      WiserHotWaterPresetsEditor,
    );
  if (!customElements.get("wiser-controls-card-editor"))
    customElements.define("wiser-controls-card-editor", WiserRoomsCardEditor);
  if (!customElements.get("wiser-rooms-card-editor"))
    customElements.define(
      "wiser-rooms-card-editor",
      class extends WiserRoomsCardEditor {},
    );
  if (!customElements.get("wiser-controls-card")) {
    customElements.define("wiser-controls-card", WiserRoomsCard);
    if (!customElements.get("wiser-rooms-card"))
      customElements.define(
        "wiser-rooms-card",
        class extends WiserRoomsCard {},
      );
    window.customCards = window.customCards || [];
    window.customCards.push({
      type: "wiser-controls-card",
      name: "Wiser Controls",
      description:
        "Heating, hot-water, shutter, light and appliance controls for Wiser devices.",
      documentationURL: "https://github.com/andyblac/wiser-controls-card/wiki",
      preview: true,
      getEntitySuggestion: (hass, entityId) =>
        isSuggestedEntity(hass?.states?.[entityId])
          ? {
              config: {
                type: "custom:wiser-controls-card",
                entities: [entityId],
              },
            }
          : null,
    });
  }
  void patchBoostPresetFeature();
  void patchHotWaterPresetFeature();
})();
