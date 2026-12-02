import cambiarBomba from './bomba.service.js';

// POST /api/bomba  body: { "dispositivo": "esp32-01", "encender": true }
export default function postBomba(req, res) {
  const { dispositivo, encender } = req.body || {};

  if (!dispositivo || typeof encender !== 'boolean') {
    return res.status(400).json({ error: 'Se necesita dispositivo y encender (true/false)' });
  }

  const enviado = cambiarBomba(dispositivo, encender);
  if (!enviado) {
    return res.status(503).json({ error: 'No hay conexion con el broker MQTT' });
  }
  return res.json({ ok: true, dispositivo, encender });
}
