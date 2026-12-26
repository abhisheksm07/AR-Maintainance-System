import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getApiErrorMessage,
  getApiErrorStatus,
  isNetworkError,
  maintenanceApi,
  type Machine,
  type MaintenanceProcedure,
  type MaintenanceSession,
  type ProcedureResponse,
  type ProcedureStep,
  type User
} from './api';
import {
  clearActiveSessionPointer,
  readCache,
  useAuth,
  writeActiveSessionPointer,
  writeCache
} from './state';

export type SessionRelation = 'none' | 'resume' | 'blocked';

export interface ActiveSessionClassification {
  relation: SessionRelation;
  holderMessage: string | null;
}

export function classifyActiveSession(
  activeSession: MaintenanceSession | null,
  procedure: MaintenanceProcedure | null,
  user: User | null
): ActiveSessionClassification {
  if (!activeSession) return { relation: 'none', holderMessage: null };
  if (!procedure || !user) {
    return {
      relation: 'blocked',
      holderMessage: 'An active maintenance session already exists for this machine.'
    };
  }
  const sameTechnician = activeSession.technicianBadgeId === user.badgeId;
  const sameProcedure = activeSession.procedureCode === procedure.procedureCode;
  if (sameTechnician && sameProcedure) {
    return { relation: 'resume', holderMessage: null };
  }
  if (sameTechnician) {
    return {
      relation: 'blocked',
      holderMessage: `You already have an active session on ${activeSession.machineId} for procedure ${activeSession.procedureCode}. Resume or abandon that procedure first.`
    };
  }
  return {
    relation: 'blocked',
    holderMessage: `${activeSession.technicianName || 'Another technician'} (${activeSession.technicianBadgeId}) holds procedure ${activeSession.procedureCode} on ${activeSession.machineId}.`
  };
}

export function getSortedSteps(procedure: MaintenanceProcedure | null): ProcedureStep[] {
  if (!procedure?.steps) return [];
  return [...procedure.steps].sort((a, b) => a.stepNumber - b.stepNumber);
}

export function getNextIncompleteStep(
  procedure: MaintenanceProcedure | null,
  session: MaintenanceSession | null
): ProcedureStep | null {
  if (!procedure || !session || session.status !== 'IN_PROGRESS') return null;
  const completed = new Set((session.completedSteps || []).map((step) => step.stepNumber));
  const step = getSortedSteps(procedure).find((candidate) => !completed.has(candidate.stepNumber));
  return step || null;
}

/**
 * Local mirror of the server's sequential safety gates. The server remains the
 * authority; this prevents avoidable requests and gives immediate feedback.
 */
export function validateStepCompletion(
  procedure: MaintenanceProcedure | null,
  session: MaintenanceSession | null,
  step: ProcedureStep | null,
  safetyChecked: boolean
): string | null {
  if (!procedure || !session || !step) return 'No active procedure step is available.';
  if (session.status !== 'IN_PROGRESS') {
    return `Session is ${session.status} and can no longer accept steps.`;
  }
  const completedSteps = session.completedSteps || [];
  const priorUnverified = getSortedSteps(procedure).find(
    (candidate) =>
      candidate.stepNumber < step.stepNumber &&
      candidate.isSafetyCritical &&
      !completedSteps.some(
        (entry) => entry.stepNumber === candidate.stepNumber && entry.safetyVerified
      )
  );
  if (priorUnverified) {
    return `Safety Lock: Step ${priorUnverified.stepNumber} (${priorUnverified.title}) must be safety-verified before proceeding.`;
  }
  if (step.isSafetyCritical && !safetyChecked) {
    return 'Explicit safety verification checkbox is required for this safety-critical step.';
  }
  return null;
}

export function buildCompleteStepPayload(stepNumber: number, safetyChecked: boolean) {
  return {
    stepNumber,
    safetyVerified: Boolean(safetyChecked)
  };
}

export interface ProcedureFlow {
  procedure: MaintenanceProcedure | null;
  machine: Machine | null;
  loading: boolean;
  refreshing: boolean;
  offline: boolean;
  savedAt: string | null;
  error: string | null;
  actionError: string | null;
  stepError: string | null;
  activeSession: MaintenanceSession | null;
  relation: SessionRelation;
  holderMessage: string | null;
  session: MaintenanceSession | null;
  currentStep: ProcedureStep | null;
  completedCount: number;
  totalSteps: number;
  starting: boolean;
  completing: boolean;
  aborting: boolean;
  load: (refresh?: boolean) => Promise<void>;
  checkActive: () => Promise<MaintenanceSession | null>;
  start: () => Promise<MaintenanceSession | null>;
  resume: () => void;
  completeStep: (stepNumber: number, safetyChecked: boolean) => Promise<MaintenanceSession | null>;
  abandon: () => Promise<MaintenanceSession | null>;
}

export function useProcedureFlow(procedureCode: string): ProcedureFlow {
  const { user } = useAuth();
  const normalizedCode = String(procedureCode || '').trim();
  const [procedure, setProcedure] = useState<MaintenanceProcedure | null>(null);
  const [machine, setMachine] = useState<Machine | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<MaintenanceSession | null>(null);
  const [session, setSession] = useState<MaintenanceSession | null>(null);
  const [starting, setStarting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [aborting, setAborting] = useState(false);
  const startPromiseRef = useRef<Promise<MaintenanceSession | null> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const checkActiveForProcedure = useCallback(
    async (proc: MaintenanceProcedure): Promise<MaintenanceSession | null> => {
      if (!user) return null;
      try {
        const { session: active } = await maintenanceApi.activeSession(proc.machineId);
        if (!mountedRef.current) return active;
        setActiveSession(active);
        if (
          active &&
          active.technicianBadgeId === user.badgeId &&
          active.procedureCode === proc.procedureCode
        ) {
          try {
            await writeActiveSessionPointer(user.badgeId, {
              sessionId: active._id,
              machineId: active.machineId,
              procedureCode: active.procedureCode
            });
          } catch {
            // Pointer persistence is best effort.
          }
        }
        return active;
      } catch (err) {
        if (mountedRef.current) {
          if (isNetworkError(err)) {
            setOffline(true);
            setSavedAt((prev) => prev || new Date().toISOString());
          }
          setActionError(
            getApiErrorMessage(err, 'Unable to check for an active session on this machine.')
          );
        }
        return null;
      }
    },
    [user]
  );

  const load = useCallback(
    async (refresh = false) => {
      if (!normalizedCode) {
        setLoading(false);
        setError('Procedure code is missing.');
        return;
      }
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      setActionError(null);
      setStepError(null);
      try {
        const data = await maintenanceApi.procedure(normalizedCode);
        if (!mountedRef.current) return;
        setProcedure(data.procedure);
        setMachine(data.machine);
        setOffline(false);
        setSavedAt(null);
        try {
          await writeCache<ProcedureResponse>(`procedure.${normalizedCode}`, data);
        } catch {
          // Cache write is best effort.
        }
        await checkActiveForProcedure(data.procedure);
      } catch (err) {
        if (!mountedRef.current) return;
        const cached = await readCache<ProcedureResponse>(`procedure.${normalizedCode}`);
        if (!mountedRef.current) return;
        if (cached) {
          setProcedure(cached.data.procedure);
          setMachine(cached.data.machine);
          setOffline(true);
          setSavedAt(cached.savedAt);
          setActiveSession(null);
          setSession(null);
        } else {
          setError(getApiErrorMessage(err, 'Unable to load this maintenance procedure.'));
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [normalizedCode, checkActiveForProcedure]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const relation = useMemo<ActiveSessionClassification>(
    () => classifyActiveSession(activeSession, procedure, user),
    [activeSession, procedure, user]
  );

  const checkActive = useCallback(async () => {
    if (!procedure) return null;
    return checkActiveForProcedure(procedure);
  }, [procedure, checkActiveForProcedure]);

  const start = useCallback(async (): Promise<MaintenanceSession | null> => {
    if (!procedure || !user || offline) return null;
    if (startPromiseRef.current) return startPromiseRef.current;
    const run = (async () => {
      setStarting(true);
      setActionError(null);
      setStepError(null);
      try {
        const { session: created } = await maintenanceApi.createSession({
          machineId: procedure.machineId,
          procedureCode: procedure.procedureCode,
          executionMode: 'MOBILE'
        });
        if (mountedRef.current) {
          setSession(created);
          setActiveSession(created);
        }
        try {
          await writeActiveSessionPointer(user.badgeId, {
            sessionId: created._id,
            machineId: created.machineId,
            procedureCode: created.procedureCode
          });
        } catch {
          // Pointer persistence is best effort.
        }
        return created;
      } catch (err) {
        if (mountedRef.current) {
          setActionError(
            getApiErrorMessage(err, 'Unable to start the maintenance session.')
          );
        }
        if (getApiErrorStatus(err) === 409) {
          await checkActiveForProcedure(procedure);
        }
        return null;
      } finally {
        if (mountedRef.current) setStarting(false);
        startPromiseRef.current = null;
      }
    })();
    startPromiseRef.current = run;
    return run;
  }, [procedure, user, offline, checkActiveForProcedure]);

  const resume = useCallback(() => {
    if (offline || !activeSession || !procedure || !user) return;
    if (
      activeSession.technicianBadgeId !== user.badgeId ||
      activeSession.procedureCode !== procedure.procedureCode
    ) {
      return;
    }
    setActionError(null);
    setStepError(null);
    setSession(activeSession);
    void writeActiveSessionPointer(user.badgeId, {
      sessionId: activeSession._id,
      machineId: activeSession.machineId,
      procedureCode: activeSession.procedureCode
    }).catch(() => undefined);
  }, [offline, activeSession, procedure, user]);

  const completeStep = useCallback(
    async (stepNumber: number, safetyChecked: boolean): Promise<MaintenanceSession | null> => {
      if (!session || !procedure || offline || session.status !== 'IN_PROGRESS') return null;
      const step = getSortedSteps(procedure).find((candidate) => candidate.stepNumber === stepNumber) || null;
      const localError = validateStepCompletion(procedure, session, step, safetyChecked);
      if (localError) {
        setStepError(localError);
        return null;
      }
      setCompleting(true);
      setStepError(null);
      setActionError(null);
      try {
        const { session: updated } = await maintenanceApi.completeStep(
          session._id,
          buildCompleteStepPayload(stepNumber, safetyChecked)
        );
        if (mountedRef.current) setSession(updated);
        if (updated.status === 'COMPLETED') {
          if (mountedRef.current) setActiveSession(null);
          if (user) {
            try {
              await clearActiveSessionPointer(user.badgeId);
            } catch {
              // Pointer cleanup is best effort.
            }
          }
          // Refresh the procedure/machine snapshot after the final step.
          void load(true);
        }
        return updated;
      } catch (err) {
        if (mountedRef.current) {
          setStepError(getApiErrorMessage(err, 'Unable to record step completion.'));
        }
        if (getApiErrorStatus(err) === 409) {
          const serverSession = (
            err as { response?: { data?: { session?: MaintenanceSession } } }
          )?.response?.data?.session;
          if (serverSession) {
            if (serverSession.status === 'ABORTED') {
              if (mountedRef.current) setSession(null);
            } else if (mountedRef.current) {
              setSession(serverSession);
            }
            if (serverSession.status === 'COMPLETED' && user) {
              try {
                await clearActiveSessionPointer(user.badgeId);
              } catch {
                // Pointer cleanup is best effort.
              }
            }
          } else if (mountedRef.current) {
            setSession(null);
          }
          await checkActiveForProcedure(procedure);
        }
        return null;
      } finally {
        if (mountedRef.current) setCompleting(false);
      }
    },
    [session, procedure, offline, user, load, checkActiveForProcedure]
  );

  const abandon = useCallback(async (): Promise<MaintenanceSession | null> => {
    const ownedActive =
      activeSession &&
      user &&
      procedure &&
      activeSession.technicianBadgeId === user.badgeId &&
      activeSession.procedureCode === procedure.procedureCode
        ? activeSession
        : null;
    const targetSession = session || ownedActive;
    if (!targetSession || !user || offline) return null;
    setAborting(true);
    setActionError(null);
    setStepError(null);
    try {
      const { session: updated } = await maintenanceApi.abortSession(targetSession._id);
      if (mountedRef.current) {
        setSession(null);
        setActiveSession(null);
      }
      try {
        await clearActiveSessionPointer(user.badgeId);
      } catch {
        // Pointer cleanup is best effort.
      }
      return updated;
    } catch (err) {
      if (mountedRef.current) {
        setActionError(getApiErrorMessage(err, 'Unable to abandon the maintenance session.'));
      }
      return null;
    } finally {
      if (mountedRef.current) setAborting(false);
    }
  }, [session, activeSession, procedure, user, offline]);

  const currentStep = getNextIncompleteStep(procedure, session);
  const completedCount = session?.completedSteps?.length || 0;
  const totalSteps = procedure?.steps?.length || 0;

  return {
    procedure,
    machine,
    loading,
    refreshing,
    offline,
    savedAt,
    error,
    actionError,
    stepError,
    activeSession,
    relation: relation.relation,
    holderMessage: relation.holderMessage,
    session,
    currentStep,
    completedCount,
    totalSteps,
    starting,
    completing,
    aborting,
    load,
    checkActive,
    start,
    resume,
    completeStep,
    abandon
  };
}
