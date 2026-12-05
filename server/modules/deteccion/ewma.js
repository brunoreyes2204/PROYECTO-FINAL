import { EWMA } from './deteccion.config.js';

const VARIABLES = ['corriente', 'temperatura', 'voltaje'];

// Estado por dispositivo: { 'esp32-01': { lecturas, corriente: {...}, ... } }
const estados = {};

function promedio(valores) {
  return valores.reduce((suma, v) => suma + v, 0) / valores.length;
}

function desviacion(valores, media) {
  const varianza = valores.reduce((suma, v) => suma + (v - media) ** 2, 0) / valores.length;
  return Math.sqrt(varianza);
}

/*
 * Detector EWMA (carta de control de promedio movil exponencial).
 * 1. Al prender la bomba se descartan las primeras lecturas (arranque).
 * 2. Con las siguientes 12 lecturas se calcula la linea base (media y desviacion).
 * 3. Despues se suaviza la senal:  ewma = lambda * valor + (1 - lambda) * ewma
 *    y se marca anomalia si se sale de  media +- L * desv * sqrt(lambda / (2 - lambda)).
 * Al suavizar, el ruido se cancela y un cambio pequeno pero sostenido destaca.
 */
export default function detectarEWMA(lectura) {
  const alertas = [];

  // Con la bomba apagada se reinicia todo (cada encendido es una corrida nueva)
  if (!lectura.bomba) {
    delete estados[lectura.dispositivo];
    return alertas;
  }

  if (!estados[lectura.dispositivo]) {
    estados[lectura.dispositivo] = { lecturas: 0 };
    VARIABLES.forEach((v) => {
      estados[lectura.dispositivo][v] = { base: [], media: null, desv: null, ewma: null };
    });
  }
  const estado = estados[lectura.dispositivo];
  estado.lecturas += 1;
  if (estado.lecturas <= EWMA.descartar) return alertas;

  const factor = Math.sqrt(EWMA.lambda / (2 - EWMA.lambda));

  VARIABLES.forEach((variable) => {
    const valor = lectura[variable];
    const v = estado[variable];

    // Todavia juntando la linea base
    if (v.media === null) {
      v.base.push(valor);
      if (v.base.length >= EWMA.referencia) {
        v.media = promedio(v.base);
        v.desv = Math.max(desviacion(v.base, v.media), EWMA.desviacionMin[variable]);
        v.ewma = v.media;
      }
      return;
    }

    v.ewma = EWMA.lambda * valor + (1 - EWMA.lambda) * v.ewma;
    const limite = EWMA.L * v.desv * factor;
    if (Math.abs(v.ewma - v.media) > limite) {
      alertas.push({
        variable,
        valor,
        mensaje: `${variable} con cambio sostenido (ewma ${v.ewma.toFixed(3)}, base ${v.media.toFixed(3)})`,
      });
    }
  });

  return alertas;
}
