const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync } = require("node:fs");
const { resolve } = require("node:path");
const vm = require("node:vm");
const directory = resolve(__dirname, "../src/localize/languages");
const languages = Object.fromEntries(
  readdirSync(directory).map((file) => [
    file.slice(0, -5),
    JSON.parse(readFileSync(resolve(directory, file), "utf8")),
  ]),
);
const context = vm.createContext({ window: {} });
vm.runInContext(
  readFileSync(
    resolve(__dirname, "../src/localize/localize.js"),
    "utf8",
  ).replace("__WISER_ROOMS_TRANSLATIONS__", JSON.stringify(languages)),
  context,
);
const { attributeLabel, attributeValue } = context.window.WiserRoomsLocalize;

test("Overview and Devices subtitles resolve in every supported language", () => {
  const { localize } = context.window.WiserRoomsLocalize;
  for (const language of Object.keys(languages)) {
    for (const key of ["panel_overview_subtitle", "panel_devices_subtitle"]) {
      const text = localize({ language }, key);
      assert.ok(text && text !== key, `${language}: ${key}`);
    }
  }
  assert.equal(
    localize({ language: "en-GB" }, "panel_overview_subtitle"),
    "Control your Wiser system at a glance.",
  );
});

test("panels delegate attribute labels and values to HA including explicit merged values", () => {
  const state = {
    entity_id: "cover.living",
    state: "closed",
    attributes: { is_closed: true },
  };
  const calls = [];
  const hass = {
    formatEntityAttributeName: (source, key) => {
      calls.push([source, key]);
      return "Native HA label";
    },
    formatEntityAttributeValue: (source, key, value) => {
      calls.push([source, key, value]);
      return "Native HA value";
    },
  };
  assert.equal(attributeLabel(hass, "is_closed", state), "Native HA label");
  assert.equal(
    attributeValue(hass, false, "is_closed", state),
    "Native HA value",
  );
  assert.equal(calls[0][0], state);
  assert.equal(calls[1][0], state);
  assert.equal(calls[1][2], false);
});

test("panel catalogues contain no duplicated entity attribute translations", () => {
  for (const [language, catalogue] of Object.entries(languages)) {
    for (const key of Object.keys(catalogue)) {
      assert.ok(
        !key.startsWith("attribute_") && !key.startsWith("value_"),
        `${language}: ${key}`,
      );
      if (key.startsWith("panel_comfort_")) {
        assert.ok(
          ["panel_comfort_unassigned", "panel_comfort_room_id"].includes(key),
          `${language}: ${key}`,
        );
      }
    }
  }
});

test("unavailable sources use native HA entity state formatting", () => {
  const state = {
    entity_id: "switch.comfort",
    state: "unavailable",
    attributes: {},
  };
  const hass = {
    formatEntityState: (source) => {
      assert.equal(source, state);
      return "Native unavailable";
    },
    formatEntityAttributeValue: () => {
      throw Error("Unavailable source must not expose stale values");
    },
  };
  assert.equal(
    attributeValue(hass, true, "respect_seasonal_comfort", state),
    "Native unavailable",
  );
});

test("without HA formatters the panel preserves data instead of guessing translated enums", () => {
  const state = { entity_id: "cover.living", state: "closed", attributes: {} };
  assert.equal(
    attributeValue({}, "from_seasonal_comfort", "control_source", state),
    "from_seasonal_comfort",
  );
  assert.equal(attributeValue({}, "Normal", "schedule_name", state), "Normal");
});

test("API mirror positions and state use actual native HA translation definitions", () => {
  const state = {
    entity_id: "cover.living",
    state: "closed",
    attributes: { current_position: 0 },
  };
  const calls = [];
  const hass = {
    localize: (key) =>
      key === "ui.components.state-content-picker.state"
        ? "Native state label"
        : "",
    formatEntityState: (source) => {
      assert.equal(source, state);
      return "Native closed";
    },
    formatEntityAttributeName: (source, key) => {
      assert.equal(source, state);
      calls.push(key);
      return "Native position";
    },
    formatEntityAttributeValue: (source, key, value) => {
      assert.equal(source, state);
      calls.push(key);
      return `Native ${value}`;
    },
  };
  assert.equal(
    attributeLabel(hass, "current_state", state),
    "Native state label",
  );
  assert.equal(
    attributeValue(hass, "Closed", "current_state", state),
    "Native closed",
  );
  assert.equal(attributeLabel(hass, "current_lift", state), "Native position");
  assert.equal(attributeValue(hass, 0, "current_lift", state), "Native 0");
  assert.deepEqual(calls, ["current_position", "current_position"]);
});

test("HA-owned UI keys never have duplicate catalogue entries", () => {
  const source = readFileSync(
    resolve(__dirname, "../src/localize/localize.js"),
    "utf8",
  );
  const block = source.split("const nativeKeys = {")[1].split("\n  };")[0];
  const nativeKeys = [...block.matchAll(/^\s*(\w+):/gm)].map(
    (match) => match[1],
  );
  assert.equal(
    new Set(nativeKeys).size,
    nativeKeys.length,
    "Duplicate native translation aliases",
  );
  for (const [language, catalogue] of Object.entries(languages)) {
    assert.deepEqual(
      nativeKeys.filter((key) => Object.hasOwn(catalogue, key)),
      [],
      language,
    );
  }
});

test("default names reuse HA catalogues while explicit names and unsupported placeholders are preserved", () => {
  const { entityLabel } = context.window.WiserRoomsLocalize;
  const state = {
    entity_id: "sensor.battery",
    state: "90",
    attributes: { device_class: "battery" },
  };
  const entry = {
    entity_id: state.entity_id,
    platform: "wiser",
    original_name: "Battery",
    name: null,
  };
  const hass = {
    localize: (key) =>
      ({
        "component.sensor.entity_component.battery.name": "Batterie",
        "component.wiser.entity.sensor.heating_demand.name":
          "Demande de chauffage",
        "component.wiser.entity.sensor.heating_demand_channel.name":
          "Demande de chauffage du canal {channel}",
      })[key] || "",
  };
  assert.equal(entityLabel(hass, state, entry), "Batterie");
  assert.equal(
    entityLabel(hass, state, { ...entry, translation_key: "battery" }),
    "Batterie",
  );
  assert.equal(
    entityLabel(hass, state, { ...entry, translation_key: "heating_demand" }),
    "Demande de chauffage",
  );
  assert.equal(
    entityLabel(hass, state, { ...entry, name: "My battery" }),
    "My battery",
  );
  assert.equal(
    entityLabel(hass, state, {
      ...entry,
      translation_key: "heating_demand_channel",
    }),
    undefined,
  );
  assert.equal(
    entityLabel(hass, state, { ...entry, platform: "other" }),
    undefined,
  );
  assert.equal(
    entityLabel(hass, state, { platform: "wiser", name: "Battery" }),
    undefined,
  );
});

test("next-change day displays a localized weekday while other dates retain HA formatting", () => {
  const state = { entity_id: "climate.lounge", state: "heat", attributes: {} };
  const hass = {
    locale: { language: "fr", time_zone: "Pacific/Honolulu" },
    formatEntityAttributeValue: () => "HA formatted date",
  };
  assert.equal(
    attributeValue(hass, "2026-12-06", "next_day_change", state),
    "dimanche",
  );
  assert.equal(
    attributeValue(
      {
        ...hass,
        locale: { language: "en-GB", time_zone: "Pacific/Kiritimati" },
      },
      "2026-12-06",
      "next_day_change",
      state,
    ),
    "Sunday",
  );
  assert.equal(
    attributeValue(hass, "2026-12-07", "next_day_change", state),
    "lundi",
  );
  assert.equal(
    attributeValue(
      hass,
      "2026-12-06T18:00:00",
      "next_schedule_datetime",
      state,
    ),
    "HA formatted date",
  );
  assert.equal(
    attributeValue(hass, null, "next_day_change", state),
    "HA formatted date",
  );
  assert.equal(
    attributeValue(hass, "invalid", "next_day_change", state),
    "HA formatted date",
  );
});

test("dynamic HA entity names never format without their required placeholders", () => {
  const entityName = context.window.WiserRoomsLocalize.entityLabel;
  for (const [domain, key, template, original] of [
    [
      "sensor",
      "heating_demand_channel",
      "Demande de chauffage canal {channel}",
      "Heating demand channel 4",
    ],
    ["button", "moment", "Moment : {name}", "Moment: Evening"],
    [
      "switch",
      "sensor_interacts_with_room_climate",
      "{sensor} interagit avec le climat",
      "Sensor interacts with room climate",
    ],
  ]) {
    const translationKey = `component.wiser.entity.${domain}.${key}.name`;
    const entity = {
      entity_id: `${domain}.example`,
      state: "off",
      attributes: {},
    };
    const entry = {
      platform: "wiser",
      translation_key: key,
      original_name: original,
      name: null,
    };
    let calls = 0;
    const hass = {
      localize: (requested, values) => {
        if (requested !== translationKey) return "";
        calls++;
        return template.replace(/\{(\w+)\}/g, (_, placeholder) => {
          assert.ok(
            values && Object.hasOwn(values, placeholder),
            `Missing ${placeholder} for ${key}`,
          );
          return values[placeholder];
        });
      },
    };
    assert.equal(entityName(hass, entity, entry), undefined);
    assert.equal(calls, 1);
    entry.name = "My custom name";
    assert.equal(entityName(hass, entity, entry), "My custom name");
    assert.equal(calls, 1);
  }
});

test("action errors use native HA metadata in every language and keep English diagnostics", async () => {
  const { errorMessage } = context.window.WiserRoomsLocalize;
  for (const language of Object.keys(languages)) {
    const error = {
      message: "English hub diagnostic",
      translation_domain: "select",
      translation_key: "not_valid_option",
      translation_placeholders: { option: "invalid" },
    };
    const hass = {
      language,
      loadBackendTranslation: async (category, domains) => {
        assert.equal(category, "exceptions");
        assert.deepEqual(Array.from(domains), ["select"]);
        return (key, values) => {
          assert.equal(
            key,
            "component.select.exceptions.not_valid_option.message",
          );
          assert.equal(values.option, "invalid");
          return `${language}: native option error`;
        };
      },
    };
    assert.equal(
      await errorMessage(hass, error, "select.select_option"),
      `${language}: native option error`,
    );
    assert.equal(error.message, "English hub diagnostic");
  }
  assert.equal(
    await errorMessage(
      {
        localize: (key, values) => {
          assert.equal(key, "ui.notification_toast.action_failed");
          assert.equal(values.service, "light.turn_on");
          return "Native action failure";
        },
      },
      {},
      "light.turn_on",
    ),
    "Native action failure",
  );
});

test("tab scrolling accessibility labels use native Previous and Next in every language", () => {
  for (const language of Object.keys(languages)) {
    const hass = { language, localize: (key) => `${language}: ${key}` };
    assert.equal(
      context.window.WiserRoomsLocalize.localize(hass, "previous"),
      `${language}: ui.common.previous`,
    );
    assert.equal(
      context.window.WiserRoomsLocalize.localize(hass, "next"),
      `${language}: ui.common.next`,
    );
  }
});

test("retry labels use a native key available in HA 2026.7 and minute labels have no catalogue copies", () => {
  const { localize } = context.window.WiserRoomsLocalize;
  for (const [language, catalogue] of Object.entries(languages)) {
    assert.ok(!Object.hasOwn(catalogue, "minutes_short"));
    assert.ok(!Object.hasOwn(catalogue, "panel_retry"));
    const hass = {
      locale: { language },
      localize: (key) => {
        assert.equal(key, "ui.panel.app.retry");
        return `${language}: native retry`;
      },
    };
    assert.equal(localize(hass, "panel_retry"), `${language}: native retry`);
  }
});

test("Press, State and confirmation labels use HA 2026.7 native keys in every language", () => {
  const { localize } = context.window.WiserRoomsLocalize;
  const keys = {
    press: "ui.card.button.press",
    state: "ui.components.state-content-picker.state",
    confirm_action: "ui.dialogs.generic.default_confirmation_title",
  };
  const source = { entity_id: "cover.room", state: "closed", attributes: {} };
  for (const [language, catalogue] of Object.entries(languages)) {
    const hass = {
      locale: { language },
      localize: (key) => {
        assert.ok(Object.values(keys).includes(key));
        return `${language}: ${key}`;
      },
    };
    for (const [name, key] of Object.entries(keys)) {
      assert.ok(!Object.hasOwn(catalogue, name));
      assert.equal(localize(hass, name), `${language}: ${key}`);
    }
    assert.equal(
      attributeLabel(hass, "current_state", source),
      `${language}: ${keys.state}`,
    );
  }
});

test("details, States tab and serial labels use native resources in every language", () => {
  const keys = {
    details: "ui.panel.lovelace.editor.action-editor.actions.more-info",
    panel_detail_states: "ui.panel.config.tools.tabs.states.title",
    panel_device_serial:
      "component.wiser.entity.sensor.signal.state_attributes.serial_number.name",
  };
  const { localize } = context.window.WiserRoomsLocalize;
  for (const [language, catalogue] of Object.entries(languages)) {
    for (const [key, nativeKey] of Object.entries(keys)) {
      assert.ok(!Object.hasOwn(catalogue, key));
      assert.equal(
        localize(
          {
            locale: { language },
            localize: (requested) => {
              return requested === nativeKey ? `${language}: native label` : "";
            },
          },
          key,
        ),
        `${language}: native label`,
      );
    }
  }
});

test("cold native resources are shared across Controls hosts and resolved from loaded callbacks in every language", async () => {
  const { ensureTranslations, withTranslations, localize } =
    context.window.WiserRoomsLocalize;
  for (const language of Object.keys(languages)) {
    for (const key of ["30_minutes", "1_hour", "2_hours", "3_hours"])
      assert.ok(!Object.hasOwn(languages[language], key));
    const values = {
      "ui.panel.config.devices.entities.control": `${language}: cold Controls`,
      "ui.panel.lovelace.editor.card.generic.manual": `${language}: cold Manual`,
      "component.climate.entity_component._.state.heat": `${language}: cold Heating`,
      "component.wiser.entity.sensor.signal.state_attributes.serial_number.name": `${language}: cold serial`,
    };
    const calls = [];
    const hass = {
      connection: {},
      locale: { language },
      localize: (key) =>
        key === "ui.sidebar.sidebar_toggle"
          ? `${language}: native sidebar`
          : "",
      loadFragmentTranslation: async (fragment) => {
        calls.push(["fragment", fragment]);
        return (key) =>
          key.startsWith(`ui.panel.${fragment}.`) ? values[key] : undefined;
      },
      loadBackendTranslation: async (category, domains) => {
        calls.push([category, ...domains]);
        return (key) =>
          key.startsWith("component.") ? values[key] : undefined;
      },
    };
    assert.equal(localize(hass, "panel_title"), "");
    assert.ok(!Object.hasOwn(languages[language], "panel_menu"));
    assert.equal(localize(hass, "panel_menu"), `${language}: native sidebar`);
    const first = ensureTranslations(hass);
    assert.equal(ensureTranslations({ ...hass }), first);
    await first;
    const updated = withTranslations(hass);
    assert.equal(
      localize(updated, "panel_menu"),
      `${language}: native sidebar`,
    );
    assert.equal(
      localize(updated, "panel_title"),
      `${language}: cold Controls`,
    );
    assert.equal(
      updated.localize("ui.panel.lovelace.editor.card.generic.manual"),
      `${language}: cold Manual`,
    );
    assert.equal(localize(updated, "heating"), `${language}: cold Heating`);
    assert.equal(
      localize(updated, "panel_device_serial"),
      `${language}: cold serial`,
    );
    assert.equal(ensureTranslations(updated), first);
    assert.equal(calls.length, 4);
    assert.deepEqual(
      calls
        .filter((call) => call[0] === "fragment")
        .map((call) => call[1])
        .sort(),
      ["config", "lovelace"],
    );
  }
  const preview = {
    locale: { language: "fr" },
    localize: () => "",
    loadFragmentTranslation: async () => () => "Native preview",
  };
  const pending = ensureTranslations(preview);
  await pending;
  assert.equal(
    ensureTranslations(withTranslations(preview)),
    pending,
    "Preview contexts without a connection also share their original request.",
  );
});

test("Controls translation loading retries failures, preserves English diagnostics and isolates language changes", async () => {
  const { ensureTranslations, localize } = context.window.WiserRoomsLocalize;
  const diagnostics = [],
    previousConsole = context.console;
  context.console = { error: (...args) => diagnostics.push(args) };
  try {
    let fail = true;
    const original = new Error("English translation loading diagnostic");
    const hass = {
      connection: {},
      locale: { language: "fr" },
      localize: () => "",
      loadFragmentTranslation: async () => {
        if (fail) throw original;
        return () => "FR native label";
      },
    };
    await ensureTranslations(hass);
    assert.equal(diagnostics.at(-1).at(-1), original);
    assert.equal(original.message, "English translation loading diagnostic");
    fail = false;
    await ensureTranslations(hass);
    assert.equal(localize(hass, "panel_title"), "FR native label");
    const finishes = [];
    const old = {
      connection: {},
      locale: { language: "fr" },
      localize: () => "",
      loadFragmentTranslation: () =>
        new Promise((resolve) => finishes.push(resolve)),
    };
    const pending = ensureTranslations(old);
    await Promise.resolve();
    const current = {
      ...old,
      locale: { language: "de" },
      loadFragmentTranslation: async () => () => "DE native label",
    };
    await ensureTranslations(current);
    finishes.forEach((resolve) => resolve(() => "FR stale label"));
    await pending;
    assert.equal(localize(current, "panel_title"), "DE native label");
  } finally {
    context.console = previousConsole;
  }
});

test("copied Controls contexts use the current profile language before and after native loading in all languages", async () => {
  const { ensureTranslations, withTranslations, localize } =
    context.window.WiserRoomsLocalize;
  let hass = {
    connection: {},
    locale: { language: "en-US" },
    localize: () => "",
  };
  const key = "ui.panel.config.devices.entities.control";
  for (const language of Object.keys(languages)) {
    let loads = 0;
    hass = {
      ...hass,
      locale: { language },
      loadFragmentTranslation: async (fragment) => {
        loads++;
        return (requested) =>
          requested === key ? `${language}: native Controls` : undefined;
      },
    };
    assert.equal(localize(hass, "panel_title"), "");
    const request = ensureTranslations(hass);
    await request;
    hass = withTranslations(hass);
    assert.equal(localize(hass, "panel_title"), `${language}: native Controls`);
    assert.equal(hass.localize(key), `${language}: native Controls`);
    assert.equal(ensureTranslations({ ...hass, states: {} }), request);
    assert.equal(loads, 2);
  }
});

test("visibility tooltips reuse HA labels without catalogue copies in every language", () => {
  const { localize } = context.window.WiserRoomsLocalize;
  const keys = {
    show: "ui.common.show",
    hide: "ui.common.hide",
    hidden: "ui.panel.config.entities.picker.status.hidden",
  };
  for (const [language, catalogue] of Object.entries(languages)) {
    for (const [key, native] of Object.entries(keys)) {
      assert.equal(Object.hasOwn(catalogue, key), false);
      assert.equal(
        localize(
          {
            locale: { language },
            localize: (requested) =>
              requested === native
                ? `${language}: native visibility`
                : undefined,
          },
          key,
        ),
        `${language}: native visibility`,
      );
    }
    const english = languages["en-US"];
    for (const key of ["editor_move_device_left", "editor_move_device_right"]) {
      const label = localize({ locale: { language } }, key);
      assert.ok(label && label !== key);
      if (!language.startsWith("en")) assert.notEqual(label, english[key]);
    }
  }
});

// HA moved Developer tools translations under Settings → Tools.
test("States tab supports current and legacy HA keys after a cold translation load", async () => {
  const { localize, ensureTranslations } = context.window.WiserRoomsLocalize;
  for (const language of Object.keys(languages)) {
    for (const path of ["tools", "developer-tools"]) {
      const key = `ui.panel.config.${path}.tabs.states.title`;
      const label = `${language}: States (${path})`;
      const hass = {
        connection: {},
        locale: { language },
        localize: () => "",
        loadFragmentTranslation: async (fragment) => (requested) =>
          fragment === "config" && requested === key ? label : "",
      };
      assert.equal(localize(hass, "panel_detail_states"), "");
      await ensureTranslations(hass);
      assert.equal(localize(hass, "panel_detail_states"), label);
    }
    const hass = {
      locale: { language },
      localize: (key) =>
        ({
          "ui.panel.config.tools.tabs.states.title": "Current States",
          "ui.panel.config.developer-tools.tabs.states.title": "Legacy States",
        })[key] || "",
    };
    assert.equal(localize(hass, "panel_detail_states"), "Current States");
  }
});
