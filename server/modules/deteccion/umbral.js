import { UMBRALES } from './deteccion.config.js';

const VARIABLES = ['corriente', 'temperatura', 'voltaje'];

/*
 * Detector por umbrales fijos.
 * Regresa la lista de variables que se salieron de su rango.
 */
export default function detectarUmbral(lectura) {
  const alertas = [];

  // Con la bomba apagada la corriente y el voltaje son 0, no tiene caso revisarlos
  if (!lectura.bomba) {
    return alertas;
  }

  VARIABLES.forEach((variable) => {
    const valor = lectura[variable];
    const { min, max } = UMBRALES[variable];

    if (min !== undefined && valor < min) {
      alertas.push({ variable, valor, mensaje: `${variable} baja (${valor} < ${min})` });
    }
    if (max !== undefined && valor > max) {
      alertas.push({ variable, valor, mensaje: `${variable} alta (${valor} > ${max})` });
    }
  });

  return alertas;
}
