import { publicar } from '#server/lib/mqtt.js';
import logger from '#server/lib/winston.js';

// Manda el comando al ESP32 por bomba/{id}/comando
// corrida (opcional) es el nombre del experimento, por ejemplo "normal-1"
export default function cambiarBomba(dispositivo, encender, corrida) {
  const comando = { bomba: encender };
  if (corrida) comando.corrida = corrida;

  const enviado = publicar(`bomba/${dispositivo}/comando`, comando);
  if (enviado) {
    logger.info(
      `🔌 Comando a ${dispositivo}: bomba ${encender ? 'ON' : 'OFF'}${corrida ? ` (${corrida})` : ''}`,
    );
  }
  return enviado;
}
