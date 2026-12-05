import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { create as createHbsEngine } from 'express-handlebars';

import { registerViteHelper } from './vite.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configura handlebars como motor de vistas
export default function configureHandlebars(app) {
  // Vistas con extension .hbs y layout principal main
  const exphbs = createHbsEngine({
    extname: '.hbs',
    defaultLayout: 'main',
    helpers: {
      // {{fijo numero 2}} -> numero con 2 decimales (o "--" si no hay dato)
      fijo: (numero, decimales) => (typeof numero === 'number' ? numero.toFixed(decimales) : '--'),
    },
  });

  // Helper para cargar los archivos de vite
  registerViteHelper(exphbs.handlebars);

  app.engine('hbs', exphbs.engine);
  app.set('view engine', 'hbs');
  app.set('views', path.join(__dirname, '..', 'views'));
}
