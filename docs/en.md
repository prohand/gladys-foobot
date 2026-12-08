# Foobot

Brings your [Foobot](https://foobot.io) air quality monitors into Gladys: PM2.5 fine particles, CO2, volatile organic compounds (VOC), temperature, humidity and the overall pollution index, with history, scenes and a dashboard widget.

Foobot has no local API: the monitor uploads a reading every 5 minutes to the Foobot cloud, and the integration reads it back from there. An Internet connection is required, and the service works in every country.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Foobot** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

1. Request a free API key on the [Foobot developer site](https://api.foobot.io/apidoc/index.html), with the email of your Foobot account. Foobot emails you the key (a long token).
2. In the **Configuration** tab of the integration, fill in:
   - **Foobot account email**: the email you sign in to the Foobot app with;
   - **API key**: the key you received;
   - **Refresh interval**: seconds between two reads of each monitor (600 by default, 10 minutes).
3. Save, then click **Test the connection**: the integration lists the monitors it found and the API calls left today.

**API quota.** A Foobot key is allowed **200 calls a day**. One monitor read every 10 minutes uses 144 of them. With two monitors or more, raise the interval (900 s for two, 1,800 s for four). When the quota is reached, the integration pauses for an hour instead of retrying, and the connection status says so. A refused key stops the reads until you fix the configuration.

## Usage

Open the **Discovery** tab of the integration and add your monitors. Each Foobot becomes a Gladys device with six sensors:

| Sensor            | Unit  | Notes                                                  |
| ----------------- | ----- | ------------------------------------------------------ |
| Air quality index | %     | Foobot's Global Pollution Index: the lower, the better |
| PM2.5             | µg/m³ | Fine particles                                         |
| CO2               | ppm   | Estimated CO2 (eCO2)                                   |
| VOC               | ppb   | Volatile organic compounds                             |
| Temperature       | °C    | Converted to Celsius when the account is set to °F     |
| Humidity          | %     | Relative humidity                                      |

The integration derives an **air quality level** from the index: **good** below 50 %, **moderate** from 50 to 99 %, **poor** from 100 %.

## Scenes and dashboards

**Scene triggers** (read from the periodic refresh):

- **Air quality changed**: the level of a Foobot changes (good, moderate, poor). Filter on a monitor and on the new level; the scene receives the new and previous level, the index, PM2.5, CO2 and VOC.
- **Foobot offline**: a monitor has sent no reading for 30 minutes (unplugged, Wi-Fi lost). The scene receives the date of the last reading.
- **Foobot back online**: a monitor that was offline sends readings again.

To react to a threshold (CO2 above 1,000 ppm, humidity below 30 %…), use the standard Gladys "device value" trigger on the sensor.

**Scene action**: **Read a Foobot now** fetches the last reading of a monitor (one API call) and hands its values to the next actions: online, level, index, PM2.5, CO2, VOC, temperature and humidity.

**Dashboard widget**: **Foobot air quality** shows the pollution index as a gauge, the five sensors, the air quality level, the age of the last reading, the API calls left today and a **Refresh** button. Choose the monitor in the widget settings (empty: the first one of the account).

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-foobot/issues).
