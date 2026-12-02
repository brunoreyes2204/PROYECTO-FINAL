// Bibliotecas de node
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/*
 * Genera las etiquetas de Vite para el layout
 * EN DESARROLLO: se conecta al servidor de Vite
 * EN PRODUCCION: usa los archivos compilados de la carpeta dist
 */
export function viteAssets() {
  if (process.env.NODE_ENV !== 'production') {
    const viteDevServer = process.env.VITE_DEV_SERVER || 'http://localhost:5173';
    return `
    <script type="module" src="${viteDevServer}/@vite/client"></script>
    <script type="module" src="${viteDevServer}/main.js"></script>`;
  }

  // En produccion leemos el manifest que genera vite al compilar
  const manifestPath = join(__dirname, '..', '..', 'dist', '.vite', 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return '<!-- Falta compilar el front con npm run build -->';
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const mainEntry = manifest['main.js'];
  let tags = '';
  (mainEntry.css || []).forEach((cssFile) => {
    tags += `<link rel="stylesheet" href="/${cssFile}">\n`;
  });
  tags += `<script type="module" src="/${mainEntry.file}"></script>`;
  return tags;
}

// Registra el helper {{{viteAssets}}} en handlebars
export function registerViteHelper(hbs) {
  hbs.registerHelper('viteAssets', () => new hbs.SafeString(viteAssets()));
}
