import Lectura from './lecturas.model.js';

const VARIABLES = ['corriente', 'temperatura', 'voltaje'];

// Revisa que el mensaje traiga lo minimo para guardarlo
export function validarLectura(datos) {
  if (!datos || typeof datos !== 'object') {
    return { ok: false, error: 'El mensaje no es un objeto' };
  }
  if (!datos.dispositivo || !datos.corrida) {
    return { ok: false, error: 'Falta dispositivo o corrida' };
  }
  const lecturas = datos.lecturas || {};
  const faltantes = VARIABLES.filter(
    (v) => typeof lecturas[v] !== 'number' || Number.isNaN(lecturas[v]),
  );
  if (faltantes.length > 0) {
    return { ok: false, error: `Lecturas invalidas: ${faltantes.join(', ')}` };
  }
  // Si el ESP32 no manda fecha (o viene mal) usamos la del servidor
  let fecha = new Date(datos.fecha);
  if (!datos.fecha || Number.isNaN(fecha.getTime())) {
    fecha = new Date();
  }
  return {
    ok: true,
    lectura: {
      dispositivo: datos.dispositivo,
      corrida: datos.corrida,
      fecha,
      bomba: Boolean(datos.bomba),
      corriente: lecturas.corriente,
      temperatura: lecturas.temperatura,
      voltaje: lecturas.voltaje,
      unidades: datos.unidades,
    },
  };
}

export function guardarLectura(lectura) {
  return Lectura.create(lectura);
}

// Historial de lecturas, las mas nuevas primero
export function listarLecturas({ corrida, limite = 100 }) {
  const filtro = corrida ? { corrida } : {};
  return Lectura.find(filtro).sort({ fecha: -1 }).limit(Number(limite)).lean();
}

export function ultimaLectura() {
  return Lectura.findOne().sort({ fecha: -1 }).lean();
}

export function listarCorridas() {
  return Lectura.distinct('corrida');
}
