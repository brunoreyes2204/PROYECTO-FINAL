// Mongoose para trabajar con MongoDB
import mongoose from 'mongoose';
import logger from './winston.js';

// Se conecta a la base de datos usando la URI del .env
export default async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/monitor-bomba';

  mongoose.connection.on('disconnected', () => logger.warn('⚠️ MongoDB desconectado'));
  mongoose.connection.on('reconnected', () => logger.info('🍃 MongoDB reconectado'));

  await mongoose.connect(uri);
  logger.info(`🍃 Conectado a MongoDB (${mongoose.connection.name})`);
}
