// Cliente MQTT para recibir los datos del ESP32
import mqtt from 'mqtt';
import logger from './winston.js';

/*
 * Temas que usamos:
 *  bomba/{id}/telemetria -> el ESP32 manda las lecturas (JSON)
 *  bomba/{id}/estado     -> el ESP32 avisa si esta en linea y si el relay esta prendido
 *  bomba/{id}/comando    -> el servidor manda prender o apagar la bomba
 */
let client = null;

// handlers = { telemetria: fn(datos), estado: fn(id, datos) }
export function conectarMQTT(handlers) {
  const url = process.env.MQTT_URL || 'mqtt://127.0.0.1:1883';
  client = mqtt.connect(url, {
    username: process.env.MQTT_USER,
    password: process.env.MQTT_PASS,
    clientId: `servidor-bomba-${Math.random().toString(16).slice(2, 8)}`,
    reconnectPeriod: 3000,
  });

  client.on('connect', () => {
    logger.info(`📡 Conectado al broker MQTT ${url}`);
    client.subscribe(['bomba/+/telemetria', 'bomba/+/estado']);
  });
  client.on('reconnect', () => logger.warn('📡 Reintentando conexion con el broker...'));
  client.on('offline', () => logger.warn('📡 Broker MQTT desconectado'));
  client.on('error', (err) => logger.error(`📡 Error MQTT: ${err.message}`));

  client.on('message', async (topic, payload) => {
    const [, id, tipo] = topic.split('/');

    // Si el mensaje no es JSON lo ignoramos
    let datos;
    try {
      datos = JSON.parse(payload.toString());
    } catch {
      logger.warn(`Mensaje invalido en ${topic}: ${payload.toString().slice(0, 80)}`);
      return;
    }

    try {
      if (tipo === 'telemetria') await handlers.telemetria(datos);
      if (tipo === 'estado') handlers.estado(id, datos);
    } catch (err) {
      logger.error(`Error procesando ${topic}: ${err.message}`);
    }
  });
}

// Publica un mensaje (lo usamos para mandar comandos a la bomba)
export function publicar(topic, datos) {
  if (!client || !client.connected) {
    return false;
  }
  client.publish(topic, JSON.stringify(datos), { qos: 1 });
  return true;
}
