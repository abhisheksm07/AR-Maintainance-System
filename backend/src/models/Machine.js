import mongoose from 'mongoose';

const componentSchema = new mongoose.Schema(
  {
    componentKey: { type: String, required: true },
    name: { type: String, required: true },
    partNumber: { type: String, required: true },
    material: { type: String, default: 'Industrial Alloy' },
    description: { type: String, required: true },
    normalOperatingRange: { type: String, default: '' }
  },
  { _id: false }
);

const sensorThresholdSchema = new mongoose.Schema(
  {
    temperatureMaxC: { type: Number, default: 75 },
    rpmMin: { type: Number, default: 1400 },
    rpmMax: { type: Number, default: 1550 },
    vibrationMaxMmS: { type: Number, default: 4.5 },
    torqueMaxNm: { type: Number, default: 65 }
  },
  { _id: false }
);

const machineSchema = new mongoose.Schema(
  {
    machineId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    modelNumber: { type: String, required: true, trim: true },
    manufacturer: { type: String, default: 'ABB Industrial Drives' },
    location: { type: String, default: 'Plant Floor - Bay 1' },
    industrySector: { type: String, default: 'General Manufacturing' },
    useCases: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['OPERATIONAL', 'WARNING', 'CRITICAL', 'MAINTENANCE'],
      default: 'OPERATIONAL'
    },
    specifications: {
      ratedPowerKw: { type: Number, required: true },
      voltageV: { type: Number, required: true },
      frequencyHz: { type: Number, default: 50 },
      ratedRpm: { type: Number, required: true },
      insulationClass: { type: String, default: 'Class F' },
      ipRating: { type: String, default: 'IP55' }
    },
    components: { type: [componentSchema], default: [] },
    assets: {
      modelUrl: { type: String, default: '/assets/models/electric_induction_motor.glb' },
      arMarkerUrl: { type: String, default: '/assets/markers/machine_001_marker.png' },
      unityPrefabKey: { type: String, default: 'ElectricInductionMotor' }
    },
    qrIdentifier: { type: String, required: true, unique: true },
    activeSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaintenanceHistory',
      default: null
    },
    sensorConfig: {
      mode: { type: String, enum: ['SIMULATED', 'HARDWARE'], default: 'SIMULATED' },
      pollingIntervalMs: { type: Number, default: 3000 },
      thresholds: { type: sensorThresholdSchema, default: () => ({}) }
    }
  },
  { timestamps: true }
);

export default mongoose.model('Machine', machineSchema);
