import Alerta from './alertas.model.js';

export function guardarAlerta(alerta) {
  return Alerta.create(alerta);
}

// Historial de alertas, las mas nuevas primero
export function listarAlertas({ corrida, metodo, limite = 50 }) {
  const filtro = {};
  if (corrida) filtro.corrida = corrida;
  if (metodo) filtro.metodo = metodo;
  return Alerta.find(filtro).sort({ fecha: -1 }).limit(Number(limite)).lean();
}
