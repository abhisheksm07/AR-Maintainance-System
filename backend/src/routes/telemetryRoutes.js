import express from 'express';
import Machine from '../models/Machine.js';
import FaultRecord from '../models/FaultRecord.js';
import SensorReading from '../models/SensorReading.js';
import MaintenanceHistory from '../models/MaintenanceHistory.js';
import {
  setSimulationScenario,
  getSimulationScenario,
  evaluateAndRecordTelemetry
} from '../services/telemetryEngine.js';
import { getDatasetInfo, getNextReplaySample } from '../data/benchmarkDatasets.js';
import {
  requireAuth,
  requireAuthOrUnityLaunchToken
} from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/:machineId', async (req, res) => {
  try {
    const machineId = req.params.machineId.toUpperCase();
    const [readings, faults] = await Promise.all([
      SensorReading.find({ machineId }).sort({ createdAt: -1 }).limit(20).lean(),
      FaultRecord.find({ machineId }).sort({ createdAt: -1 }).limit(20).lean()
    ]);

    res.json({
      machineId,
      scenario: getSimulationScenario(machineId),
      datasetInfo: getDatasetInfo(machineId),
      readings: readings.reverse(),
      faults
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch telemetry', error: error.message });
  }
});

router.get('/:machineId/dataset-info', (req, res) => {
  const machineId = req.params.machineId.toUpperCase();
  res.json({ machineId, datasetInfo: getDatasetInfo(machineId) });
});

router.post('/:machineId/simulate', requireAuth, async (req, res) => {
  try {
    const machineId = req.params.machineId.toUpperCase();
    const { scenario } = req.body;
    const allowed = ['NORMAL', 'OVERHEAT', 'BEARING_WEAR', 'OVERLOAD'];
    if (!allowed.includes(scenario)) {
      return res.status(400).json({ message: `Scenario must be one of: ${allowed.join(', ')}` });
    }
    setSimulationScenario(machineId, scenario);

    const machine = await Machine.findOne({ machineId });
    if (machine) {
      const ratedRpm = machine.specifications?.ratedRpm || 1480;
      const sample = getNextReplaySample(machineId, scenario, ratedRpm);

      await evaluateAndRecordTelemetry(machine, sample, req.app.get('io'));
    }

    res.json({ machineId, scenario, datasetInfo: getDatasetInfo(machineId) });
  } catch (error) {
    res.status(500).json({ message: 'Failed to set simulation scenario', error: error.message });
  }
});

router.patch('/faults/:faultId/resolve', requireAuth, async (req, res) => {
  try {
    const fault = await FaultRecord.findByIdAndUpdate(
      req.params.faultId,
      { resolved: true, resolvedAt: new Date() },
      { new: true }
    );
    if (!fault) return res.status(404).json({ message: 'Fault record not found' });

    const remainingOpen = await FaultRecord.countDocuments({
      machineId: fault.machineId,
      resolved: false
    });
    if (remainingOpen === 0) {
      await Machine.updateOne({ machineId: fault.machineId }, { status: 'OPERATIONAL' });
    }

    res.json({ fault });
  } catch (error) {
    res.status(500).json({ message: 'Failed to resolve fault', error: error.message });
  }
});

router.patch(
  '/:machineId/faults/resolve-component',
  requireAuthOrUnityLaunchToken,
  async (req, res) => {
  try {
    const machineId = req.params.machineId.toUpperCase();
    const { componentKey, resolutionNotes, completedSteps } = req.body;

    let technicianName;
    let technicianBadgeId;
    let executionMode;
    if (req.authKind === 'unity') {
      const tokenMachineId = String(req.unitySession.machineId || '').toUpperCase();
      if (tokenMachineId !== machineId) {
        return res.status(403).json({ message: 'Unity launch token does not match this machine' });
      }
      technicianName = req.unitySession.technicianName || 'Unity Technician';
      technicianBadgeId = req.unitySession.badgeId || 'UNITY';
      executionMode = `UNITY_${req.unitySession.mode}`;
    } else {
      technicianName = req.user.name || req.user.email || 'Field Technician';
      technicianBadgeId = req.user.badgeId || 'TECH-000';
      executionMode = 'WEB';
    }

    if (!componentKey) {
      return res.status(400).json({ message: 'componentKey is required' });
    }

    const activeFaults = await FaultRecord.find({
      machineId,
      affectedComponentKey: componentKey,
      resolved: false
    }).lean();

    const updateResult = await FaultRecord.updateMany(
      { machineId, affectedComponentKey: componentKey, resolved: false },
      {
        $set: {
          resolved: true,
          resolvedAt: new Date(),
          ...(resolutionNotes ? { resolutionNotes } : {})
        }
      }
    );

    let auditRecord = null;
    if (activeFaults.length > 0) {
      const faultSummary = activeFaults
        .map((f) => `${f.faultType} (${f.observedValue} vs ${f.thresholdValue})`)
        .join(', ');
      const procedureCode =
        activeFaults.find((f) => f.recommendedProcedureCode)?.recommendedProcedureCode ||
        `FAULT-FIX-${componentKey.toUpperCase()}`;

      const stepsArr = Array.isArray(completedSteps) && completedSteps.length > 0 ? completedSteps : [
        { stepNumber: 1, label: 'Isolate & LOTO', stateChange: 'Power isolated', completedAt: new Date(), safetyVerified: true },
        { stepNumber: 2, label: 'Repair Component', stateChange: 'Component serviced', completedAt: new Date(), safetyVerified: true },
        { stepNumber: 3, label: 'Verify & Save Audit', stateChange: 'Verification complete', completedAt: new Date(), safetyVerified: true }
      ];

      const stateChangeTimeline = stepsArr
        .map((s) => `Step ${s.stepNumber} (${s.label || 'Step'}): ${s.stateChange || 'Completed'}`)
        .join(' | ');

      const finalNotes = `${resolutionNotes || 'Resolved component fault'} | Component: ${componentKey} | Cleared: ${faultSummary} | Steps: ${stateChangeTimeline}`;

      auditRecord = await MaintenanceHistory.create({
        machineId,
        procedureCode,
        technicianName,
        technicianBadgeId,
        executionMode,
        status: 'COMPLETED',
        completedSteps: stepsArr.map(s => ({
          stepNumber: s.stepNumber || 1,
          label: s.label || '',
          stateChange: s.stateChange || '',
          completedAt: s.completedAt ? new Date(s.completedAt) : new Date(),
          safetyVerified: s.safetyVerified !== undefined ? s.safetyVerified : true
        })),
        notes: finalNotes,
        completedAt: new Date()
      });
    }

    const remainingOpen = await FaultRecord.countDocuments({
      machineId,
      resolved: false
    });
    if (remainingOpen === 0) {
      await Machine.updateOne({ machineId }, { status: 'OPERATIONAL' });
      setSimulationScenario(machineId, 'NORMAL');
    }
    const io = req.app.get('io');
    if (io && auditRecord) {
      io.emit('audit:created', auditRecord);
    }

    res.json({
      message: 'Component faults resolved successfully',
      machineId,
      componentKey,
      updateResult,
      auditRecord,
      remainingOpen
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to resolve component faults', error: error.message });
  }
  }
);

router.get('/:machineId/live', async (req, res) => {
  try {
    const { machineId } = req.params;
    const [latestReading, activeFaults] = await Promise.all([
      SensorReading.findOne({ machineId }).sort({ timestamp: -1 }).lean(),
      FaultRecord.find({ machineId, resolved: false }).sort({ detectedAt: -1 }).limit(3).lean()
    ]);

    res.json({
      machineId,
      reading: latestReading || null,
      activeFaults
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch live telemetry', error: err.message });
  }
});

export default router;

