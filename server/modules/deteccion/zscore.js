import { ZSCORE } from './deteccion.config.js';

const VARIABLES = ['corriente', 'temperatura', 'voltaje'];

// Ventanas de lecturas recientes por dispositivo: { 'esp32-01': { corriente: [], ... } }
const ventanas = {};

function promedio(valores) {
  return valores.reduce((suma, v) => suma + v, 0) / valores.length;
}

function desviacion(valores, media) {
  const varianza = valores.reduce((suma, v) => suma + (v - media) ** 2, 0) / valores.length;
  return Math.sqrt(varianza);
}

/*
 * Detector z-score con ventana movil.
 * Compara cada lectura contra el promedio de las ultimas lecturas normales:
 *   z = (valor - media) / desviacion
 * Si |z| pasa el limite se marca como anomalia.
 */
export default function detectarZScore(lectura) {
  const alertas = [];

  // Con la bomba apagada reiniciamos la ventana (al prender hay un arranque)
  if (!lectura.bomba) {
    delete ventanas[lectura.dispositivo];
    return alertas;
  }

  if (!ventanas[lectura.dispositivo]) {
    ventanas[lectura.dispositivo] = { corriente: [], temperatura: [], voltaje: [] };
  }
  const ventana = ventanas[lectura.dispositivo];

  VARIABLES.forEach((variable) => {
    const valor = lectura[variable];
    const historial = ventana[variable];
    let anomalia = false;

    if (historial.length >= ZSCORE.minimo) {
      const media = promedio(historial);
      const desv = Math.max(desviacion(historial, media), ZSCORE.desviacionMin[variable]);
      const z = (valor - media) / desv;

      if (Math.abs(z) > ZSCORE.limite) {
        anomalia = true;
        alertas.push({
          variable,
          valor,
          z: Number(z.toFixed(2)),
          mensaje: `${variable} fuera de lo normal (z = ${z.toFixed(2)}, media ${media.toFixed(2)})`,
        });
      }
    }

    // Solo metemos a la ventana las lecturas normales
    if (!anomalia) {
      historial.push(valor);
      if (historial.length > ZSCORE.ventana) historial.shift();
    }
  });

  return alertas;
}
