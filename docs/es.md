# Foobot

Lleva sus monitores de calidad del aire [Foobot](https://foobot.io) a Gladys: partículas finas PM2,5, CO2, compuestos orgánicos volátiles (COV), temperatura, humedad y el índice global de contaminación, con historial, escenas y un widget para el panel.

Foobot no tiene API local: el monitor sube una lectura cada 5 minutos a la nube de Foobot, y la integración la lee desde allí. Se necesita conexión a Internet, y el servicio funciona en todos los países.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Foobot** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Solicite una clave de API gratuita en el [sitio para desarrolladores de Foobot](https://api.foobot.io/apidoc/index.html), con el correo de su cuenta Foobot. Foobot le envía la clave por correo (un token largo).
2. En la pestaña **Configuración** de la integración, rellene:
   - **Correo de la cuenta Foobot**: el correo con el que inicia sesión en la aplicación Foobot;
   - **Clave de API**: la clave recibida;
   - **Intervalo de actualización**: segundos entre dos lecturas de cada monitor (600 por defecto, es decir 10 minutos).
3. Guarde y haga clic en **Probar la conexión**: la integración lista los monitores encontrados y las llamadas a la API que quedan hoy.

**Cuota de la API.** Una clave de Foobot permite **200 llamadas al día**. Un monitor leído cada 10 minutos usa 144. Con dos monitores o más, aumente el intervalo (900 s para dos, 1.800 s para cuatro). Cuando se alcanza la cuota, la integración hace una pausa de una hora en lugar de reintentar, y el estado de conexión lo indica. Una clave rechazada detiene las lecturas hasta que corrija la configuración.

## Uso

Abra la pestaña **Descubrimiento** de la integración y añada sus monitores. Cada Foobot se convierte en un dispositivo de Gladys con seis sensores:

| Sensor                  | Unidad | Notas                                                    |
| ----------------------- | ------ | -------------------------------------------------------- |
| Índice de contaminación | %      | Global Pollution Index de Foobot: cuanto más bajo, mejor |
| PM2,5                   | µg/m³  | Partículas finas                                         |
| CO2                     | ppm    | CO2 estimado (eCO2)                                      |
| COV                     | ppb    | Compuestos orgánicos volátiles                           |
| Temperatura             | °C     | Convertida a Celsius si la cuenta está en °F             |
| Humedad                 | %      | Humedad relativa                                         |

La integración deduce del índice un **nivel de calidad del aire**: **buena** por debajo del 50 %, **moderada** del 50 al 99 %, **mala** a partir del 100 %.

## Escenas y paneles

**Disparadores de escena** (leídos en la actualización periódica):

- **Calidad del aire cambiada**: el nivel de un Foobot cambia (buena, moderada, mala). Filtre por monitor y por nuevo nivel; la escena recibe el nivel nuevo y el anterior, el índice, PM2,5, CO2 y COV.
- **Foobot sin conexión**: un monitor no ha enviado lecturas en 30 minutos (desenchufado, sin Wi-Fi). La escena recibe la fecha de la última lectura.
- **Foobot de nuevo en línea**: un monitor que estaba sin conexión vuelve a enviar lecturas.

Para reaccionar a un umbral (CO2 por encima de 1.000 ppm, humedad por debajo del 30 %…), use el disparador estándar de Gladys «valor de un dispositivo» sobre el sensor.

**Acción de escena**: **Leer un Foobot ahora** obtiene la última lectura de un monitor (una llamada a la API) y pasa sus valores a las siguientes acciones: en línea, nivel, índice, PM2,5, CO2, COV, temperatura y humedad.

**Widget del panel**: **Calidad del aire Foobot** muestra el índice de contaminación como indicador, los cinco sensores, el nivel de calidad del aire, la antigüedad de la última lectura, las llamadas a la API restantes y un botón **Actualizar**. Elija el monitor en los ajustes del widget (vacío: el primero de la cuenta).

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-foobot/issues).
