import express from 'express';
import jwt from 'jsonwebtoken';
import Machine from '../models/Machine.js';
import MaintenanceProcedure from '../models/MaintenanceProcedure.js';
import MaintenanceHistory from '../models/MaintenanceHistory.js';
import FaultRecord from '../models/FaultRecord.js';
import TroubleshootGuide from '../models/TroubleshootGuide.js';
import {
  requireAuth,
  verifyUnityLaunchToken,
  getUnityLaunchSecret
} from '../middleware/authMiddleware.js';
import {
  createActiveSession,
  releaseMachineLock,
  hasOtherActiveSession
} from '../services/sessionGuard.js';
import { setSimulationScenario } from '../services/telemetryEngine.js';
import { getDatasetInfo } from '../data/benchmarkDatasets.js';

const router = express.Router();

const VALID_UNITY_MODES = ['DIGITAL_TWIN', 'AR', 'VR'];

// Stores the most recently issued Unity launch session in memory for live Editor Play-Mode handoff
let latestLaunchSession = null;
let lastLaunchSeq = Date.now();
let lastUnityHeartbeat = null;

const HEARTBEAT_TTL_MS = 10000;

function blockInProduction(req, res, next) {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ message: 'Not found' });
  }
  next();
}

function normalizeUnityMode(executionMode) {
  const suffix = String(executionMode || '').startsWith('UNITY_')
    ? String(executionMode).slice('UNITY_'.length)
    : '';
  return VALID_UNITY_MODES.includes(suffix) ? suffix : 'DIGITAL_TWIN';
}

function getUnityStatusSnapshot() {
  const ageMs = lastUnityHeartbeat ? Date.now() - lastUnityHeartbeat.receivedAtMs : null;
  const connected = ageMs !== null && ageMs <= HEARTBEAT_TTL_MS;
  return {
    connected,
    ageMs,
    heartbeat: lastUnityHeartbeat
      ? {
          sessionId: lastUnityHeartbeat.sessionId,
          machineId: lastUnityHeartbeat.machineId,
          mode: lastUnityHeartbeat.mode,
          clientKind: lastUnityHeartbeat.clientKind,
          lastSeenAt: lastUnityHeartbeat.lastSeenAt
        }
      : null,
    latestSession: latestLaunchSession
      ? {
          launchSeq: latestLaunchSession.launchSeq,
          sessionId: latestLaunchSession.sessionId,
          machineId: latestLaunchSession.machineId,
          procedureCode: latestLaunchSession.procedureCode,
          mode: latestLaunchSession.mode,
          issuedAt: latestLaunchSession.issuedAt
        }
      : null
  };
}

// GET /api/unity/status - Live 2-way connection status shown on the web portal Launch drawer
router.get('/status', (req, res) => {
  res.json(getUnityStatusSnapshot());
});

// POST /api/unity/heartbeat - Sent periodically by Unity Editor Play Mode or built executable
router.post('/heartbeat', (req, res) => {
  const { sessionId = '', machineId = '', mode = 'DIGITAL_TWIN', clientKind = 'UNITY_EDITOR' } = req.body || {};
  lastUnityHeartbeat = {
    sessionId,
    machineId: String(machineId).toUpperCase(),
    mode,
    clientKind,
    lastSeenAt: new Date().toISOString(),
    receivedAtMs: Date.now()
  };

  const io = req.app.get('io');
  if (io) {
    io.emit('unity:heartbeat', getUnityStatusSnapshot());
  }

  res.json({ ok: true, connected: true });
});

// GET /api/unity/latest-session - Polled by Unity Play Mode for live machine/mode hot-switching
router.get('/latest-session', blockInProduction, (req, res) => {
  if (!latestLaunchSession) {
    return res.status(404).json({
      message: 'No active Unity launch session yet. Click Launch Unity digital twin in the web portal.'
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

    const selectedMode = VALID_UNITY_MODES.includes(mode) ? mode : 'DIGITAL_TWIN';

    // Pick machine's actual procedure if caller didn't pass one
    let resolvedProcedureCode = procedureCode;
    if (!resolvedProcedureCode) {
      const firstProc = await MaintenanceProcedure.findOne({ machineId: upperId }).lean();
      resolvedProcedureCode = firstProc?.procedureCode || 'PROC-MTR-OVERHEAT-01';
    }

    const result = await createActiveSession({
      machineId: upperId,
      procedureCode: resolvedProcedureCode,
      technicianName: req.user.name,
      technicianBadgeId: req.user.badgeId,
      executionMode: `UNITY_${selectedMode}`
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

    const session = result.session;
    const launchToken = jwt.sign(
      {
        machineId: upperId,
        procedureCode: resolvedProcedureCode,
        mode: selectedMode,
        sessionId: session._id.toString(),
        technicianName: req.user.name,
        badgeId: req.user.badgeId
      },
      getUnityLaunchSecret(),
      { expiresIn: '15m' }
    );

    const apiUrl = `http://localhost:${process.env.PORT || 5000}/api`;
    const deepLinkUri = `indusxr://launch?token=${launchToken}&api=${encodeURIComponent(apiUrl)}`;

    lastLaunchSeq += 1;
    latestLaunchSession = {
      launchSeq: lastLaunchSeq,
      launchToken,
      deepLinkUri,
      sessionId: session._id,
      machineId: upperId,
      procedureCode: resolvedProcedureCode,
      mode: selectedMode,
      issuedAt: new Date().toISOString()
    };

    const io = req.app.get('io');
    if (io) {
      io.emit('unity:launch', {
        launchSeq: latestLaunchSession.launchSeq,
        sessionId: latestLaunchSession.sessionId,
        machineId: upperId,
        procedureCode: resolvedProcedureCode,
        mode: selectedMode,
        issuedAt: latestLaunchSession.issuedAt
      });
    }

    res.json({
      launchSeq: latestLaunchSession.launchSeq,
      launchToken,
      deepLinkUri,
      sessionId: session._id,
      machineId: upperId,
      procedureCode: resolvedProcedureCode,
      expiresInSeconds: 900,
      unityStatus: getUnityStatusSnapshot()
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to generate Unity launch token', error: error.message });
  }
});

// GET /api/unity/bootstrap - Hydrate Unity scene with machine, procedure, faults, guides & dataset provenance
router.get('/bootstrap', verifyUnityLaunchToken, async (req, res) => {
  try {
    const { machineId, procedureCode, mode, sessionId, technicianName } = req.unitySession;
    const [machine, procedure, openFaults, session, troubleshootGuides] = await Promise.all([
      Machine.findOne({ machineId }).lean(),
      MaintenanceProcedure.findOne({ procedureCode }).lean(),
      FaultRecord.find({ machineId, resolved: false }).lean(),
      MaintenanceHistory.findById(sessionId).lean(),
      TroubleshootGuide.find({ machineId }).lean()
    ]);

    if (!machine) return res.status(404).json({ message: 'Target machine not found' });

    res.json({
      sessionId,
      mode,
      technicianName,
      machine,
      procedure,
      openFaults,
      session,
      troubleshootGuides,
      datasetInfo: getDatasetInfo(machineId)
    });
  } catch (error) {
    res.status(500).json({ message: 'Unity bootstrap failed', error: error.message });
  }
});

// POST /api/unity/progress - Receive step completions from Unity C# client (safety-gate enforced)
router.post('/progress', verifyUnityLaunchToken, async (req, res) => {
  try {
    const { sessionId } = req.unitySession;
    const { stepNumber, safetyVerified, notes } = req.body;

    const session = await MaintenanceHistory.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (session.status !== 'IN_PROGRESS') {
      return res.status(409).json({
        message: `Session is ${session.status} and can no longer accept progress`,
        session
      });
    }

    const procedure = await MaintenanceProcedure.findOne({ procedureCode: session.procedureCode });
    if (!procedure) return res.status(404).json({ message: 'Procedure definition missing' });

    const targetStep = procedure.steps.find((s) => s.stepNumber === Number(stepNumber));
    if (!targetStep) return res.status(400).json({ message: 'Invalid step number' });

    // Enforce sequential LOTO safety gate identically to web PATCH /api/maintenance/sessions/:id/step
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
        message: 'Explicit safety verification is required for this safety-critical step.'
      });
    }

    if (!session.completedSteps.some((s) => s.stepNumber === targetStep.stepNumber)) {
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
        await Machine.updateOne({ machineId: session.machineId }, { status: 'OPERATIONAL' });
        await FaultRecord.updateMany(
          { machineId: session.machineId, resolved: false },
          { resolved: true, resolvedAt: new Date() }
        );
        setSimulationScenario(session.machineId, 'NORMAL');
      }
    }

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

// GET /api/unity/latest-dev-session - Prefers web-portal latestLaunchSession, else creates a dev session
router.get('/latest-dev-session', blockInProduction, async (req, res) => {
  try {
    if (latestLaunchSession) {
      return res.json(latestLaunchSession);
    }

    const latest = await MaintenanceHistory.findOne({ status: 'IN_PROGRESS' })
      .sort({ createdAt: -1 })
      .lean();

    let session = latest;
    if (!session) {
      const machineId = 'MACHINE-001';
      const procedureCode = 'PROC-MTR-OVERHEAT-01';
      const result = await createActiveSession({
        machineId,
        procedureCode,
        technicianName: 'Senior Field Technician',
        technicianBadgeId: 'TECH-104',
        executionMode: 'UNITY_DIGITAL_TWIN'
      });

      if (result.machineMissing) {
        return res.status(404).json({ message: 'Machine not found' });
      }
      session = result.session;
    }

    const machineId = session.machineId;
    const procedureCode = session.procedureCode;
    const mode = normalizeUnityMode(session.executionMode);

    const launchToken = jwt.sign(
      {
        machineId,
        procedureCode,
        mode,
        sessionId: session._id.toString(),
        technicianName: session.technicianName,
        badgeId: session.technicianBadgeId
      },
      getUnityLaunchSecret(),
      { expiresIn: '1h' }
    );

    lastLaunchSeq += 1;
    const devLaunchSession = {
      launchSeq: lastLaunchSeq,
      launchToken,
      sessionId: session._id,
      machineId,
      procedureCode,
      mode,
      issuedAt: new Date().toISOString()
    };

    // Do not cache this development response as a web-portal launch; otherwise
    // later active sessions would keep resolving to the startup dev session.
    res.json(devLaunchSession);
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch dev session', error: err.message });
  }
});

export default router;
