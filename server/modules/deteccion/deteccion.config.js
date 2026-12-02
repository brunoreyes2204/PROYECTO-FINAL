/*
 * Parametros de los detectores.
 * OJO: son valores iniciales, se tienen que ajustar con las corridas
 * normales de la bomba real (ver README).
 */

// Umbrales fijos (metodo base). Solo se revisan con la bomba prendida.
// eslint-disable-next-line import-x/prefer-default-export
export const UMBRALES = {
  version: 'umbral-v1',
  corriente: { min: 0.3, max: 2.5 }, // A
  temperatura: { max: 45 }, // °C
  flujo: { min: 1.0 }, // L/min
};
