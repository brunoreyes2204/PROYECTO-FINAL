#!/usr/bin/env node

// Cargando las variables del archivo .env
import 'dotenv/config';
// Importando Debug y el servidor http de node
import createDebug from 'debug';
import http from 'node:http';
import app from '../app.js';
import connectDB from '../lib/mongo.js';
import { conectarMQTT } from '../lib/mqtt.js';
import { procesarTelemetria, procesarEstado } from '../modules/telemetria/telemetria.service.js';
import logger from '../lib/winston.js';

// Creando el objeto debug
const debug = createDebug('monitor-bomba:server');

// Puerto donde escucha el servidor
const port = process.env.PORT || 3000;
app.set('port', port);

// Creando el servidor HTTP
const server = http.createServer(app);

// Manejo de errores al levantar el servidor
function onError(error) {
  if (error.syscall !== 'listen') {
    throw error;
  }
  if (error.code === 'EADDRINUSE') {
    debug(`El puerto ${port} ya esta en uso`);
    process.exit(1);
  }
  throw error;
}

// Cuando el servidor ya esta escuchando
function onListening() {
  logger.info(`💻 Escuchando en http://localhost:${port}`);
}

// Primero conectamos la base de datos y luego levantamos el servidor
try {
  await connectDB();
} catch (error) {
  logger.error(`No se pudo conectar a MongoDB: ${error.message}`);
  process.exit(1);
}

// Nos suscribimos a los temas del ESP32
conectarMQTT({ telemetria: procesarTelemetria, estado: procesarEstado });

server.listen(port);
server.on('error', onError);
server.on('listening', onListening);
