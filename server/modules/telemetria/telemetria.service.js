import logger from '#server/lib/winston.js';
import { enviar } from '#server/lib/sse.js';
import { validarLectura, guardarLectura } from '../lecturas/lecturas.service.js';
import { guardarAlerta } from '../alertas/alertas.service.js';
import detectarUmbral from '../deteccion/umbral.js';
import detectarZScore from '../deteccion/zscore.js';
import detectarEWMA from '../deteccion/ewma.js';
import { UMBRALES, ZSCORE, EWMA } from '../deteccion/deteccion.config.js';

// Ultimo estado conocido de cada dispositivo
const estados = {};

// Guarda las alertas de un metodo en la base de datos
function guardarAlertas(lectura, metodo, alertas, config) {
  return Promise.all(
    alertas.map((a) =>
      guardarAlerta({
        dispositivo: lectura.dispositivo,
        corrida: lectura.corrida,
        fecha: lectura.fecha,
        metodo,
        variable: a.variable,
        valor: a.valor,
        mensaje: a.mensaje,
        config,
      }),
    ),
  );
}

// Llega un mensaje de bomba/{id}/telemetria
export async function procesarTelemetria(datos) {
  const resultado = validarLectura(datos);
  if (!resultado.ok) {
    logger.warn(`Telemetria descartada: ${resultado.error}`);
    return null;
  }
  const { lectura } = resultado;

  // Pasamos la lectura por los tres detectores
  const alertasUmbral = detectarUmbral(lectura);
  const alertasZ = detectarZScore(lectura);
  const alertasE = detectarEWMA(lectura);
  lectura.deteccion = {
    umbral: alertasUmbral.length > 0,
    zscore: alertasZ.length > 0,
    ewma: alertasE.length > 0,
  };

  const guardada = await guardarLectura(lectura);
  const alertas = [
    ...(await guardarAlertas(lectura, 'umbral', alertasUmbral, UMBRALES)),
    ...(await guardarAlertas(lectura, 'zscore', alertasZ, ZSCORE)),
    ...(await guardarAlertas(lectura, 'ewma', alertasE, EWMA)),
  ];

  // Mandamos todo al navegador en tiempo real
  enviar('lectura', guardada);
  alertas.forEach((a) => {
    logger.warn(`🚨 [${a.metodo}] ${a.mensaje}`);
    enviar('alerta', a);
  });
  return guardada;
}

// Llega un mensaje de bomba/{id}/estado
export function procesarEstado(id, datos) {
  estados[id] = { ...estados[id], ...datos, fecha: new Date() };
  logger.info(`Estado de ${id}: ${JSON.stringify(datos)}`);
  enviar('estado', { id, ...estados[id] });
}

export function obtenerEstados() {
  return estados;
}
