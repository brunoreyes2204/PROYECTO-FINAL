// Funcion para manejar errores de la aplicacion
import createError from 'http-errors';
// Importar el framework Express
import express from 'express';
// Modulos para manejar rutas
import path, { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
// Cookies y logs de peticiones
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
// Motor de vistas
import { engine } from 'express-handlebars';

// Logger de la aplicacion
import logger from './lib/winston.js';
// Rutas de la aplicacion
import indexRouter from './routes/index.js';

// Creando variables de rutas
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Se crea la aplicacion Express
logger.info('🔨 Creando backend');
const app = express();

// Configurar el motor de vistas
app.engine('hbs', engine({ extname: '.hbs', defaultLayout: 'main' }));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// Middlewares
// morgan manda los logs de cada peticion a winston
app.use(morgan('dev', { stream: { write: (msg) => logger.http(msg.trim()) } }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Registrando las rutas
app.use('/', indexRouter);

// Si no existe la ruta mandamos un 404
app.use((req, res, next) => {
  next(createError(404));
});

// Manejador de errores
app.use((err, req, res, _next) => {
  if (!err.status || err.status >= 500) {
    logger.error(err.message);
  }
  res.locals.message = err.message;
  res.locals.error =
    req.app.get('env') === 'development' ? { status: err.status || 500, stack: err.stack } : {};
  res.status(err.status || 500);
  res.render('error');
});

export default app;
