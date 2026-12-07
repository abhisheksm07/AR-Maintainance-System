import express from 'express';
import Machine from '../models/Machine.js';
import FaultRecord from '../models/FaultRecord.js';
import SensorReading from '../models/SensorReading.js';
import {
  setSimulationScenario,
  getSimulationScenario,
  evaluateAndRecordTelemetry
} from '../services/telemetryEngine.js';

const router = express.Router();

// GET /api/telemetry/:machineId - Latest readings + active faults + simulation scenario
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
      readings: readings.reverse(),
      faults
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch telemetry', error: error.message });
  }
});

// POST /api/telemetry/:machineId/simulate - Switch simulation scenario (NORMAL | OVERHEAT | BEARING_WEAR | OVERLOAD)
router.post('/:machineId/simulate', async (req, res) => {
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
      const sample =
        scenario === 'OVERHEAT'
          ? { temperatureC: 86.5, rpm: ratedRpm - 115, vibrationMmS: 3.6, torqueNm: 52 }
          : scenario === 'BEARING_WEAR'
          ? { temperatureC: 72.0, rpm: ratedRpm - 40, vibrationMmS: 6.8, torqueNm: 51 }
          : scenario === 'OVERLOAD'
          ? { temperatureC: 70.5, rpm: ratedRpm - 165, vibrationMmS: 3.1, torqueNm: 76.4 }
          : { temperatureC: 56.2, rpm: ratedRpm, vibrationMmS: 1.75, torqueNm: 48.0 };

      await evaluateAndRecordTelemetry(machine, sample, req.app.get('io'));
    }

    res.json({ machineId, scenario });
  } catch (error) {
    res.status(500).json({ message: 'Failed to set simulation scenario', error: error.message });
  }
});

// PATCH /api/telemetry/faults/:faultId/resolve - Mark fault resolved
router.patch('/faults/:faultId/resolve', async (req, res) => {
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
// PATCH /api/telemetry/:machineId/faults/resolve-component - Mark unresolved FaultRecord documents matching machineId and req.body.componentKey as resolved: true with resolvedAt and resolutionNotes
router.patch('/:machineId/faults/resolve-component', async (req, res) => {
  try {
    const machineId = req.params.machineId.toUpperCase();
    const { componentKey, resolutionNotes } = req.body;
    if (!componentKey) {
      return res.status(400).json({ message: 'componentKey is required' });
    }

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

    const remainingOpen = await FaultRecord.countDocuments({
      machineId,
      resolved: false
    });
    if (remainingOpen === 0) {
      await Machine.updateOne({ machineId }, { status: 'OPERATIONAL' });
    }

    res.json({
      message: 'Component faults resolved successfully',
      machineId,
      componentKey,
      updateResult,
      remainingOpen
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to resolve component faults', error: error.message });
  }
});

// GET /api/telemetry/:machineId/live - Latest sensor packet + active unacknowledged faults for Unity Digital Twin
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
