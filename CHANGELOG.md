# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-08

### Added

- First version of the Foobot integration, created from the Gladys JavaScript template.
- Foobot monitors read from the Foobot cloud (API key + account email): overall pollution index, PM2.5, CO2, VOC, temperature (converted to Celsius) and humidity, one Gladys device per monitor.
- Refresh interval of 10 minutes by default, kept within the 200 calls/day API quota; the reads pause for an hour when the quota is reached and stop on a refused key until the configuration changes.
- "Test the connection" button listing the monitors found and the API calls left today.
- Scene triggers "Air quality changed", "Foobot offline" and "Foobot back online".
- Scene action "Read a Foobot now", returning the current values to the scene.
- "Foobot air quality" dashboard widget: index gauge, live sensor tiles, level, last reading, API calls left and a refresh button.
- Documentation in English, French, German and Spanish, and a cover image.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).

### Removed

- Template demo devices, the Open-Meteo weather example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/prohand/gladys-foobot/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-foobot/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-foobot/releases/tag/v1.1.0
