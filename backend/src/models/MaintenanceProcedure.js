import mongoose from 'mongoose';

const stepSchema = new mongoose.Schema(
  {
    stepNumber: { type: Number, required: true },
    title: { type: String, required: true },
    instructions: { type: String, required: true },
    detailedSteps: { type: [String], default: [] },
    dos: { type: [String], default: [] },
    donts: { type: [String], default: [] },
    requiredPpe: { type: [String], default: [] },
    expectedMeasurement: { type: String, default: '' },
    safetyPrecautions: { type: String, required: true },
    isSafetyCritical: { type: Boolean, default: false },
    associatedComponentKey: { type: String, required: true },
    animationTrigger: { type: String, default: '' }
  },
  { _id: false }
);

const maintenanceProcedureSchema = new mongoose.Schema(
  {
    procedureCode: { type: String, required: true, unique: true },
    machineId: { type: String, required: true, index: true },
    faultType: { type: String, required: true },
    title: { type: String, required: true },
    estimatedMinutes: { type: Number, default: 30 },
    requiredTools: { type: [String], default: [] },
    steps: { type: [stepSchema], default: [] }
  },
  { timestamps: true }
);

export default mongoose.model('MaintenanceProcedure', maintenanceProcedureSchema);
