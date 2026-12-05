import { obtenerEstados } from '../telemetria/telemetria.service.js';
import { listarAlertas } from '../alertas/alertas.service.js';
import { listarCorridas, ultimaLectura } from '../lecturas/lecturas.service.js';
import { UMBRALES, ZSCORE } from '../deteccion/deteccion.config.js';

const DISPOSITIVO = 'esp32-01';

// Formato corto de hora para mostrar en la tabla de alertas
const hora = (fecha) =>
  new Date(fecha).toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

// Datos iniciales del panel (despues se actualiza en tiempo real con SSE)
export default async function getHomeViewModel() {
  const [alertas, corridas, lectura] = await Promise.all([
    listarAlertas({ limite: 10 }),
    listarCorridas(),
    ultimaLectura(),
  ]);
  const estado = obtenerEstados()[DISPOSITIVO] || { conectado: false, bomba: false };

  return {
    title: 'Monitor de bomba de agua',
    dispositivo: DISPOSITIVO,
    estado,
    lectura,
    alertas: alertas.map((a) => ({ ...a, hora: hora(a.fecha) })),
    corridas: corridas.sort(),
    umbrales: UMBRALES,
    zscore: ZSCORE,
  };
}
