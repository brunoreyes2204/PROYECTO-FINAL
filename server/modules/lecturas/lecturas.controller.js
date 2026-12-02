import {
  validarLectura,
  guardarLectura,
  listarLecturas,
  ultimaLectura,
  listarCorridas,
} from './lecturas.service.js';

// GET /api/lecturas?corrida=normal-1&limite=50
export async function getLecturas(req, res) {
  const lecturas = await listarLecturas(req.query);
  res.json({ total: lecturas.length, lecturas });
}

// GET /api/lecturas/ultima
export async function getUltima(req, res) {
  const lectura = await ultimaLectura();
  res.json({ lectura });
}

// GET /api/lecturas/corridas
export async function getCorridas(req, res) {
  const corridas = await listarCorridas();
  res.json({ corridas });
}

// POST /api/lecturas (sirve para probar sin el ESP32)
export async function postLectura(req, res) {
  const resultado = validarLectura(req.body);
  if (!resultado.ok) {
    return res.status(400).json({ error: resultado.error });
  }
  const lectura = await guardarLectura(resultado.lectura);
  return res.status(201).json({ lectura });
}
