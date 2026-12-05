// Panel del monitor de bomba
// - Recibe lecturas, alertas y estado en tiempo real (Server-Sent Events)
// - Prende y apaga la bomba con la API
// - Muestra el historial de una corrida
import './styles/main.css';
import { iniciarGraficaVivo, agregarLectura, mostrarHistorial } from './graficas.js';

const DISPOSITIVO = 'esp32-01';
const $ = (id) => document.getElementById(id);

// ---------- Lecturas ----------
function mostrarLectura(lectura) {
  $('valor-corriente').textContent = lectura.corriente.toFixed(3);
  $('valor-voltaje').textContent = lectura.voltaje.toFixed(2);
  $('valor-temperatura').textContent = lectura.temperatura.toFixed(1);
  agregarLectura(lectura);
}

// ---------- Estado de la bomba ----------
function mostrarEstado(estado) {
  const conectado = Boolean(estado.conectado);
  $('pill-esp32').className = `pill ${conectado ? 'pill-ok' : 'pill-mal'}`;
  $('texto-esp32').textContent = conectado ? 'ESP32 conectado' : 'ESP32 desconectado';

  const encendida = conectado && Boolean(estado.bomba);
  $('indicador-bomba').className =
    `h-4 w-4 rounded-full ${encendida ? 'bg-emerald-500' : 'bg-slate-300'}`;
  $('texto-bomba').textContent = encendida ? 'Encendida' : 'Apagada';
  if (estado.corrida) $('texto-corrida').textContent = estado.corrida;
  $('texto-motivo').textContent = estado.motivo ? `Último cambio: ${estado.motivo}` : '';
}

// ---------- Alertas ----------
function mostrarAlerta(alerta) {
  $('sin-alertas')?.remove();
  const li = document.createElement('li');
  li.className = `alerta alerta-${alerta.metodo}`;
  const titulo = document.createElement('span');
  titulo.className = 'font-semibold uppercase';
  titulo.textContent = alerta.metodo;
  const info = document.createElement('span');
  info.className = 'block text-xs text-slate-500';
  info.textContent = `${new Date(alerta.fecha).toLocaleTimeString('es-MX')} · ${alerta.corrida}`;
  li.append(titulo, ` · ${alerta.mensaje}`, info);

  const lista = $('lista-alertas');
  lista.prepend(li);
  while (lista.children.length > 10) lista.lastElementChild.remove();

  // Marcamos en rojo la tarjeta de la variable por unos segundos
  const tarjeta = document.querySelector(`[data-variable="${alerta.variable}"]`);
  if (tarjeta) {
    tarjeta.classList.add('en-alerta');
    setTimeout(() => tarjeta.classList.remove('en-alerta'), 4000);
  }
}

// ---------- Tiempo real (SSE) ----------
function conectarTiempoReal() {
  const fuente = new EventSource('/api/stream');
  fuente.onopen = () => {
    $('pill-stream').className = 'pill pill-ok';
    $('texto-stream').textContent = 'Tiempo real';
  };
  // EventSource se reconecta solo; solo avisamos en pantalla
  fuente.onerror = () => {
    $('pill-stream').className = 'pill pill-mal';
    $('texto-stream').textContent = 'Reconectando...';
  };
  fuente.addEventListener('lectura', (e) => mostrarLectura(JSON.parse(e.data)));
  fuente.addEventListener('alerta', (e) => mostrarAlerta(JSON.parse(e.data)));
  fuente.addEventListener('estado', (e) => mostrarEstado(JSON.parse(e.data)));
}

// ---------- Control de la bomba ----------
async function cambiarBomba(encender) {
  const corrida = $('input-corrida').value.trim();
  // Confirmacion de seguridad: la bomba no debe trabajar en seco
  // eslint-disable-next-line no-alert
  if (encender && !window.confirm('¿La bomba está sumergida en el agua?')) return;

  $('btn-encender').disabled = true;
  $('btn-apagar').disabled = true;
  $('mensaje-control').textContent = 'Enviando...';
  try {
    const respuesta = await fetch('/api/bomba', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dispositivo: DISPOSITIVO, encender, ...(corrida && { corrida }) }),
    });
    const datos = await respuesta.json();
    $('mensaje-control').textContent = respuesta.ok ? 'Comando enviado' : datos.error;
  } catch {
    $('mensaje-control').textContent = 'No hay conexión con el servidor';
  } finally {
    $('btn-encender').disabled = false;
    $('btn-apagar').disabled = false;
  }
}

// ---------- Historial por corrida ----------
function cajaResumen(titulo, valor) {
  const div = document.createElement('div');
  div.className = 'rounded-lg bg-slate-50 px-3 py-2';
  const p1 = document.createElement('p');
  p1.className = 'detalle';
  p1.textContent = titulo;
  const p2 = document.createElement('p');
  p2.className = 'font-semibold text-slate-800';
  p2.textContent = valor;
  div.append(p1, p2);
  return div;
}

async function cargarHistorial(corrida) {
  if (!corrida) return;
  const [lect, alert] = await Promise.all([
    fetch(`/api/lecturas?corrida=${encodeURIComponent(corrida)}&limite=1000`).then((r) => r.json()),
    fetch(`/api/alertas?corrida=${encodeURIComponent(corrida)}&limite=1000`).then((r) => r.json()),
  ]);
  // La API las manda de la mas nueva a la mas vieja; las volteamos
  const lecturas = lect.lecturas.reverse();
  const encendida = lecturas.filter((l) => l.bomba);
  const promedio = (lista, campo) =>
    lista.length ? lista.reduce((s, l) => s + l[campo], 0) / lista.length : 0;

  $('resumen-corrida').replaceChildren(
    cajaResumen('Lecturas (bomba ON)', encendida.length),
    cajaResumen('Corriente prom.', `${promedio(encendida, 'corriente').toFixed(3)} A`),
    cajaResumen('Voltaje prom.', `${promedio(encendida, 'voltaje').toFixed(2)} V`),
    cajaResumen('Alertas', alert.total),
  );
  // La grafica muestra solo el tiempo que la bomba estuvo prendida (la corrida)
  mostrarHistorial($('grafica-historial'), encendida);
}

// ---------- Inicio ----------
iniciarGraficaVivo($('grafica-vivo'));
conectarTiempoReal();
$('btn-encender').addEventListener('click', () => cambiarBomba(true));
$('btn-apagar').addEventListener('click', () => cambiarBomba(false));
$('select-corrida').addEventListener('change', (e) => cargarHistorial(e.target.value));
