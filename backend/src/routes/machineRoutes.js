import express from 'express';
import QRCode from 'qrcode';
import Machine from '../models/Machine.js';
import MaintenanceProcedure from '../models/MaintenanceProcedure.js';
import FaultRecord from '../models/FaultRecord.js';
import SensorReading from '../models/SensorReading.js';
import TroubleshootGuide from '../models/TroubleshootGuide.js';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

// GET /api/machines - List machines with search & category filters
router.get('/', async (req, res) => {
  try {
    const { search, category } = req.query;
    const query = {};
    if (category && category !== 'ALL') {
      query.category = category;
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [
        { machineId: regex },
        { name: regex },
        { modelNumber: regex },
        { location: regex },
        { qrIdentifier: regex }
      ];
    }
    const machines = await Machine.find(query).sort({ machineId: 1 }).lean();
    res.json({ count: machines.length, machines });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch machine library', error: error.message });
  }
});

// GET /api/machines/:machineId - Retrieve machine details, procedures, active faults & recent telemetry
router.get('/:machineId', async (req, res) => {
  try {
    const rawId = req.params.machineId.trim().toUpperCase();
    const machine = await Machine.findOne({
      $or: [{ machineId: rawId }, { qrIdentifier: rawId }]
    }).lean();

    if (!machine) {
      return res.status(404).json({ message: `Machine ${rawId} not found in registry` });
    }

    const [procedures, openFaults, recentReadings] = await Promise.all([
      MaintenanceProcedure.find({ machineId: machine.machineId }).lean(),
      FaultRecord.find({ machineId: machine.machineId, resolved: false }).sort({ createdAt: -1 }).lean(),
      SensorReading.find({ machineId: machine.machineId }).sort({ createdAt: -1 }).limit(15).lean()
    ]);

    res.json({ machine, procedures, openFaults, recentReadings: recentReadings.reverse() });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch machine details', error: error.message });
  }
});

// GET /api/machines/:machineId/assists - Problem-by-problem fixes & triage guides for a machine
router.get('/:machineId/assists', async (req, res) => {
  try {
    const rawId = req.params.machineId.trim().toUpperCase();
    const machine = await Machine.findOne({
      $or: [{ machineId: rawId }, { qrIdentifier: rawId }]
    }).lean();

    if (!machine) {
      return res.status(404).json({ message: `Machine ${rawId} not found in registry` });
    }

    const { faultType, q } = req.query;
    const query = { machineId: machine.machineId };
    if (faultType && faultType !== 'ALL') {
      query.faultType = faultType.trim().toUpperCase();
    }
    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      query.$or = [
        { title: regex },
        { summary: regex },
        { symptoms: regex },
        { likelyCauses: regex },
        { immediateFixes: regex },
        { affectedComponentKey: regex },
        { faultType: regex }
      ];
    }

    const [guides, openFaults] = await Promise.all([
      TroubleshootGuide.find(query).lean(),
      FaultRecord.find({ machineId: machine.machineId, resolved: false }).lean()
    ]);

    const activeFaultTypes = new Set(openFaults.map((f) => f.faultType));
    const severityRank = { CRITICAL: 0, WARNING: 1, ADVISORY: 2 };

    const sorted = guides
      .map((g) => ({
        ...g,
        isActiveFault: activeFaultTypes.has(g.faultType)
      }))
      .sort((a, b) => {
        if (a.isActiveFault !== b.isActiveFault) return a.isActiveFault ? -1 : 1;
        return (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9);
      });

    res.json({
      machineId: machine.machineId,
      count: sorted.length,
      assists: sorted
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load troubleshooting guides', error: error.message });
  }
});

// GET /api/machines/:machineId/qrcode - Generate PNG DataURL & SVG QR Code for machine identification
router.get('/:machineId/qrcode', async (req, res) => {
  try {
    const machineId = req.params.machineId.trim().toUpperCase();
    const machine = await Machine.findOne({ machineId }).lean();
    if (!machine) {
      return res.status(404).json({ message: `Machine ${machineId} not found` });
    }

    const qrPayload = JSON.stringify({
      system: 'INDUSXR',
      machineId: machine.machineId,
      qrIdentifier: machine.qrIdentifier
    });

    const dataUrl = await QRCode.toDataURL(qrPayload, {
      width: 320,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' }
    });

    res.json({
      machineId: machine.machineId,
      qrIdentifier: machine.qrIdentifier,
      qrPayload,
      dataUrl
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to generate QR code', error: error.message });
  }
});

// POST /api/machines - Admin machine registration
router.post('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const payload = req.body;
    const machineId = (payload.machineId || '').trim().toUpperCase();
    if (!machineId || !payload.name || !payload.category || !payload.modelNumber) {
      return res.status(400).json({ message: 'machineId, name, category, and modelNumber are required' });
    }

    const exists = await Machine.findOne({ machineId });
    if (exists) {
      return res.status(409).json({ message: `Machine ID ${machineId} already exists` });
    }

    const created = await Machine.create({
      ...payload,
      machineId,
      qrIdentifier: payload.qrIdentifier || machineId
    });

    // Clone baseline procedure template for newly registered machines if none exist
    const existingProc = await MaintenanceProcedure.findOne({ machineId });
    if (!existingProc) {
      await MaintenanceProcedure.create({
        procedureCode: `PROC-${machineId}-INSPECT-01`,
        machineId,
        faultType: 'GENERAL_INSPECTION',
        title: `${created.name} Preventive Inspection & Overheat Check`,
        estimatedMinutes: 30,
        requiredTools: ['LOTO Padlock Kit', 'Digital Multimeter', 'IR Thermometer'],
        steps: [
          {
            stepNumber: 1,
            title: 'Power Isolation & LOTO Verification',
            instructions: 'Isolate main power supply and verify zero energy before opening enclosure.',
            safetyPrecautions: 'MANDATORY LOTO verification required.',
            isSafetyCritical: true,
            associatedComponentKey: created.components?.[0]?.componentKey || 'MotorCasing',
            animationTrigger: 'OPEN_TERMINAL_BOX'
          },
          {
            stepNumber: 2,
            title: 'Sub-Component Thermal & Mechanical Check',
            instructions: 'Inspect primary drive components and cooling assembly in AR/3D Digital Twin.',
            safetyPrecautions: 'Ensure all rotating parts are stationary.',
            isSafetyCritical: false,
            associatedComponentKey: created.components?.[1]?.componentKey || 'CoolingFan',
            animationTrigger: 'EXPLODE_INTERNAL_CORE'
          }
        ]
      });
    }

    res.status(201).json({ machine: created });
  } catch (error) {
    res.status(500).json({ message: 'Failed to register machine', error: error.message });
  }
});

// PATCH /api/machines/:machineId/thresholds - Update fault detection thresholds
router.patch('/:machineId/thresholds', requireAuth, requireAdmin, async (req, res) => {
  try {
    const machineId = req.params.machineId.toUpperCase();
    const machine = await Machine.findOne({ machineId });
    if (!machine) return res.status(404).json({ message: 'Machine not found' });

    machine.sensorConfig.thresholds = {
      ...machine.sensorConfig.thresholds.toObject(),
      ...req.body
    };
    await machine.save();
    res.json({ machine });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update thresholds', error: error.message });
  }
});

// DELETE /api/machines/:machineId - Admin remove machine
router.delete('/:machineId', requireAuth, requireAdmin, async (req, res) => {
  try {
    const machineId = req.params.machineId.toUpperCase();
    await Machine.deleteOne({ machineId });
    res.json({ message: `Deleted ${machineId}` });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete machine', error: error.message });
  }
});

export default router;
