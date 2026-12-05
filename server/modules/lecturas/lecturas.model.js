import mongoose from 'mongoose';

// Esquema de una lectura de los sensores de la bomba
const lecturaSchema = new mongoose.Schema({
  dispositivo: { type: String, required: true },
  corrida: { type: String, required: true },
  fecha: { type: Date, default: Date.now },
  // Estado del relay (bomba prendida o apagada)
  bomba: { type: Boolean, default: false },
  // Variables medidas
  corriente: { type: Number, required: true },
  temperatura: { type: Number, required: true },
  voltaje: { type: Number, required: true },
  unidades: {
    corriente: { type: String, default: 'A' },
    temperatura: { type: String, default: '°C' },
    voltaje: { type: String, default: 'V' },
  },
  // Resultado de los detectores
  deteccion: {
    umbral: { type: Boolean, default: false },
    zscore: { type: Boolean, default: false },
    ewma: { type: Boolean, default: false },
  },
});

const Lectura = mongoose.model('Lectura', lecturaSchema);

export default Lectura;
