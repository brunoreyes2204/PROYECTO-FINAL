# Monitor de bomba de agua

Proyecto final de **Desarrollo Web Server Side Rendering (DWSSR)**.

Sistema web que monitorea en tiempo real una bomba de agua pequeña y detecta
comportamientos anómalos a partir de tres mediciones: **corriente**, **voltaje** y **temperatura** de la bomba.

Autor: Bruno Reyes Vázquez

## Arquitectura

```mermaid
flowchart LR
  S[Sensores] --> E[ESP32]
  E -- MQTT bomba/id/telemetria --> M[(Mosquitto)]
  M --> B[Backend Express]
  B -- detector umbral + z-score --> B
  B --> D[(MongoDB)]
  B -- SSE /api/stream --> F[Navegador]
  F -- POST /api/bomba --> B
  B -- MQTT bomba/id/comando --> M --> E --> R[Relay / bomba]
```

| Etapa          | Dónde                                             |
| -------------- | ------------------------------------------------- |
| Adquisición    | ESP32 + sensores                                  |
| Transporte     | MQTT con Mosquitto (`server/lib/mqtt.js`)         |
| Análisis       | `server/modules/deteccion/`                       |
| Almacenamiento | MongoDB con mongoose (`lecturas`, `alertas`)      |
| Presentación   | Handlebars + Vite + Tailwind, tiempo real con SSE |

## Circuito

| Componente                | Para qué                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------ |
| Mini bomba sumergible 5 V | El motor que se monitorea (≈0.16 A en operación normal)                                                |
| ESP32                     | Lee los sensores, WiFi/MQTT, decide prender o apagar                                                   |
| Arduino Uno               | Da los 5 V de la bomba y mueve el relay (el relay necesita 5 V para apagarse y el ESP32 solo da 3.3 V) |
| Relay SRD-05VDC-SL-C      | Prende y apaga la bomba                                                                                |
| INA219                    | Corriente y voltaje de la bomba (I2C)                                                                  |
| DS18B20                   | Temperatura (sonda a prueba de agua)                                                                   |

| Conexión                                  | Va a                                                               |
| ----------------------------------------- | ------------------------------------------------------------------ |
| INA219 VCC / GND / SDA / SCL              | ESP32 3V3 / GND / GPIO21 / GPIO22                                  |
| DS18B20 rojo / negro / amarillo           | ESP32 3V3 / GND / GPIO4 (con 4.7 kΩ entre GPIO4 y 3V3)             |
| ESP32 GPIO26                              | Arduino A0 (con 2 kΩ de A0 a GND)                                  |
| Arduino D7                                | IN del relay                                                       |
| Relay VCC, GND, COM                       | Arduino 5V, GND, 5V                                                |
| Relay NO → INA219 Vin+ → Vin− → bomba (+) | Bomba (−) a GND del Arduino, diodo 1N4007 en paralelo con la bomba |
| GND del Arduino                           | GND del ESP32 (tierra común)                                       |

Los dos programas están en `firmware/` (PlatformIO): `src/esp32/` y `src/arduino/`.

## Temas MQTT

| Tema                    | Quién publica | Contenido                                                                           |
| ----------------------- | ------------- | ----------------------------------------------------------------------------------- |
| `bomba/{id}/telemetria` | ESP32         | Lecturas (1 por segundo)                                                            |
| `bomba/{id}/estado`     | ESP32         | `{ "conectado": true, "bomba": false, "corrida": "normal-3", "motivo": "comando" }` |
| `bomba/{id}/comando`    | Servidor      | `{ "bomba": true, "corrida": "normal-3" }` para prender o apagar                    |

Si el ESP32 se desconecta, el broker publica `{ "conectado": false }` (mensaje de última voluntad).

Ejemplo de mensaje de telemetría:

```json
{
  "dispositivo": "esp32-01",
  "corrida": "normal-1",
  "fecha": "2026-12-02T18:20:41.582Z",
  "bomba": true,
  "lecturas": { "corriente": 0.18, "temperatura": 28.4, "voltaje": 4.85 },
  "unidades": { "corriente": "A", "temperatura": "°C", "voltaje": "V" }
}
```

El backend descarta los mensajes que no son JSON o a los que les falta `dispositivo`,
`corrida` o alguna lectura numérica. Si la fecha no viene, usa la del servidor.

## API

| Método | Ruta                     | Descripción                                                                                 |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------- |
| GET    | `/api/lecturas`          | Historial (`?corrida=...&limite=100`)                                                       |
| GET    | `/api/lecturas/ultima`   | Última lectura                                                                              |
| GET    | `/api/lecturas/corridas` | Lista de corridas guardadas                                                                 |
| POST   | `/api/lecturas`          | Guardar una lectura a mano (pruebas)                                                        |
| GET    | `/api/alertas`           | Alertas (`?corrida=...&metodo=zscore`)                                                      |
| GET    | `/api/estado`            | Último estado de cada dispositivo                                                           |
| GET    | `/api/stream`            | Server-Sent Events: `lectura`, `alerta`, `estado`                                           |
| POST   | `/api/bomba`             | `{ "dispositivo": "esp32-01", "encender": true, "corrida": "normal-3" }` (corrida opcional) |

## Detección de anomalías

Los parámetros están en `server/modules/deteccion/deteccion.config.js` y se guardan
junto con cada alerta para saber con qué configuración se detectó.

1. **Umbrales fijos (referencia):** límites mínimos y máximos por variable. Solo se
   revisan con la bomba prendida.
2. **Z-score con ventana móvil:** compara cada lectura contra el promedio de las
   últimas 30 lecturas normales. Si `|z| > 3` se marca como anomalía. Las lecturas
   anómalas no entran a la ventana para no "acostumbrarse" a la falla.

> Los valores actuales son iniciales y se van a ajustar con las corridas normales
> de la bomba real.

## Instalación (Windows)

Requisitos: Node 24, MongoDB y Mosquitto.

```bash
npm install
cp .env.example .env   # y poner las claves reales
```

Crear los usuarios del broker (el archivo `mosquitto/passwd` no se sube a git):

```bash
mosquitto_passwd -c -b mosquitto/passwd servidor <clave>
mosquitto_passwd -b mosquitto/passwd esp32 <clave>
```

Firmware (con PlatformIO). Copiar `firmware/include/secrets.example.h` como
`secrets.h` con el WiFi (2.4 GHz) y la IP de la computadora:

```bash
cd firmware
pio run -e esp32 -t upload --upload-port COM9
pio run -e arduino -t upload --upload-port COM10
```

## Ejecución

Con el ESP32 y el Arduino conectados por USB:

```bash
npm run iniciar    # revisa todo y arranca MongoDB, el broker y el backend
```

Para apagar todo (primero apaga la bomba): `npm run apagar`.

El script avisa en verde lo que está bien y en rojo qué falta. El panel queda en
`http://localhost:3000`. Para desarrollar el frontend: `npm run iniciar -- -Dev` (usa Vite).

## Panel

- Corriente, voltaje y temperatura en tiempo real (SSE).
- Estado de la bomba, nombre de la corrida y botones para encender/apagar.
- Gráfica de los últimos 2 minutos y alertas de los detectores.
- Historial por corrida: lecturas con la bomba encendida, promedios y alertas.

## Simulador

```bash
npm run simular    # simulador del ESP32 (sin circuito)
```

Simular una falla: `node scripts/simulador.js obstruccion 20` (también `seco` o `calentamiento`).
Las corridas del simulador empiezan con `sim-` para no confundirlas con datos reales.

Otros comandos: `npm test`, `npm run lint`, `npm run format`, `npm run build`, `npm start`.

## Evaluación de los detectores

```bash
npm run evaluar   # escribe evaluacion/resultados.md y evaluacion/detalle.csv
```

Las corridas y sus etiquetas están en `evaluacion/corridas.json`. `normal-3` se usa
para calibrar y `normal-4` + `obstruccion-3` para evaluar (no se ajusta y evalúa con
los mismos datos). En `obstruccion-3` la manguera se dobló del segundo 25 al 40.

| Método                          | Precisión  | Recall    | F1         | Falsas alarmas | Latencia   |
| ------------------------------- | ---------- | --------- | ---------- | -------------- | ---------- |
| Umbral fijo                     | n/a        | 0 %       | n/a        | 0 %            | no detectó |
| Umbral calibrado (μ ± 3σ)       | 0 %        | 0 %       | n/a        | 2 %            | no detectó |
| Z-score (ventana 30, \|z\| > 3) | n/a        | 0 %       | n/a        | 0 %            | no detectó |
| **EWMA (λ = 0.3, L = 3)**       | **85.7 %** | **100 %** | **92.3 %** | 3.9 %          | ≈0 s       |

- La obstrucción baja la corriente ≈7 % (0.165 → 0.153 A), menos que el ruido entre
  lecturas, por eso los métodos que revisan **cada lectura sola** no la ven.
- EWMA **suaviza** la señal: el ruido se cancela y el cambio sostenido sí se sale de los
  límites. Sus 2 falsas alarmas fueron al final de la corrida (segundos 59 y 61).
- **Limitación:** solo hay una corrida con obstrucción. Los parámetros de EWMA son
  valores típicos (λ = 0.3, L = 3) y la desviación mínima se fijó viendo el ruido de
  las corridas normales; hacen falta más corridas para confirmar el resultado.

## Uso de herramientas de IA

Como lo permite la definición del proyecto, se usó IA generativa como apoyo:

| Herramienta                         | Para qué se usó                                                                                                                                                                                                                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Claude (Anthropic), con Claude Code | Proponer la estructura del backend y del firmware, escribir y revisar código, elegir sensores y armar el diagrama de conexiones, y localizar errores durante las pruebas (reinicios del ESP32 y lecturas congeladas del INA219 por el ruido del motor). También para redactar este README. |

El circuito se armó y se probó con la bomba real. Los datos de las corridas son
mediciones del circuito, no generados por la IA. Las decisiones del diseño, las pruebas
y las conclusiones son responsabilidad del autor, que revisó el código y puede explicarlo
y modificarlo.

## Limitaciones

- Es un prototipo de laboratorio, los resultados no aplican a bombas industriales.
- El z-score necesita 10 lecturas antes de empezar a evaluar después de prender la bomba.
- Los estados de los dispositivos se guardan en memoria (se pierden si se reinicia el servidor).
- **Ruido eléctrico del motor.** Afectó a los sensores y se resolvió en el firmware:
  - el driver I2C nuevo del ESP32 se reiniciaba → se fijó `espressif32@6.9.0`;
  - el INA219 quedaba "apagado" (configuración en 0x0000) y repetía el último valor →
    el ESP32 revisa y corrige la configuración cada segundo;
  - las lecturas falsas de corriente se descartan (mediana de 7 lecturas);
  - el DS18B20 deja de responder o da valores falsos con el motor prendido → se usa el
    último valor bueno, por eso **la temperatura casi no cambia mientras la bomba trabaja**.
- La obstrucción de la manguera baja la corriente solo ≈7 % (0.165 → 0.153 A), apenas más
  que el ruido normal (≈0.008 A); con `|z| > 3` el z-score no la detecta.
- El ESP32 solo se conecta a WiFi de 2.4 GHz y tiene grabada la IP de la computadora.
