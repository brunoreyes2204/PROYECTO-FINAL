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
// Configuracion de handlebars
import configureHandlebars from '#server/lib/handlebars.js';
// Logger de la aplicacion
import logger from '#server/lib/winston.js';
// Rutas de la aplicacion
// eslint-disable-next-line import-x/no-rename-default
import indexRouter from '#routes/index.js';
import usersRouter from '#routes/users.js';
import apiRouter from '#routes/api.js';

// Creando variables de rutas
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Se crea la aplicacion Express
logger.info('🔨 Creando backend');
const app = express();

// Configurar el motor de vistas
configureHandlebars(app);

// Middlewares
// morgan manda los logs de cada peticion a winston
app.use(morgan('dev', { stream: { write: (msg) => logger.http(msg.trim()) } }));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// En produccion servimos el front compilado por vite
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'dist')));
}
app.use(express.static(path.join(__dirname, '..', 'public')));

// Registrando las rutas
app.use('/', indexRouter);
app.use('/users', usersRouter);
app.use('/api', apiRouter);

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
