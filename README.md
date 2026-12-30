# Wiser Controls Card

A compact Home Assistant dashboard card for Wiser heating, OpenTherm hot water,
shutters, lights, dimmers and smart plugs. It automatically discovers supported
Wiser entities and provides room controls, schedule information and
device-specific bulk actions.

## Features

- Heating modes, target temperatures, schedules, boosts and overrides
- A calendar button that starts or cancels an active schedule advance on supported Wiser heating rooms
- Wiser stored-hot-water modes, temperature range, schedules and boosts
- OpenTherm hot-water modes, target temperature, schedules and presets
- Shutter open, stop, close and position controls
- Per-shutter seasonal comfort details in the Controls panel’s States tab, including reference room, target positions and manual override end time in Home Assistant’s timezone
- Light, dimmer and smart-plug controls
- Separate sections and bulk actions for each selected device type
- Visual editor with per-device or per-type Master configuration
- Native Home Assistant Tile features, interactions, icons and state displays
- Multiple Wiser hub support
- External temperature feedback indicator with a link to temperature and delta history
- Danish, Dutch, English, Finnish, French, German, Hungarian, Norwegian Bokmål, Portuguese, Spanish and Swedish localisation

## Quick start

Install or update the [Wiser Home](https://github.com/asantaga/wiserHomeAssistantPlatform) integration to get the card and sidebar panel.
Add **Wiser Controls** from the dashboard card picker, or open Controls from the
Wiser sidebar.

For a Manual card, use:

```yaml
type: custom:wiser-controls-card
```

The card discovers supported entities automatically. Use the visual editor to
select hubs and device types, choose the number of devices per row, hide or
reorder devices and configure content, interactions and features. For heating
tiles, choose the visible temperatures separately from which temperature gets
emphasis when both are shown.

With Wiser Home 2027.01.0, the calendar button highlights an active schedule
advance. Select it again to cancel the advance and resume the schedule. The
Controls panel also shows battery replacement information when Battery Notes
provides it for the selected device.

Rooms with an assigned external temperature feedback sensor show a small
native Home Assistant thermometer badge on their main icon. Select it to open
Home Assistant History with the Wiser climate, external sensor and room
temperature delta sensor selected.
The delta is **external temperature minus Wiser temperature**. A warning colour
indicates an unavailable or stale external reading; recorded history remains
accessible. This requires the integration's external temperature feedback
metadata. Older integrations and rooms with external actuator assignments alone
do not show the badge. Missing delta entities are omitted from the history link.

Existing `custom:wiser-rooms-card` configurations continue to load. Opening and
saving one in the visual editor migrates it to `custom:wiser-controls-card` and
renames the generic configuration keys:

- `room_columns` → `device_columns`
- `mobile_room_columns` → `mobile_device_columns`
- `room_types` → `device_types`
- `room_order` → `device_order`
- `room_configuration` → `device_configuration`
- `room_options` → `device_options`

For YAML dashboards, change the card `type` manually; the legacy configuration
keys are accepted and normalized by the card.

For YAML-managed resources, register the following URL as a JavaScript module:

```text
/wiser/wiser-controls-card.js
```

## Documentation

For the source-file layout and local build workflow, see [DEVELOPMENT.md](DEVELOPMENT.md).

Full installation, configuration and feature documentation is available in the
[Wiser Controls Card wiki](https://github.com/andyblac/wiser-controls-card/wiki).

- [Installation](https://github.com/andyblac/wiser-controls-card/wiki/Installation)
- [Visual editor](https://github.com/andyblac/wiser-controls-card/wiki/Visual-Editor)
- [Supported devices](https://github.com/andyblac/wiser-controls-card/wiki/Supported-Devices)
- [Features](https://github.com/andyblac/wiser-controls-card/wiki/Features)
- [YAML configuration](https://github.com/andyblac/wiser-controls-card/wiki/YAML-Configuration)
- [Troubleshooting](https://github.com/andyblac/wiser-controls-card/wiki/Troubleshooting)
- [Development and releases](https://github.com/andyblac/wiser-controls-card/wiki/Development-and-Releases)

## Support

[Report an issue](https://github.com/andyblac/wiser-controls-card/issues) and include
the card version, Home Assistant version, relevant YAML and any browser-console
error.

## License

[MIT](LICENSE)

Wiser Home provides the shared device image catalogue. Under **UI options**, **Pre-cache resource images** is disabled by default, so artwork loads only when needed. Enable it on an active Wiser hub to download shared artwork in advance, then reload the browser. Cards use identical image URLs so the browser can reuse cached downloads.

## Build commands

Builds format source files with Prettier locally. CI checks formatting before bundling.

Use Node.js 22 or newer and install the dependencies with `npm ci`. Then run the shared build commands.

```sh
node scripts/build.mjs --dev
node scripts/build.mjs --release
```

These commands are shared by all Wiser cards and panels. The dev command advances
the development version; the release command prepares its final release version.
The existing `npm run build:dev` and `npm run build:release` aliases also work.
