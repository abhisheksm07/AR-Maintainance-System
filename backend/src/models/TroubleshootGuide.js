import mongoose from 'mongoose';

const troubleshootGuideSchema = new mongoose.Schema(
  {
    guideCode: { type: String, required: true, unique: true },
    machineId: { type: String, required: true, index: true },
    category: { type: String, required: true, index: true },
    faultType: { type: String, required: true, index: true },
    severity: {
      type: String,
      enum: ['ADVISORY', 'WARNING', 'CRITICAL'],
      default: 'WARNING'
    },
    title: { type: String, required: true },
    summary: { type: String, required: true },
    symptoms: { type: [String], default: [] },
    likelyCauses: { type: [String], default: [] },
    quickChecks: { type: [String], default: [] },
    immediateFixes: { type: [String], default: [] },
    affectedComponentKey: { type: String, required: true },
    openInXray: { type: Boolean, default: false },
    openExploded: { type: Boolean, default: false },
    requiredPpe: { type: [String], default: [] },
    requiredTools: { type: [String], default: [] },
    safetyWarning: { type: String, required: true },
    estimatedMinutes: { type: Number, default: 20 },
    whenToEscalate: { type: String, required: true },
    recommendedProcedureCode: { type: String, default: '' }
  },
  { timestamps: true }
);

export default mongoose.model('TroubleshootGuide', troubleshootGuideSchema);
