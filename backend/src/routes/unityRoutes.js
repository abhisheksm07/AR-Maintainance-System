import express from 'express';
import jwt from 'jsonwebtoken';
import Machine from '../models/Machine.js';
import MaintenanceProcedure from '../models/MaintenanceProcedure.js';
import MaintenanceHistory from '../models/MaintenanceHistory.js';
import FaultRecord from '../models/FaultRecord.js';
import { requireAuth, verifyUnityLaunchToken } from '../middleware/authMiddleware.js';

const router = express.Router();

// Stores the most recently issued Unity launch session in memory for seamless Editor Play-mode handoff
let latestLaunchSession = null;

// GET /api/unity/latest-session - Returns the latest launch token issued by the web portal
router.get('/latest-session', (req, res) => {
  if (!latestLaunchSession) {
    return res.status(404).json({
      message: 'No active Unity launch session yet. Click Launch Unity Digital Twin in the web portal.'
    });
  }
  res.json(latestLaunchSession);
});

// POST /api/unity/launch-token - Issue short-lived 15-minute launch token for Unity XR client
router.post('/launch-token', requireAuth, async (req, res) => {
  try {
    const { machineId, procedureCode, mode } = req.body;
    const upperId = (machineId || 'MACHINE-001').toUpperCase();
    const machine = await Machine.findOne({ machineId: upperId }).lean();
    if (!machine) return res.status(404).json({ message: 'Machine not found' });

    const validModes = ['DIGITAL_TWIN', 'AR', 'VR'];
    const selectedMode = validModes.includes(mode) ? mode : 'DIGITAL_TWIN';

    // Create active MaintenanceHistory session so Unity progress updates attach directly to MongoDB
    const session = await MaintenanceHistory.create({
      machineId: upperId,
      procedureCode: procedureCode || 'PROC-MTR-OVERHEAT-01',
      technicianName: req.user.name,
      technicianBadgeId: req.user.badgeId,
      executionMode: `UNITY_${selectedMode}`,
      status: 'IN_PROGRESS',
      completedSteps: []
    });

    const launchToken = jwt.sign(
      {
        machineId: upperId,
        procedureCode: procedureCode || 'PROC-MTR-OVERHEAT-01',
        mode: selectedMode,
        sessionId: session._id.toString(),
        technicianName: req.user.name,
        badgeId: req.user.badgeId
      },
      process.env.UNITY_LAUNCH_SECRET || 'indusxr_unity_bridge_secret_2026',
      { expiresIn: '15m' }
    );

    const deepLinkUri = `indusxr://launch?token=${launchToken}&api=${encodeURIComponent(
      `http://localhost:${process.env.PORT || 5000}/api`
    )}`;

    latestLaunchSession = {
      launchToken,
      deepLinkUri,
      sessionId: session._id,
      machineId: upperId,
      procedureCode: procedureCode || 'PROC-MTR-OVERHEAT-01',
      mode: selectedMode,
      issuedAt: new Date().toISOString()
    };

    res.json({
      launchToken,
      deepLinkUri,
      sessionId: session._id,
      expiresInSeconds: 900
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to generate Unity launch token', error: error.message });
  }
});

// GET /api/unity/bootstrap - Hydrate Unity scene with full machine, components, active faults & procedure steps
router.get('/bootstrap', verifyUnityLaunchToken, async (req, res) => {
  try {
    const { machineId, procedureCode, mode, sessionId, technicianName } = req.unitySession;
    const [machine, procedure, openFaults, session] = await Promise.all([
      Machine.findOne({ machineId }).lean(),
      MaintenanceProcedure.findOne({ procedureCode }).lean(),
      FaultRecord.find({ machineId, resolved: false }).lean(),
      MaintenanceHistory.findById(sessionId).lean()
    ]);

    if (!machine) return res.status(404).json({ message: 'Target machine not found' });

    res.json({
      sessionId,
      mode,
      technicianName,
      machine,
      procedure,
      openFaults,
      session
    });
  } catch (error) {
    res.status(500).json({ message: 'Unity bootstrap failed', error: error.message });
  }
});

// POST /api/unity/progress - Receive step completions from Unity C# client
router.post('/progress', verifyUnityLaunchToken, async (req, res) => {
  try {
    const { sessionId } = req.unitySession;
    const { stepNumber, safetyVerified, notes } = req.body;

    const session = await MaintenanceHistory.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });

    const procedure = await MaintenanceProcedure.findOne({ procedureCode: session.procedureCode });
    if (!session.completedSteps.some((s) => s.stepNumber === Number(stepNumber))) {
      session.completedSteps.push({
        stepNumber: Number(stepNumber),
        completedAt: new Date(),
        safetyVerified: Boolean(safetyVerified)
      });
    }
    if (notes) session.notes = notes;

    if (procedure && session.completedSteps.length >= procedure.steps.length) {
      session.status = 'COMPLETED';
      session.completedAt = new Date();
      await Machine.updateOne({ machineId: session.machineId }, { status: 'OPERATIONAL' });
    }

    await session.save();

    const io = req.app.get('io');
    if (io) {
      io.emit('maintenance:progress', {
        sessionId: session._id,
        machineId: session.machineId,
        completedSteps: session.completedSteps,
        status: session.status
      });
    }

    res.json({ ok: true, session });
  } catch (error) {
    res.status(500).json({ message: 'Failed to sync Unity progress', error: error.message });
  }
});
// GET /api/unity/latest-dev-session - Allows Unity Editor to auto-connect without manual token copy-paste
router.get('/latest-dev-session', async (req, res) => {
  try {
    const latest = await MaintenanceHistory.findOne({ status: 'IN_PROGRESS' })
      .sort({ createdAt: -1 })
      .lean();
    const machineId = latest?.machineId || 'MACHINE-001';
    const procedureCode = latest?.procedureCode || 'PROC-MTR-OVERHEAT-01';
    const mode = (latest?.executionMode || 'UNITY_DIGITAL_TWIN').replace('UNITY_', '');

    const session = latest || await MaintenanceHistory.create({
      machineId,
      procedureCode,
      technicianName: 'Senior Field Technician',
      technicianBadgeId: 'TECH-104',
      executionMode: `UNITY_${mode}`,
      status: 'IN_PROGRESS',
      completedSteps: []
    });

    const launchToken = jwt.sign(
      {
        machineId,
        procedureCode,
        mode,
        sessionId: session._id.toString(),
        technicianName: session.technicianName,
        badgeId: session.technicianBadgeId
      },
      process.env.UNITY_LAUNCH_SECRET || 'indusxr_unity_bridge_secret_2026',
      { expiresIn: '1h' }
    );

    res.json({ launchToken });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch dev session', error: err.message });
  }
});
export default router;
