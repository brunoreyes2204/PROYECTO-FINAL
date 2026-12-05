/*
 * Evaluacion de los detectores con las corridas reales guardadas en MongoDB.
 *
 * 1. Lee evaluacion/corridas.json (que corridas usar y cuando hubo anomalia).
 * 2. Con las corridas de "calibracion" calcula la linea base (media y desviacion)
 *    y un umbral calibrado (media +- 3 desviaciones).
 * 3. Vuelve a pasar cada lectura de las corridas de "evaluacion" por los detectores
 *    (como si llegaran en vivo) y compara contra la etiqueta.
 * 4. Escribe evaluacion/resultados.md y evaluacion/detalle.csv
 *
 * Uso: node scripts/evaluar.js
 */
/* eslint-disable no-console */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';

import Lectura from '../server/modules/lecturas/lecturas.model.js';
import detectarUmbral from '../server/modules/deteccion/umbral.js';
import detectarZScore from '../server/modules/deteccion/zscore.js';
import detectarEWMA from '../server/modules/deteccion/ewma.js';
import { UMBRALES, ZSCORE, EWMA } from '../server/modules/deteccion/deteccion.config.js';

const carpeta = path.join(path.resolve(), 'evaluacion');
const config = JSON.parse(fs.readFileSync(path.join(carpeta, 'corridas.json'), 'utf8'));
const VARIABLES = ['corriente', 'voltaje', 'temperatura'];
const METODOS = ['umbral', 'umbral_calibrado', 'zscore', 'ewma'];

const promedio = (v) => v.reduce((s, x) => s + x, 0) / v.length;
const desviacion = (v) => {
  const m = promedio(v);
  return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length);
};
const pct = (x) => (Number.isFinite(x) ? `${(x * 100).toFixed(1)} %` : 'n/a');

// Lecturas con la bomba prendida de una corrida, en orden y con su segundo
async function cargarCorrida(nombre) {
  const lecturas = await Lectura.find({ corrida: nombre, bomba: true }).sort({ fecha: 1 }).lean();
  if (!lecturas.length) return [];
  const inicio = new Date(lecturas[0].fecha).getTime();
  return lecturas.map((l) => ({ ...l, t: Math.round((new Date(l.fecha) - inicio) / 1000) }));
}

// Etiqueta de cada lectura: 1 anomalia, 0 normal, null transicion (no se cuenta)
function etiquetar(t, anomalia) {
  if (!anomalia) return 0;
  if (t >= anomalia.inicio && t < anomalia.fin) return 1;
  if (t >= anomalia.inicio - config.margenAntes && t < anomalia.fin + config.margenDespues) {
    return null;
  }
  return 0;
}

// Umbral calibrado con las corridas normales de calibracion
function umbralCalibrado(lecturas) {
  const limites = {};
  ['corriente', 'voltaje'].forEach((v) => {
    const valores = lecturas.slice(3).map((l) => l[v]); // sin el pico de arranque
    const m = promedio(valores);
    const d = desviacion(valores);
    limites[v] = { min: m - 3 * d, max: m + 3 * d };
  });
  return (lectura) =>
    Object.entries(limites)
      .filter(([v, { min, max }]) => lectura[v] < min || lectura[v] > max)
      .map(([v]) => ({ variable: v }));
}

async function main() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/monitor-bomba');

  // Cargamos todas las corridas de una vez
  const datos = await Promise.all(config.corridas.map((c) => cargarCorrida(c.corrida)));
  await mongoose.disconnect();
  const corridas = config.corridas.map((c, i) => ({ ...c, lecturas: datos[i] }));

  // ---------- Calibracion ----------
  const calibracion = corridas.filter((c) => c.uso === 'calibracion').flatMap((c) => c.lecturas);
  const base = {};
  VARIABLES.forEach((v) => {
    const valores = calibracion.slice(3).map((l) => l[v]);
    base[v] = { media: promedio(valores), desv: desviacion(valores) };
  });
  const detectarUmbralCal = umbralCalibrado(calibracion);

  // ---------- Evaluacion ----------
  const detalle = [];
  const porCorrida = [];
  corridas
    .filter((x) => x.uso === 'evaluacion')
    .forEach((c) => {
      const { lecturas } = c;
      const resumen = { corrida: c.corrida, condicion: c.condicion, lecturas: lecturas.length };
      METODOS.forEach((m) => {
        resumen[m] = { primera: null, alertas: 0 };
      });

      lecturas.forEach((l) => {
        // Cada corrida empieza con los detectores "en blanco", como al prender la bomba
        const lectura = { ...l, dispositivo: `eval-${c.corrida}` };
        const pred = {
          umbral: detectarUmbral(lectura).length > 0,
          umbral_calibrado: detectarUmbralCal(lectura).length > 0,
          zscore: detectarZScore(lectura).length > 0,
          ewma: detectarEWMA(lectura).length > 0,
        };
        const etiqueta = etiquetar(l.t, c.anomalia);
        METODOS.forEach((m) => {
          if (!pred[m]) return;
          resumen[m].alertas += 1;
          if (c.anomalia && etiqueta !== 0 && resumen[m].primera === null) resumen[m].primera = l.t;
        });
        detalle.push({ corrida: c.corrida, t: l.t, etiqueta, ...l, pred });
      });
      porCorrida.push(resumen);
    });

  // ---------- Metricas por lectura ----------
  const metricas = {};
  METODOS.forEach((m) => {
    const r = { tp: 0, fp: 0, tn: 0, fn: 0 };
    detalle
      .filter((d) => d.etiqueta !== null)
      .forEach((d) => {
        if (d.etiqueta === 1) r[d.pred[m] ? 'tp' : 'fn'] += 1;
        else r[d.pred[m] ? 'fp' : 'tn'] += 1;
      });
    r.precision = r.tp / (r.tp + r.fp);
    r.recall = r.tp / (r.tp + r.fn);
    r.f1 = (2 * r.precision * r.recall) / (r.precision + r.recall);
    r.tasaFalsas = r.fp / (r.fp + r.tn);
    metricas[m] = r;
  });

  // ---------- Reporte ----------
  const anomalas = config.corridas.filter((c) => c.uso === 'evaluacion' && c.anomalia);
  let md = '# Evaluacion de los detectores\n\n';
  md += `Generado: ${new Date().toISOString()} con \`node scripts/evaluar.js\`\n\n`;
  md += '## Datos\n\n| Corrida | Uso | Condicion | Lecturas con bomba ON |\n|---|---|---|---|\n';
  config.corridas.forEach((c) => {
    const n =
      c.uso === 'calibracion'
        ? calibracion.length
        : porCorrida.find((p) => p.corrida === c.corrida).lecturas;
    md += `| ${c.corrida} | ${c.uso} | ${c.condicion} | ${n} |\n`;
  });
  md += '\nEtiquetas: anomalia del segundo ';
  md += anomalas.map((c) => `${c.anomalia.inicio} al ${c.anomalia.fin} en ${c.corrida}`).join(', ');
  md += `. Se excluyen ${config.margenAntes} s antes y ${config.margenDespues} s despues como transicion `;
  md += '(el cronometro manual tiene +-2 s y la bomba tarda en recuperarse).\n\n';

  md +=
    '## Linea base (corridas de calibracion)\n\n| Variable | Media | Desviacion |\n|---|---|---|\n';
  VARIABLES.forEach((v) => {
    md += `| ${v} | ${base[v].media.toFixed(4)} | ${base[v].desv.toFixed(4)} |\n`;
  });

  md += '\n## Parametros\n\n';
  md += `- umbral (${UMBRALES.version}): ${JSON.stringify(UMBRALES)}\n`;
  md += '- umbral_calibrado: media +- 3 desviaciones de la calibracion (corriente y voltaje)\n';
  md += `- zscore (${ZSCORE.version}): ${JSON.stringify(ZSCORE)}\n`;
  md += `- ewma (${EWMA.version}): ${JSON.stringify(EWMA)}\n`;

  md += '\n## Matriz de confusion y metricas (por lectura)\n\n';
  md += '| Metodo | VP | FP | VN | FN | Precision | Recall | F1 | Tasa de falsas alarmas |\n';
  md += '|---|---|---|---|---|---|---|---|---|\n';
  METODOS.forEach((m) => {
    const r = metricas[m];
    md += `| ${m} | ${r.tp} | ${r.fp} | ${r.tn} | ${r.fn} | ${pct(r.precision)} | ${pct(r.recall)} | ${pct(r.f1)} | ${pct(r.tasaFalsas)} |\n`;
  });

  md += '\n## Por corrida\n\n| Metodo | ';
  md += porCorrida.map((p) => `${p.corrida}: lecturas con alerta`).join(' | ');
  md += ' | Latencia de deteccion |\n|---|';
  md += porCorrida.map(() => '---|').join('');
  md += '---|\n';
  METODOS.forEach((m) => {
    const lat = anomalas
      .map((c) => {
        const p = porCorrida.find((x) => x.corrida === c.corrida)[m].primera;
        return p === null ? 'no detecto' : `${p - c.anomalia.inicio} s`;
      })
      .join(', ');
    md += `| ${m} | ${porCorrida.map((p) => p[m].alertas).join(' | ')} | ${lat} |\n`;
  });

  fs.writeFileSync(path.join(carpeta, 'resultados.md'), md);

  const filas = [
    'corrida,t,etiqueta,corriente,voltaje,temperatura,umbral,umbral_calibrado,zscore,ewma',
  ];
  detalle.forEach((d) => {
    const p = METODOS.map((m) => (d.pred[m] ? 1 : 0)).join(',');
    filas.push(
      `${d.corrida},${d.t},${d.etiqueta ?? 'transicion'},${d.corriente},${d.voltaje},${d.temperatura},${p}`,
    );
  });
  fs.writeFileSync(path.join(carpeta, 'detalle.csv'), `${filas.join('\n')}\n`);

  console.log(md);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
