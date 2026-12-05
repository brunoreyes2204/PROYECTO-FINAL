import { test } from 'node:test';
import assert from 'node:assert/strict';

import detectarUmbral from '../server/modules/deteccion/umbral.js';
import detectarZScore from '../server/modules/deteccion/zscore.js';
import { validarLectura } from '../server/modules/lecturas/lecturas.service.js';

// Lectura normal de la bomba prendida
const normal = (id, extra = {}) => ({
  dispositivo: id,
  bomba: true,
  corriente: 0.18 + (Math.random() - 0.5) * 0.01,
  temperatura: 28 + (Math.random() - 0.5) * 0.2,
  voltaje: 4.85 + (Math.random() - 0.5) * 0.02,
  ...extra,
});

test('umbral: una lectura normal no da alerta', () => {
  assert.equal(detectarUmbral(normal('u1')).length, 0);
});

test('umbral: corriente alta y voltaje bajo dan alerta', () => {
  const alertas = detectarUmbral(normal('u2', { corriente: 0.9, voltaje: 4.0 }));
  assert.deepEqual(alertas.map((a) => a.variable).sort(), ['corriente', 'voltaje']);
});

test('umbral: con la bomba apagada no revisa', () => {
  assert.equal(
    detectarUmbral({ bomba: false, corriente: 0, temperatura: 28, voltaje: 0 }).length,
    0,
  );
});

test('zscore: no evalua hasta tener suficientes lecturas', () => {
  assert.equal(detectarZScore(normal('z1', { corriente: 5 })).length, 0);
});

test('zscore: detecta un cambio que el umbral no ve', () => {
  for (let i = 0; i < 20; i += 1) {
    assert.equal(detectarZScore(normal('z2')).length, 0);
  }
  const pico = normal('z2', { corriente: 0.3 });
  assert.equal(detectarUmbral(pico).length, 0);
  assert.equal(detectarZScore(pico)[0].variable, 'corriente');
});

test('validacion: rechaza mensajes incompletos', () => {
  assert.equal(validarLectura({ dispositivo: 'x' }).ok, false);
  assert.equal(validarLectura('hola').ok, false);
  const r = validarLectura({
    dispositivo: 'x',
    corrida: 'c1',
    lecturas: { corriente: 1, temperatura: 25, voltaje: 4.9 },
  });
  assert.equal(r.ok, true);
});

test('ewma: no da alerta con operacion normal', async () => {
  const { default: detectarEWMA } = await import('../server/modules/deteccion/ewma.js');
  for (let i = 0; i < 60; i += 1) {
    assert.equal(detectarEWMA(normal('e1')).length, 0);
  }
});

test('ewma: detecta un cambio pequeno pero sostenido', async () => {
  const { default: detectarEWMA } = await import('../server/modules/deteccion/ewma.js');
  for (let i = 0; i < 20; i += 1) detectarEWMA(normal('e2'));
  // la corriente baja 0.015 A (como en la obstruccion de la manguera)
  let detectado = false;
  for (let i = 0; i < 10; i += 1) {
    const alertas = detectarEWMA(normal('e2', { corriente: 0.165 }));
    if (alertas.some((a) => a.variable === 'corriente')) detectado = true;
  }
  assert.equal(detectado, true);
});
