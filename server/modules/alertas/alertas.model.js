import mongoose from 'mongoose';

// Esquema de una alerta (evento anomalo detectado)
const alertaSchema = new mongoose.Schema({
  dispositivo: { type: String, required: true },
  corrida: { type: String, required: true },
  fecha: { type: Date, default: Date.now },
  // Que metodo la detecto: umbral, zscore o ewma
  metodo: { type: String, enum: ['umbral', 'zscore', 'ewma'], required: true },
  variable: { type: String, required: true },
  valor: { type: Number, required: true },
  mensaje: { type: String },
  // Parametros que se usaron en el detector
  config: { type: Object },
});

const Alerta = mongoose.model('Alerta', alertaSchema);

export default Alerta;
