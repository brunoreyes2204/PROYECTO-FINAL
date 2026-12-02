import { publicar } from '#server/lib/mqtt.js';
import logger from '#server/lib/winston.js';

// Manda el comando al ESP32 por bomba/{id}/comando
export default function cambiarBomba(dispositivo, encender) {
  const enviado = publicar(`bomba/${dispositivo}/comando`, { bomba: encender });
  if (enviado) {
    logger.info(`🔌 Comando a ${dispositivo}: bomba ${encender ? 'ON' : 'OFF'}`);
  }
  return enviado;
}
