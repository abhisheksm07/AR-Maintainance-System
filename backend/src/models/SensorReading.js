import mongoose from 'mongoose';

const sensorReadingSchema = new mongoose.Schema(
  {
    machineId: { type: String, required: true, index: true },
    source: {
      type: String,
      enum: ['SIMULATED', 'HARDWARE', 'BENCHMARK_TRACE', 'REAL_DATASET'],
      required: true,
      default: 'BENCHMARK_TRACE'
    },
    datasetRef: { type: String, default: '' },
    temperatureC: { type: Number, required: true },
    rpm: { type: Number, required: true },
    vibrationMmS: { type: Number, required: true },
    torqueNm: { type: Number, required: true },
    operatingStatus: {
      type: String,
      enum: ['NORMAL', 'WARNING', 'CRITICAL'],
      default: 'NORMAL'
    }
  },
  { timestamps: true }
);

export default mongoose.model('SensorReading', sensorReadingSchema);
