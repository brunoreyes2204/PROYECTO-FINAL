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

## Temas MQTT

| Tema                    | Quién publica | Contenido                                 |
| ----------------------- | ------------- | ----------------------------------------- |
| `bomba/{id}/telemetria` | ESP32         | Lecturas (1 por segundo)                  |
| `bomba/{id}/estado`     | ESP32         | `{ "conectado": true, "bomba": false }`   |
| `bomba/{id}/comando`    | Servidor      | `{ "bomba": true }` para prender o apagar |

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

| Método | Ruta                     | Descripción                                       |
| ------ | ------------------------ | ------------------------------------------------- |
| GET    | `/api/lecturas`          | Historial (`?corrida=...&limite=100`)             |
| GET    | `/api/lecturas/ultima`   | Última lectura                                    |
| GET    | `/api/lecturas/corridas` | Lista de corridas guardadas                       |
| POST   | `/api/lecturas`          | Guardar una lectura a mano (pruebas)              |
| GET    | `/api/alertas`           | Alertas (`?corrida=...&metodo=zscore`)            |
| GET    | `/api/estado`            | Último estado de cada dispositivo                 |
| GET    | `/api/stream`            | Server-Sent Events: `lectura`, `alerta`, `estado` |
| POST   | `/api/bomba`             | `{ "dispositivo": "esp32-01", "encender": true }` |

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

## Ejecución

```bash
npm run broker     # Mosquitto con la configuracion del proyecto
npm run dev:all    # backend + vite
npm run simular    # opcional: simulador del ESP32
```

Simular una falla: `node scripts/simulador.js obstruccion 20` (también `seco` o `calentamiento`).
Las corridas del simulador empiezan con `sim-` para no confundirlas con datos reales.

Otros comandos: `npm test`, `npm run lint`, `npm run format`, `npm run build`, `npm start`.

## Limitaciones

- Es un prototipo de laboratorio, los resultados no aplican a bombas industriales.
- El z-score necesita 10 lecturas antes de empezar a evaluar después de prender la bomba.
- Los estados de los dispositivos se guardan en memoria (se pierden si se reinicia el servidor).
