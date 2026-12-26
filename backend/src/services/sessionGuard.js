import mongoose from 'mongoose';
import Machine from '../models/Machine.js';
import MaintenanceHistory from '../models/MaintenanceHistory.js';

/**
 * Session creation guard:
 * 1. Reject when a legacy/current IN_PROGRESS row already exists.
 * 2. Atomically claim Machine.activeSessionId (null or stale owner only).
 * 3. Re-check the active row, create with the preallocated id, or release the lock.
 *
 * Completion/abort release paths only clear the lock when it still names that
 * session, and restore machine state only when no IN_PROGRESS row remains.
 */
export async function createActiveSession({
  machineId,
  procedureCode,
  technicianName,
  technicianBadgeId,
  executionMode
}) {
  const normalizedMachineId = String(machineId || '').trim().toUpperCase();
  if (!normalizedMachineId) {
    throw new Error('machineId is required');
  }

  const existingBeforeClaim = await MaintenanceHistory.findOne({
    machineId: normalizedMachineId,
    status: 'IN_PROGRESS'
  })
    .sort({ createdAt: 1 })
    .lean();

  if (existingBeforeClaim) {
    return { created: false, conflict: true, session: existingBeforeClaim };
  }

  const newSessionId = new mongoose.Types.ObjectId();

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const machine = await Machine.findOne({ machineId: normalizedMachineId })
      .select('_id activeSessionId')
      .lean();
    if (!machine) {
      return { created: false, machineMissing: true };
    }

    const currentLock = machine.activeSessionId || null;
    let claimFilter;
    let staleSessionToCheck = null;

    if (!currentLock) {
      claimFilter = {
        _id: machine._id,
        $or: [{ activeSessionId: null }, { activeSessionId: { $exists: false } }]
      };
    } else {
      const lockSession = await MaintenanceHistory.findById(currentLock).lean();

      if (lockSession && lockSession.status === 'IN_PROGRESS') {
        return { created: false, conflict: true, session: lockSession };
      }

      // The lock points to a missing, completed, or aborted session: it is stale.
      staleSessionToCheck = currentLock;
      claimFilter = {
        _id: machine._id,
        activeSessionId: currentLock
      };
    }

    const claimed = await Machine.findOneAndUpdate(
      claimFilter,
      { $set: { activeSessionId: newSessionId } },
      { new: true }
    ).lean();

    if (!claimed) {
      // Another creator changed the lock between our read and claim. Re-evaluate.
      const activeNow = await MaintenanceHistory.findOne({
        machineId: normalizedMachineId,
        status: 'IN_PROGRESS'
      })
        .sort({ createdAt: 1 })
        .lean();
      if (activeNow) {
        return { created: false, conflict: true, session: activeNow };
      }
      continue;
    }

    // A legacy writer may have inserted an active row after the initial pre-check.
    const activeAfterClaim = await MaintenanceHistory.findOne({
      machineId: normalizedMachineId,
      status: 'IN_PROGRESS'
    })
      .sort({ createdAt: 1 })
      .lean();

    if (activeAfterClaim) {
      await releaseMachineLock(normalizedMachineId, newSessionId);
      return { created: false, conflict: true, session: activeAfterClaim };
    }

    try {
      const session = await MaintenanceHistory.create({
        _id: newSessionId,
        machineId: normalizedMachineId,
        procedureCode,
        technicianName,
        technicianBadgeId,
        executionMode,
        status: 'IN_PROGRESS',
        completedSteps: []
      });
      return { created: true, session: session.toObject() };
    } catch (error) {
      await releaseMachineLock(normalizedMachineId, newSessionId);
      throw error;
    }
  }

  const activeAfterRetries = await MaintenanceHistory.findOne({
    machineId: normalizedMachineId,
    status: 'IN_PROGRESS'
  })
    .sort({ createdAt: 1 })
    .lean();
  if (activeAfterRetries) {
    return { created: false, conflict: true, session: activeAfterRetries };
  }

  return { created: false, machineMissing: true };
}

export async function releaseMachineLock(machineId, sessionId) {
  return Machine.updateOne(
    {
      machineId: String(machineId || '').trim().toUpperCase(),
      activeSessionId: sessionId
    },
    { $set: { activeSessionId: null } }
  );
}

export async function hasOtherActiveSession(machineId, excludeSessionId) {
  const active = await MaintenanceHistory.exists({
    machineId: String(machineId || '').trim().toUpperCase(),
    status: 'IN_PROGRESS',
    ...(excludeSessionId ? { _id: { $ne: excludeSessionId } } : {})
  });
  return Boolean(active);
}
