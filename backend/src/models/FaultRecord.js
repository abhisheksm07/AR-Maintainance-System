import mongoose from 'mongoose';

const faultRecordSchema = new mongoose.Schema(
  {
    machineId: { type: String, required: true, index: true },
    faultType: { type: String, required: true },
    severity: { type: String, enum: ['WARNING', 'CRITICAL'], required: true },
    parameterName: { type: String, required: true },
    observedValue: { type: Number, required: true },
    thresholdValue: { type: Number, required: true },
    affectedComponentKey: { type: String, required: true },
    recommendedGuideCode: { type: String, default: '' },
    recommendedProcedureCode: { type: String, required: true },
    source: {
      type: String,
      enum: ['SIMULATED', 'HARDWARE', 'BENCHMARK_TRACE', 'REAL_DATASET'],
      default: 'BENCHMARK_TRACE'
    },
    datasetRef: { type: String, default: '' },
    resolved: { type: Boolean, default: false },
    resolvedAt: { type: Date, default: null },
    resolutionNotes: { type: String, default: '' }
  },
  { timestamps: true }
);

export default mongoose.model('FaultRecord', faultRecordSchema);
