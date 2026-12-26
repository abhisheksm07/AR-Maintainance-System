import express from 'express';
import MaintenanceProcedure from '../models/MaintenanceProcedure.js';
import MaintenanceHistory from '../models/MaintenanceHistory.js';
import Machine from '../models/Machine.js';
import FaultRecord from '../models/FaultRecord.js';
import TroubleshootGuide from '../models/TroubleshootGuide.js';
import { setSimulationScenario } from '../services/telemetryEngine.js';
import { requireAuth, isSessionOwnerOrAdmin } from '../middleware/authMiddleware.js';
import {
  createActiveSession,
  releaseMachineLock,
  hasOtherActiveSession
} from '../services/sessionGuard.js';

const router = express.Router();

async function restoreMachineStatusFromFaults(machineId) {
  const openFaults = await FaultRecord.find({ machineId, resolved: false })
    .select('severity')
    .lean();
  let status = 'OPERATIONAL';
  if (openFaults.some((fault) => fault.severity === 'CRITICAL')) {
    status = 'CRITICAL';
  } else if (openFaults.length > 0) {
    status = 'WARNING';
  }
  await Machine.updateOne({ machineId }, { $set: { status } });
}

// GET /api/maintenance/assists - Browse & filter troubleshooting guides across all machine types
router.get('/assists', async (req, res) => {
  try {
    const { machineId, category, severity, faultType, q } = req.query;
    const query = {};
    if (machineId && machineId !== 'ALL') query.machineId = machineId.trim().toUpperCase();
    if (category && category !== 'ALL') query.category = category.trim();
    if (severity && severity !== 'ALL') query.severity = severity.trim().toUpperCase();
    if (faultType && faultType !== 'ALL') query.faultType = faultType.trim().toUpperCase();
    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      query.$or = [
        { title: regex },
        { summary: regex },
        { symptoms: regex },
        { likelyCauses: regex },
        { immediateFixes: regex },
        { affectedComponentKey: regex },
        { faultType: regex },
        { category: regex }
      ];
    }

    const severityRank = { CRITICAL: 0, WARNING: 1, ADVISORY: 2 };
    const assists = (await TroubleshootGuide.find(query).lean()).sort((a, b) => {
      if (a.machineId !== b.machineId) return a.machineId.localeCompare(b.machineId);
      return (severityRank[a.severity] ?? 9) - (severityRank[b.severity] ?? 9);
    });

    res.json({ count: assists.length, assists });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load troubleshooting catalog', error: error.message });
  }
});

// GET /api/maintenance/procedures/:procedureCode
router.get('/procedures/:procedureCode', async (req, res) => {
  try {
    const procedure = await MaintenanceProcedure.findOne({
      procedureCode: req.params.procedureCode
    }).lean();
    if (!procedure) return res.status(404).json({ message: 'Procedure not found' });

    const machine = await Machine.findOne({ machineId: procedure.machineId }).lean();
    res.json({ procedure, machine });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load procedure', error: error.message });
  }
});

// GET /api/maintenance/history - Retrieve full maintenance audit trail
router.get('/history', async (req, res) => {
  try {
    const { machineId } = req.query;
    const query = machineId ? { machineId: machineId.toUpperCase() } : {};
    const history = await MaintenanceHistory.find(query).sort({ createdAt: -1 }).limit(50).lean();
    res.json({ count: history.length, history });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load maintenance history', error: error.message });
  }
});

// GET /api/maintenance/sessions/active?machineId= - Single IN_PROGRESS session lookup
router.get('/sessions/active', requireAuth, async (req, res) => {
  try {
    const machineId = String(req.query.machineId || '').trim().toUpperCase();
    if (!machineId) {
      return res.status(400).json({ message: 'machineId query parameter is required' });
    }
    const session = await MaintenanceHistory.findOne({
      machineId,
      status: 'IN_PROGRESS'
    })
      .sort({ createdAt: 1 })
      .lean();
    res.json({ session: session || null });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load active session', error: error.message });
  }
});

// POST /api/maintenance/sessions - Start a new maintenance session
router.post('/sessions', requireAuth, async (req, res) => {
  try {
    const { machineId, procedureCode, executionMode } = req.body;
    const normalizedMachineId = String(machineId || '').trim().toUpperCase();
    if (!normalizedMachineId || !procedureCode) {
      return res.status(400).json({ message: 'machineId and procedureCode are required' });
    }

    const procedure = await MaintenanceProcedure.findOne({ procedureCode }).lean();
    if (!procedure) {
      return res.status(404).json({ message: 'Procedure not found' });
    }
    if (String(procedure.machineId).toUpperCase() !== normalizedMachineId) {
      return res.status(400).json({ message: 'Procedure does not belong to the requested machine' });
    }

    const requestedMode = executionMode === undefined ? 'WEB' : executionMode;
    if (!['WEB', 'MOBILE'].includes(requestedMode)) {
      return res.status(400).json({ message: 'executionMode must be WEB or MOBILE' });
    }

    const result = await createActiveSession({
      machineId: normalizedMachineId,
      procedureCode,
      technicianName: req.user.name || req.user.email || 'Field Technician',
      technicianBadgeId: req.user.badgeId || 'TECH-000',
      executionMode: requestedMode
    });

    if (result.machineMissing) {
      return res.status(404).json({ message: 'Machine not found' });
    }
    if (result.conflict) {
      return res.status(409).json({
        message: 'An active maintenance session already exists for this machine',
        session: result.session
      });
    }

    await Machine.updateOne({ machineId: normalizedMachineId }, { $set: { status: 'MAINTENANCE' } });
    res.status(201).json({ session: result.session });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create maintenance session', error: error.message });
  }
});

// PATCH /api/maintenance/sessions/:sessionId/step - Record step completion with safety-gate enforcement
router.patch('/sessions/:sessionId/step', requireAuth, async (req, res) => {
  try {
    const { stepNumber, safetyVerified, notes } = req.body;
    const session = await MaintenanceHistory.findById(req.params.sessionId);
    if (!session) return res.status(404).json({ message: 'Maintenance session not found' });

    if (!isSessionOwnerOrAdmin(req, session)) {
      return res.status(403).json({ message: 'Only the assigned technician or an administrator can update this session' });
    }
    if (session.status !== 'IN_PROGRESS') {
      return res.status(409).json({
        message: `Session is ${session.status} and can no longer accept steps`,
        session
      });
    }

    const procedure = await MaintenanceProcedure.findOne({ procedureCode: session.procedureCode });
    if (!procedure) return res.status(404).json({ message: 'Procedure definition missing' });

    const targetStep = procedure.steps.find((s) => s.stepNumber === Number(stepNumber));
    if (!targetStep) return res.status(400).json({ message: 'Invalid step number' });

    // Enforce sequential safety gate: no step can be completed if an earlier safety-critical step is incomplete
    const priorUnverifiedSafety = procedure.steps.find(
      (s) =>
        s.stepNumber < targetStep.stepNumber &&
        s.isSafetyCritical &&
        !session.completedSteps.some((c) => c.stepNumber === s.stepNumber && c.safetyVerified)
    );
    if (priorUnverifiedSafety) {
      return res.status(403).json({
        message: `Safety Lock: Step ${priorUnverifiedSafety.stepNumber} (${priorUnverifiedSafety.title}) must be safety-verified before proceeding.`
      });
    }

    if (targetStep.isSafetyCritical && !safetyVerified) {
      return res.status(400).json({
        message: 'Explicit safety verification checkbox is required for this safety-critical step.'
      });
    }

    const alreadyDone = session.completedSteps.some((c) => c.stepNumber === targetStep.stepNumber);
    if (!alreadyDone) {
      session.completedSteps.push({
        stepNumber: targetStep.stepNumber,
        completedAt: new Date(),
        safetyVerified: Boolean(safetyVerified)
      });
    }

    if (notes) session.notes = notes;

    const completesProcedure =
      session.completedSteps.length >= procedure.steps.length && session.status === 'IN_PROGRESS';

    if (completesProcedure) {
      session.status = 'COMPLETED';
      session.completedAt = new Date();
    }

    await session.save();

    if (completesProcedure) {
      await releaseMachineLock(session.machineId, session._id);
      const otherActive = await hasOtherActiveSession(session.machineId, session._id);
      if (!otherActive) {
        await Machine.updateOne(
          { machineId: session.machineId },
          { $set: { status: 'OPERATIONAL' } }
        );
        await FaultRecord.updateMany(
          { machineId: session.machineId, resolved: false },
          { resolved: true, resolvedAt: new Date() }
        );
        setSimulationScenario(session.machineId, 'NORMAL');
      }
    }

    res.json({ session });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update maintenance progress', error: error.message });
  }
});

// PATCH /api/maintenance/sessions/:sessionId/abort - Owner/admin abandons an open session
router.patch('/sessions/:sessionId/abort', requireAuth, async (req, res) => {
  try {
    const session = await MaintenanceHistory.findById(req.params.sessionId);
    if (!session) return res.status(404).json({ message: 'Maintenance session not found' });

    if (!isSessionOwnerOrAdmin(req, session)) {
      return res.status(403).json({ message: 'Only the assigned technician or an administrator can abort this session' });
    }
    if (session.status === 'ABORTED') {
      return res.json({ session });
    }
    if (session.status === 'COMPLETED') {
      return res.status(409).json({ message: 'Completed sessions cannot be aborted', session });
    }

    session.status = 'ABORTED';
    await session.save();

    await releaseMachineLock(session.machineId, session._id);
    const otherActive = await hasOtherActiveSession(session.machineId, session._id);
    if (!otherActive) {
      await restoreMachineStatusFromFaults(session.machineId);
    }

    res.json({ session });
  } catch (error) {
    res.status(500).json({ message: 'Failed to abort maintenance session', error: error.message });
  }
});

export default router;
