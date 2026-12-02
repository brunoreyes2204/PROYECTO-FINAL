#!/usr/bin/env node

// Importando Debug y el servidor http de node
import createDebug from 'debug';
import http from 'node:http';
import app from '../app.js';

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
  debug(`💻 Escuchando en el puerto ${port}`);
}

server.listen(port);
server.on('error', onError);
server.on('listening', onListening);
