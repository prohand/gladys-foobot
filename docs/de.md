# Foobot

Bringt Ihre [Foobot](https://foobot.io)-Luftqualitätsmonitore in Gladys: Feinstaub PM2,5, CO2, flüchtige organische Verbindungen (VOC), Temperatur, Luftfeuchte und den Gesamtbelastungsindex, mit Verlauf, Szenen und einem Dashboard-Widget.

Foobot hat keine lokale API: Das Gerät lädt alle 5 Minuten eine Messung in die Foobot-Cloud hoch, und die Integration liest sie dort aus. Eine Internetverbindung ist nötig, der Dienst funktioniert in allen Ländern.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Foobot** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Fordern Sie auf der [Foobot-Entwicklerseite](https://api.foobot.io/apidoc/index.html) mit der E-Mail Ihres Foobot-Kontos einen kostenlosen API-Schlüssel an. Foobot schickt Ihnen den Schlüssel per E-Mail (ein langes Token).
2. Füllen Sie im Tab **Konfiguration** der Integration aus:
   - **E-Mail des Foobot-Kontos**: die E-Mail, mit der Sie sich in der Foobot-App anmelden;
   - **API-Schlüssel**: der erhaltene Schlüssel;
   - **Abfrageintervall**: Sekunden zwischen zwei Abfragen jedes Geräts (Standard 600, also 10 Minuten).
3. Speichern Sie und klicken Sie auf **Verbindung testen**: Die Integration listet die gefundenen Geräte und die heute verbleibenden API-Aufrufe.

**API-Kontingent.** Ein Foobot-Schlüssel erlaubt **200 Aufrufe pro Tag**. Ein Gerät, das alle 10 Minuten abgefragt wird, verbraucht 144 davon. Ab zwei Geräten erhöhen Sie das Intervall (900 s für zwei, 1.800 s für vier). Ist das Kontingent erreicht, pausiert die Integration eine Stunde statt es erneut zu versuchen, und der Verbindungsstatus zeigt es an. Ein abgelehnter Schlüssel stoppt die Abfragen, bis Sie die Konfiguration korrigieren.

## Verwendung

Öffnen Sie den Tab **Entdeckung** der Integration und fügen Sie Ihre Geräte hinzu. Jeder Foobot wird ein Gladys-Gerät mit sechs Sensoren:

| Sensor          | Einheit | Hinweise                                                      |
| --------------- | ------- | ------------------------------------------------------------- |
| Belastungsindex | %       | Global Pollution Index von Foobot: je niedriger, desto besser |
| PM2,5           | µg/m³   | Feinstaub                                                     |
| CO2             | ppm     | Geschätztes CO2 (eCO2)                                        |
| VOC             | ppb     | Flüchtige organische Verbindungen                             |
| Temperatur      | °C      | In Celsius umgerechnet, wenn das Konto auf °F steht           |
| Luftfeuchte     | %       | Relative Luftfeuchte                                          |

Aus dem Index leitet die Integration eine **Luftqualitätsstufe** ab: **gut** unter 50 %, **mäßig** von 50 bis 99 %, **schlecht** ab 100 %.

## Szenen und Dashboards

**Szenen-Auslöser** (bei der regelmäßigen Abfrage gelesen):

- **Luftqualität geändert**: Die Stufe eines Foobot ändert sich (gut, mäßig, schlecht). Filtern Sie nach Gerät und neuer Stufe; die Szene erhält neue und vorherige Stufe, Index, PM2,5, CO2 und VOC.
- **Foobot offline**: Ein Gerät hat seit 30 Minuten keine Messung gesendet (ausgesteckt, WLAN weg). Die Szene erhält das Datum der letzten Messung.
- **Foobot wieder online**: Ein Gerät, das offline war, sendet wieder Messungen.

Um auf einen Schwellenwert zu reagieren (CO2 über 1.000 ppm, Luftfeuchte unter 30 %…), nutzen Sie den Standard-Auslöser „Gerätewert“ von Gladys auf dem Sensor.

**Szenen-Aktion**: **Foobot jetzt abfragen** holt die letzte Messung eines Geräts (ein API-Aufruf) und gibt die Werte an die nächsten Aktionen weiter: online, Stufe, Index, PM2,5, CO2, VOC, Temperatur und Luftfeuchte.

**Dashboard-Widget**: **Foobot-Luftqualität** zeigt den Belastungsindex als Anzeige, die fünf Sensoren, die Luftqualitätsstufe, das Alter der letzten Messung, die verbleibenden API-Aufrufe und eine Taste **Aktualisieren**. Wählen Sie das Gerät in den Widget-Einstellungen (leer: das erste des Kontos).

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-foobot/issues).
