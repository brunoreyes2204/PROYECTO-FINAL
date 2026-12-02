/*
 * Parametros de los detectores.
 * OJO: son valores iniciales, se tienen que ajustar con las corridas
 * normales de la bomba real (ver README).
 */

// Umbrales fijos (metodo base). Solo se revisan con la bomba prendida.
export const UMBRALES = {
  version: 'umbral-v1',
  corriente: { min: 0.3, max: 2.5 }, // A
  temperatura: { max: 45 }, // °C
  flujo: { min: 1.0 }, // L/min
};

// Z-score con ventana movil
export const ZSCORE = {
  version: 'zscore-v1',
  ventana: 30, // ultimas 30 lecturas normales (~30 s si mandamos 1 por segundo)
  minimo: 10, // lecturas que se necesitan antes de empezar a evaluar
  limite: 3, // |z| mayor a 3 se considera anomalia
  // desviacion minima para que el ruido pequeno no dispare alertas
  desviacionMin: { corriente: 0.05, temperatura: 0.3, flujo: 0.1 },
};
