import mongoose from 'mongoose';

const completedStepLogSchema = new mongoose.Schema(
  {
    stepNumber: { type: Number, required: true },
    label: { type: String, default: '' },
    stateChange: { type: String, default: '' },
    completedAt: { type: Date, default: Date.now },
    safetyVerified: { type: Boolean, default: false }
  },
  { _id: false }
);

const maintenanceHistorySchema = new mongoose.Schema(
  {
    machineId: { type: String, required: true, index: true },
    procedureCode: { type: String, required: true },
    technicianName: { type: String, required: true },
    technicianBadgeId: { type: String, default: 'TECH-000' },
    executionMode: {
      type: String,
      enum: ['WEB', 'MOBILE', 'UNITY_DIGITAL_TWIN', 'UNITY_AR', 'UNITY_VR'],
      default: 'WEB'
    },
    status: {
      type: String,
      enum: ['IN_PROGRESS', 'COMPLETED', 'ABORTED'],
      default: 'IN_PROGRESS'
    },
    completedSteps: { type: [completedStepLogSchema], default: [] },
    notes: { type: String, default: '' },
    completedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

maintenanceHistorySchema.index({ machineId: 1, status: 1 });

export default mongoose.model('MaintenanceHistory', maintenanceHistorySchema);

