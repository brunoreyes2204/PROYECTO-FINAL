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

// Rutas de la aplicacion
import indexRouter from './routes/index.js';

// Creando variables de rutas
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Se crea la aplicacion Express
const app = express();

// Configurar el motor de vistas
app.engine('hbs', engine({ extname: '.hbs', defaultLayout: 'main' }));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

// Middlewares
app.use(morgan('dev'));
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
  res.locals.message = err.message;
  res.locals.error =
    req.app.get('env') === 'development' ? { status: err.status || 500, stack: err.stack } : {};
  res.status(err.status || 500);
  res.render('error');
});

export default app;
