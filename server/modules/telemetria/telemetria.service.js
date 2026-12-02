import logger from '#server/lib/winston.js';
import { validarLectura, guardarLectura } from '../lecturas/lecturas.service.js';

// Ultimo estado conocido de cada dispositivo
const estados = {};

// Llega un mensaje de bomba/{id}/telemetria
export async function procesarTelemetria(datos) {
  const resultado = validarLectura(datos);
  if (!resultado.ok) {
    logger.warn(`Telemetria descartada: ${resultado.error}`);
    return null;
  }
  return guardarLectura(resultado.lectura);
}

// Llega un mensaje de bomba/{id}/estado
export function procesarEstado(id, datos) {
  estados[id] = { ...estados[id], ...datos, fecha: new Date() };
  logger.info(`Estado de ${id}: ${JSON.stringify(datos)}`);
}

export function obtenerEstados() {
  return estados;
}
