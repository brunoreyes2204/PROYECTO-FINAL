import { agregarCliente } from '#server/lib/sse.js';
import { obtenerEstados } from './telemetria.service.js';

// GET /api/stream (el navegador se queda escuchando)
export function getStream(req, res) {
  agregarCliente(req, res);
}

// GET /api/estado
export function getEstado(req, res) {
  res.json({ estados: obtenerEstados() });
}
