import { listarAlertas } from './alertas.service.js';

// GET /api/alertas?corrida=...&metodo=zscore
export default async function getAlertas(req, res) {
  const alertas = await listarAlertas(req.query);
  res.json({ total: alertas.length, alertas });
}
