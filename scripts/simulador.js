/*
 * Simulador del ESP32: publica lecturas falsas por MQTT.
 * Sirve para probar sin el circuito y como plan B en la presentacion
 * (los datos se marcan con corrida "sim-...").
 *
 * Uso:
 *   node scripts/simulador.js                      -> operacion normal
 *   node scripts/simulador.js obstruccion 20       -> a los 20 s simula una obstruccion
 * Fallas: obstruccion | seco | calentamiento
 */
/* eslint-disable no-console */
import 'dotenv/config';
import mqtt from 'mqtt';

const ID = 'esp32-01';
const falla = process.argv[2] || 'ninguna';
const segundosFalla = Number(process.argv[3] || 20);
const corrida = `sim-${falla}-${Date.now()}`;

let bomba = true;
let segundos = 0;
let temperatura = 27;

const client = mqtt.connect(process.env.MQTT_URL || 'mqtt://127.0.0.1:1883', {
  username: process.env.ESP32_MQTT_USER,
  password: process.env.ESP32_MQTT_PASS,
  will: {
    topic: `bomba/${ID}/estado`,
    payload: JSON.stringify({ conectado: false }),
    retain: true,
  },
});

// Ruido para que los datos no salgan perfectos
const ruido = (n) => (Math.random() - 0.5) * n;

function publicarEstado() {
  client.publish(`bomba/${ID}/estado`, JSON.stringify({ conectado: true, bomba }), {
    retain: true,
  });
}

client.on('connect', () => {
  console.info(`Simulador conectado. Corrida: ${corrida}`);
  client.subscribe(`bomba/${ID}/comando`);
  publicarEstado();
});

// Comandos que manda el servidor para prender/apagar
client.on('message', (topic, payload) => {
  try {
    bomba = Boolean(JSON.parse(payload.toString()).bomba);
  } catch {
    console.warn('Comando invalido');
    return;
  }
  console.info(`Comando recibido: bomba ${bomba ? 'ON' : 'OFF'}`);
  publicarEstado();
});

setInterval(() => {
  segundos += 1;
  const hayFalla = falla !== 'ninguna' && segundos >= segundosFalla;

  // Valores parecidos a una mini bomba de 5V alimentada por USB
  let corriente = bomba ? 0.18 + ruido(0.01) : 0;
  let voltaje = bomba ? 4.85 + ruido(0.02) : 0;
  temperatura += bomba ? 0.01 : -0.01;

  if (bomba && hayFalla) {
    if (falla === 'obstruccion') {
      corriente = 0.26 + ruido(0.01); // el motor se esfuerza mas
      voltaje = 4.78 + ruido(0.02); // el USB se cae un poco
    }
    if (falla === 'seco') {
      corriente = 0.09 + ruido(0.01); // sin agua el motor consume menos
      voltaje = 4.92 + ruido(0.02);
    }
    if (falla === 'calentamiento') {
      temperatura += 0.5;
    }
  }

  const mensaje = {
    dispositivo: ID,
    corrida,
    fecha: new Date().toISOString(),
    bomba,
    lecturas: {
      corriente: Number(corriente.toFixed(3)),
      temperatura: Number(temperatura.toFixed(2)),
      voltaje: Number(voltaje.toFixed(2)),
    },
    unidades: { corriente: 'A', temperatura: '°C', voltaje: 'V' },
  };
  client.publish(`bomba/${ID}/telemetria`, JSON.stringify(mensaje));
}, 1000);
