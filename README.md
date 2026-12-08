# Foobot

Foobot air quality monitor: PM2.5, CO2, VOC, temperature, humidity and overall index, read from the Foobot cloud.

_Capteur de qualité d’air Foobot pour Gladys Assistant : PM2,5, CO2, COV, température, humidité et indice global._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-foobot/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Foobot** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-foobot · Open in a codespace: https://codespaces.new/prohand/gladys-foobot

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-foobot:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
