import cambiarBomba from './bomba.service.js';

// POST /api/bomba
// body: { "dispositivo": "esp32-01", "encender": true, "corrida": "normal-1" }
// corrida es opcional: sirve para etiquetar el experimento
export default function postBomba(req, res) {
  const { dispositivo, encender, corrida } = req.body || {};

  if (!dispositivo || typeof encender !== 'boolean') {
    return res.status(400).json({ error: 'Se necesita dispositivo y encender (true/false)' });
  }
  if (corrida !== undefined && (typeof corrida !== 'string' || corrida.length > 40)) {
    return res.status(400).json({ error: 'corrida debe ser texto de maximo 40 caracteres' });
  }

  const enviado = cambiarBomba(dispositivo, encender, corrida);
  if (!enviado) {
    return res.status(503).json({ error: 'No hay conexion con el broker MQTT' });
  }
  return res.json({ ok: true, dispositivo, encender, corrida });
}
