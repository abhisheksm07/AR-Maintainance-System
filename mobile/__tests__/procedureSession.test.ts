import { act, renderHook, waitFor } from '@testing-library/react-native';
import {
  classifyActiveSession,
  useProcedureFlow
} from '../src/procedure';
import type {
  MaintenanceProcedure,
  MaintenanceSession,
  ProcedureStep,
  User
} from '../src/api';

jest.mock('../src/state', () => ({
  useAuth: jest.fn(),
  readCache: jest.fn(),
  writeCache: jest.fn(),
  writeActiveSessionPointer: jest.fn(),
  clearActiveSessionPointer: jest.fn()
}));

jest.mock('../src/api', () => {
  const actual = jest.requireActual('../src/api');
  return {
    ...actual,
    maintenanceApi: {
      assists: jest.fn(),
      procedure: jest.fn(),
      history: jest.fn(),
      activeSession: jest.fn(),
      createSession: jest.fn(),
      completeStep: jest.fn(),
      abortSession: jest.fn()
    }
  };
});

import { maintenanceApi, type Machine } from '../src/api';
import * as stateModule from '../src/state';

const mockedUseAuth = stateModule.useAuth as jest.Mock;
const mockedReadCache = stateModule.readCache as jest.Mock;
const mockedWriteCache = stateModule.writeCache as jest.Mock;
const mockedWritePointer = stateModule.writeActiveSessionPointer as jest.Mock;
const mockedClearPointer = stateModule.clearActiveSessionPointer as jest.Mock;

const mockedProcedure = maintenanceApi.procedure as jest.Mock;
const mockedActiveSession = maintenanceApi.activeSession as jest.Mock;
const mockedCreateSession = maintenanceApi.createSession as jest.Mock;
const mockedCompleteStep = maintenanceApi.completeStep as jest.Mock;
const mockedAbortSession = maintenanceApi.abortSession as jest.Mock;

const user: User = {
  id: 'user-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'TECHNICIAN',
  badgeId: 'TECH-001'
};

const otherUser: User = {
  id: 'user-2',
  name: 'Ravi Kumar',
  email: 'ravi@example.com',
  role: 'TECHNICIAN',
  badgeId: 'TECH-002'
};

const machine: Machine = {
  machineId: 'MACH-001',
  name: 'Main Drive Motor',
  category: 'Electric Motors',
  modelNumber: 'IND-MTR-7.5KW',
  status: 'WARNING',
  specifications: {
    ratedPowerKw: 7.5,
    voltageV: 415,
    ratedRpm: 2900
  }
};

const makeStep = (
  stepNumber: number,
  overrides: Partial<ProcedureStep> = {}
): ProcedureStep => ({
  stepNumber,
  title: `Step ${stepNumber}`,
  instructions: 'Follow the procedure.',
  safetyPrecautions: 'Wear PPE.',
  isSafetyCritical: false,
  associatedComponentKey: 'MotorCasing',
  ...overrides
});

const procedure: MaintenanceProcedure = {
  procedureCode: 'PROC-001',
  machineId: 'MACH-001',
  faultType: 'OVERHEATING',
  title: 'Bearing inspection',
  estimatedMinutes: 30,
  requiredTools: [],
  steps: [
    makeStep(1, { title: 'Isolate and lock out', isSafetyCritical: true }),
    makeStep(2, { title: 'Inspect bearings' }),
    makeStep(3, { title: 'Restore power' })
  ]
};

const makeSession = (overrides: Partial<MaintenanceSession> = {}): MaintenanceSession => ({
  _id: 'session-1',
  machineId: 'MACH-001',
  procedureCode: 'PROC-001',
  technicianName: 'Asha Rao',
  technicianBadgeId: 'TECH-001',
  executionMode: 'MOBILE',
  status: 'IN_PROGRESS',
  completedSteps: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides
});

async function renderFlow() {
  const hook = await renderHook(() => useProcedureFlow('PROC-001'));
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedUseAuth.mockReturnValue({
    user,
    token: 'token',
    isRestoring: false,
    isAdmin: false,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn()
  });
  mockedWriteCache.mockResolvedValue('2026-01-01T00:00:00.000Z');
  mockedReadCache.mockResolvedValue(null);
  mockedWritePointer.mockResolvedValue(undefined);
  mockedClearPointer.mockResolvedValue(undefined);
  mockedProcedure.mockResolvedValue({ procedure, machine });
  mockedActiveSession.mockResolvedValue({ session: null });
});

describe('active-session ownership classification', () => {
  it('allows resume only for the same technician and same procedure', () => {
    const owned = makeSession();
    expect(classifyActiveSession(null, procedure, user)).toEqual({
      relation: 'none',
      holderMessage: null
    });
    expect(classifyActiveSession(owned, procedure, user)).toEqual({
      relation: 'resume',
      holderMessage: null
    });
  });

  it('blocks another technician or the same technician on another procedure', () => {
    const heldByOther = makeSession({
      technicianName: 'Ravi Kumar',
      technicianBadgeId: 'TECH-002'
    });
    const otherResult = classifyActiveSession(heldByOther, procedure, user);
    expect(otherResult.relation).toBe('blocked');
    expect(otherResult.holderMessage).toContain('Ravi Kumar');
    expect(otherResult.holderMessage).toContain('TECH-002');
    expect(otherResult.holderMessage).toContain('PROC-001');
    expect(otherResult.holderMessage).toContain('MACH-001');

    const otherProcedure = makeSession({ procedureCode: 'PROC-002' });
    const ownOtherResult = classifyActiveSession(otherProcedure, procedure, user);
    expect(ownOtherResult.relation).toBe('blocked');
    expect(ownOtherResult.holderMessage).toBe(
      'You already have an active session on MACH-001 for procedure PROC-002. Resume or abandon that procedure first.'
    );

    expect(classifyActiveSession(makeSession(), procedure, null)).toEqual({
      relation: 'blocked',
      holderMessage: 'An active maintenance session already exists for this machine.'
    });
  });
});

describe('useProcedureFlow session lifecycle', () => {
  it('checks the active session before creating and posts the exact MOBILE payload', async () => {
    const created = makeSession();
    mockedCreateSession.mockResolvedValue({ session: created });

    const { result } = await renderFlow();

    expect(mockedActiveSession).toHaveBeenCalledWith('MACH-001');
    expect(mockedCreateSession).not.toHaveBeenCalled();
    expect(result.current.relation).toBe('none');

    let returned: MaintenanceSession | null = null;
    await act(async () => {
      returned = await result.current.start();
    });

    expect(mockedCreateSession).toHaveBeenCalledWith({
      machineId: 'MACH-001',
      procedureCode: 'PROC-001',
      executionMode: 'MOBILE'
    });
    expect(mockedCreateSession.mock.invocationCallOrder[0]).toBeGreaterThan(
      mockedActiveSession.mock.invocationCallOrder[0]
    );
    expect(returned).toEqual(created);
    expect(result.current.session?._id).toBe('session-1');
    expect(result.current.currentStep?.stepNumber).toBe(1);
    expect(mockedWritePointer).toHaveBeenCalledWith('TECH-001', {
      sessionId: 'session-1',
      machineId: 'MACH-001',
      procedureCode: 'PROC-001'
    });
  });

  it('creates only one session on a double tap', async () => {
    let resolveCreate: ((value: { session: MaintenanceSession }) => void) | undefined;
    mockedCreateSession.mockReturnValue(
      new Promise((resolve) => {
        resolveCreate = resolve;
      })
    );

    const { result } = await renderFlow();

    const sessionIds: Array<string | undefined> = [];
    await act(async () => {
      const firstPromise = result.current.start();
      const secondPromise = result.current.start();
      resolveCreate?.({ session: makeSession() });
      const sessions = await Promise.all([firstPromise, secondPromise]);
      sessionIds.push(sessions[0]?._id, sessions[1]?._id);
    });

    expect(mockedCreateSession).toHaveBeenCalledTimes(1);
    expect(sessionIds).toEqual(['session-1', 'session-1']);
  });

  it('resumes an owned active session without creating a duplicate session', async () => {
    const owned = makeSession({
      completedSteps: [{ stepNumber: 1, safetyVerified: true }]
    });
    mockedActiveSession.mockResolvedValue({ session: owned });
    mockedCreateSession.mockResolvedValue({ session: makeSession() });

    const { result } = await renderFlow();

    await waitFor(() => expect(result.current.relation).toBe('resume'));
    expect(result.current.session).toBeNull();
    expect(result.current.activeSession?._id).toBe('session-1');

    await act(async () => {
      result.current.resume();
    });

    expect(mockedCreateSession).not.toHaveBeenCalled();
    expect(result.current.session?._id).toBe('session-1');
    expect(result.current.currentStep?.stepNumber).toBe(2);
    expect(mockedWritePointer).toHaveBeenCalledWith('TECH-001', {
      sessionId: 'session-1',
      machineId: 'MACH-001',
      procedureCode: 'PROC-001'
    });
  });

  it('refreshes the active session on a 409 create conflict and shows the holder or resume state', async () => {
    const owned = makeSession();
    mockedActiveSession
      .mockResolvedValueOnce({ session: null })
      .mockResolvedValueOnce({ session: owned });
    mockedCreateSession.mockRejectedValue({
      response: {
        status: 409,
        data: {
          message: 'An active maintenance session already exists for this machine',
          session: owned
        }
      }
    });

    const { result } = await renderFlow();
    await act(async () => {
      await result.current.start();
    });

    expect(mockedActiveSession).toHaveBeenCalledTimes(2);
    expect(mockedCreateSession).toHaveBeenCalledTimes(1);
    expect(result.current.actionError).toBe(
      'An active maintenance session already exists for this machine'
    );
    expect(result.current.relation).toBe('resume');
    expect(result.current.activeSession?._id).toBe('session-1');
  });

  it('blocks when another technician holds the machine lock', async () => {
    const heldByOther = makeSession({
      technicianName: 'Ravi Kumar',
      technicianBadgeId: 'TECH-002'
    });
    mockedActiveSession.mockResolvedValue({ session: heldByOther });

    const { result } = await renderFlow();
    await waitFor(() => expect(result.current.relation).toBe('blocked'));
    expect(result.current.holderMessage).toContain('Ravi Kumar');
    expect(result.current.holderMessage).toContain('TECH-002');
    expect(mockedCreateSession).not.toHaveBeenCalled();
  });

  it('enforces the safety gate locally and PATCHes the exact step payload', async () => {
    const created = makeSession();
    const afterStep1 = makeSession({
      completedSteps: [{ stepNumber: 1, safetyVerified: true }]
    });
    const afterStep2 = makeSession({
      completedSteps: [
        { stepNumber: 1, safetyVerified: true },
        { stepNumber: 2, safetyVerified: false }
      ]
    });
    mockedCreateSession.mockResolvedValue({ session: created });
    mockedCompleteStep
      .mockResolvedValueOnce({ session: afterStep1 })
      .mockResolvedValueOnce({ session: afterStep2 });

    const { result } = await renderFlow();
    await act(async () => {
      await result.current.start();
    });

    // Safety-critical step cannot be completed without explicit verification.
    await act(async () => {
      await result.current.completeStep(1, false);
    });
    expect(mockedCompleteStep).not.toHaveBeenCalled();
    expect(result.current.stepError).toBe(
      'Explicit safety verification checkbox is required for this safety-critical step.'
    );
    expect(result.current.currentStep?.stepNumber).toBe(1);

    await act(async () => {
      await result.current.completeStep(1, true);
    });
    expect(mockedCompleteStep).toHaveBeenNthCalledWith(1, 'session-1', {
      stepNumber: 1,
      safetyVerified: true
    });
    expect(result.current.currentStep?.stepNumber).toBe(2);

    // Non-critical step does not require the LOTO checkbox.
    await act(async () => {
      await result.current.completeStep(2, false);
    });
    expect(mockedCompleteStep).toHaveBeenNthCalledWith(2, 'session-1', {
      stepNumber: 2,
      safetyVerified: false
    });
    expect(result.current.currentStep?.stepNumber).toBe(3);
    expect(result.current.completedCount).toBe(2);
  });

  it('keeps the current step when the server rejects a step with 400 or 403', async () => {
    mockedCreateSession.mockResolvedValue({ session: makeSession() });
    mockedCompleteStep
      .mockRejectedValueOnce({
        response: {
          status: 403,
          data: {
            message: 'Only the assigned technician or an administrator can update this session'
          }
        }
      })
      .mockRejectedValueOnce({
        response: {
          status: 400,
          data: {
            message:
              'Explicit safety verification checkbox is required for this safety-critical step.'
          }
        }
      });

    const { result } = await renderFlow();
    await act(async () => {
      await result.current.start();
    });

    await act(async () => {
      await result.current.completeStep(1, true);
    });
    expect(result.current.stepError).toBe(
      'Only the assigned technician or an administrator can update this session'
    );
    expect(result.current.session?.status).toBe('IN_PROGRESS');
    expect(result.current.session?.completedSteps).toHaveLength(0);
    expect(result.current.currentStep?.stepNumber).toBe(1);

    await act(async () => {
      await result.current.completeStep(1, true);
    });
    expect(result.current.stepError).toBe(
      'Explicit safety verification checkbox is required for this safety-critical step.'
    );
    expect(result.current.session?._id).toBe('session-1');
    expect(result.current.currentStep?.stepNumber).toBe(1);
    expect(mockedCompleteStep).toHaveBeenCalledTimes(2);
  });

  it('clears the session when a 409 response reports an aborted session', async () => {
    mockedCreateSession.mockResolvedValue({ session: makeSession() });
    const aborted = makeSession({ status: 'ABORTED' });
    mockedActiveSession
      .mockResolvedValueOnce({ session: null })
      .mockResolvedValueOnce({ session: null });
    mockedCompleteStep.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message: 'Session is ABORTED and can no longer accept steps',
          session: aborted
        }
      }
    });

    const { result } = await renderFlow();
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.completeStep(1, true);
    });

    expect(result.current.session).toBeNull();
    expect(result.current.currentStep).toBeNull();
    expect(result.current.stepError).toContain('Session is ABORTED');
    expect(mockedActiveSession).toHaveBeenCalledTimes(2);
  });

  it('completes the final step, clears the session pointer, and refreshes the snapshot', async () => {
    const singleStepProcedure: MaintenanceProcedure = {
      ...procedure,
      steps: [makeStep(1, { title: 'Isolate and lock out', isSafetyCritical: true })]
    };
    mockedProcedure.mockResolvedValue({ procedure: singleStepProcedure, machine });
    mockedCreateSession.mockResolvedValue({ session: makeSession() });
    const completed = makeSession({
      status: 'COMPLETED',
      completedAt: '2026-01-01T01:00:00.000Z',
      completedSteps: [{ stepNumber: 1, safetyVerified: true }]
    });
    mockedCompleteStep.mockResolvedValueOnce({ session: completed });

    const { result } = await renderFlow();
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.completeStep(1, true);
    });

    expect(result.current.session?.status).toBe('COMPLETED');
    expect(result.current.currentStep).toBeNull();
    expect(mockedClearPointer).toHaveBeenCalledWith('TECH-001');
    expect(mockedProcedure).toHaveBeenCalledTimes(2);
  });

  it('aborts an owned session, clears the pointer, and releases local state', async () => {
    const created = makeSession();
    const aborted = makeSession({ status: 'ABORTED' });
    mockedCreateSession.mockResolvedValue({ session: created });
    mockedAbortSession.mockResolvedValue({ session: aborted });

    const { result } = await renderFlow();
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.abandon();
    });

    expect(mockedAbortSession).toHaveBeenCalledWith('session-1');
    expect(mockedClearPointer).toHaveBeenCalledWith('TECH-001');
    expect(result.current.session).toBeNull();
    expect(result.current.activeSession).toBeNull();
  });

  it('also allows abandoning a resumed active session before resuming', async () => {
    const owned = makeSession();
    mockedActiveSession.mockResolvedValue({ session: owned });
    mockedAbortSession.mockResolvedValue({ session: makeSession({ status: 'ABORTED' }) });

    const { result } = await renderFlow();
    await waitFor(() => expect(result.current.relation).toBe('resume'));
    expect(result.current.session).toBeNull();

    await act(async () => {
      await result.current.abandon();
    });

    expect(mockedAbortSession).toHaveBeenCalledWith('session-1');
    expect(mockedClearPointer).toHaveBeenCalledWith('TECH-001');
    expect(result.current.activeSession).toBeNull();
    expect(result.current.session).toBeNull();
  });

  it('keeps cached procedure data read-only offline and disables every write', async () => {
    mockedProcedure.mockRejectedValue({ message: 'Network Error', isAxiosError: true });
    mockedReadCache.mockResolvedValue({
      data: { procedure, machine },
      savedAt: '2026-01-01T00:00:00.000Z'
    });

    const { result } = await renderFlow();

    expect(result.current.offline).toBe(true);
    expect(result.current.savedAt).toBe('2026-01-01T00:00:00.000Z');
    expect(result.current.procedure?.procedureCode).toBe('PROC-001');

    await act(async () => {
      const started = await result.current.start();
      const stepped = await result.current.completeStep(1, true);
      const aborted = await result.current.abandon();
      expect(started).toBeNull();
      expect(stepped).toBeNull();
      expect(aborted).toBeNull();
    });

    expect(mockedCreateSession).not.toHaveBeenCalled();
    expect(mockedCompleteStep).not.toHaveBeenCalled();
    expect(mockedAbortSession).not.toHaveBeenCalled();
    expect(mockedActiveSession).not.toHaveBeenCalled();
  });
});
