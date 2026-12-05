// Graficas del panel con Chart.js
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Legend,
  Tooltip,
} from 'chart.js';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Legend,
  Tooltip,
);

const COLOR_CORRIENTE = '#0284c7'; // sky-600
const COLOR_VOLTAJE = '#f59e0b'; // amber-500
const MAX_PUNTOS = 120; // 2 minutos a una lectura por segundo

// Configuracion comun: corriente en el eje izquierdo y voltaje en el derecho
function crearGrafica(canvas) {
  return new Chart(canvas, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        {
          label: 'Corriente (A)',
          data: [],
          borderColor: COLOR_CORRIENTE,
          backgroundColor: COLOR_CORRIENTE,
          yAxisID: 'y',
          pointRadius: 0,
          borderWidth: 2,
          tension: 0.2,
        },
        {
          label: 'Voltaje (V)',
          data: [],
          borderColor: COLOR_VOLTAJE,
          backgroundColor: COLOR_VOLTAJE,
          yAxisID: 'y1',
          pointRadius: 0,
          borderWidth: 2,
          tension: 0.2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } },
      scales: {
        x: { ticks: { maxTicksLimit: 6 }, grid: { display: false } },
        y: { position: 'left', title: { display: true, text: 'A' }, min: 0, suggestedMax: 0.3 },
        y1: {
          position: 'right',
          title: { display: true, text: 'V' },
          min: 0,
          suggestedMax: 5,
          grid: { drawOnChartArea: false },
        },
      },
    },
  });
}

const hora = (fecha) => new Date(fecha).toLocaleTimeString('es-MX');

// ---------- Grafica en tiempo real ----------
let graficaVivo = null;

export function iniciarGraficaVivo(canvas) {
  graficaVivo = crearGrafica(canvas);
}

export function agregarLectura(lectura) {
  if (!graficaVivo) return;
  const { labels, datasets } = graficaVivo.data;
  labels.push(hora(lectura.fecha));
  datasets[0].data.push(lectura.corriente);
  datasets[1].data.push(lectura.voltaje);
  if (labels.length > MAX_PUNTOS) {
    labels.shift();
    datasets.forEach((d) => d.data.shift());
  }
  graficaVivo.update();
}

// ---------- Grafica del historial de una corrida ----------
let graficaHistorial = null;

export function mostrarHistorial(canvas, lecturas) {
  if (!graficaHistorial) graficaHistorial = crearGrafica(canvas);
  const inicio = lecturas.length ? new Date(lecturas[0].fecha) : new Date();
  // En el historial el eje X son los segundos desde que empezo la corrida
  graficaHistorial.data.labels = lecturas.map(
    (l) => `${Math.round((new Date(l.fecha) - inicio) / 1000)} s`,
  );
  graficaHistorial.data.datasets[0].data = lecturas.map((l) => l.corriente);
  graficaHistorial.data.datasets[1].data = lecturas.map((l) => l.voltaje);
  graficaHistorial.update();
}
