// Importando winston
import winston, { format } from 'winston';
// Bibliotecas de node
import path from 'node:path';
import fs from 'node:fs';

const { combine, timestamp, printf, colorize, json } = format;

// Creando la carpeta de logs si no existe
const logDir = path.join(path.resolve(), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Formato para la consola (con colores)
const consoleFormat = combine(
  colorize({ all: true }),
  timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  printf((info) => `${info.level} 📐 ${info.timestamp} 📐 ${info.message}`),
);

// Formato para los archivos (JSON)
const fileFormat = combine(timestamp(), json());

// Creando el logger
const logger = winston.createLogger({
  level: 'debug',
  transports: [
    new winston.transports.Console({ format: consoleFormat }),
    // Todo lo que sea info o mas importante
    new winston.transports.File({
      filename: path.join(logDir, 'app.log'),
      level: 'info',
      maxsize: 5242880, // 5mb
      maxFiles: 2,
      format: fileFormat,
    }),
    // Solo errores
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      format: fileFormat,
    }),
  ],
});

export default logger;
