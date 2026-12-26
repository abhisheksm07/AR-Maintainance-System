import type { MaintenanceProcedure, MaintenanceSession, ProcedureStep } from '../src/api';
import {
  buildCompleteStepPayload,
  getNextIncompleteStep,
  getSortedSteps,
  validateStepCompletion
} from '../src/procedure';

const step = (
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
  requiredTools: ['Torque wrench'],
  // Deliberately unsorted to prove the helpers sort by stepNumber.
  steps: [
    step(3, { title: 'Verify temperature' }),
    step(1, { title: 'Isolate and lock out', isSafetyCritical: true }),
    step(2, { title: 'Inspect bearings' })
  ]
};

const session = (overrides: Partial<MaintenanceSession> = {}): MaintenanceSession => ({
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

describe('procedure safety rules', () => {
  const criticalStep = procedure.steps.find((item) => item.stepNumber === 1) as ProcedureStep;
  const nonCriticalStep = procedure.steps.find((item) => item.stepNumber === 2) as ProcedureStep;

  it('sorts steps by step number and tolerates a missing procedure', () => {
    expect(getSortedSteps(procedure).map((item) => item.stepNumber)).toEqual([1, 2, 3]);
    expect(getSortedSteps(null)).toEqual([]);
  });

  it('requires the safety checkbox only for safety-critical steps', () => {
    const active = session();
    const afterVerifiedCritical = session({
      completedSteps: [{ stepNumber: 1, safetyVerified: true }]
    });
    expect(validateStepCompletion(procedure, active, criticalStep, false)).toBe(
      'Explicit safety verification checkbox is required for this safety-critical step.'
    );
    expect(validateStepCompletion(procedure, active, criticalStep, true)).toBeNull();
    expect(validateStepCompletion(procedure, afterVerifiedCritical, nonCriticalStep, false)).toBeNull();
  });

  it('blocks later steps when a prior safety-critical step lacks verification', () => {
    const unverifiedPrior = session({
      completedSteps: [{ stepNumber: 1, safetyVerified: false }]
    });
    const thirdStep = getSortedSteps(procedure)[2];
    expect(validateStepCompletion(procedure, unverifiedPrior, thirdStep, false)).toBe(
      'Safety Lock: Step 1 (Isolate and lock out) must be safety-verified before proceeding.'
    );
    expect(validateStepCompletion(procedure, unverifiedPrior, thirdStep, true)).toBe(
      'Safety Lock: Step 1 (Isolate and lock out) must be safety-verified before proceeding.'
    );

    const verifiedPrior = session({
      completedSteps: [{ stepNumber: 1, safetyVerified: true }]
    });
    expect(validateStepCompletion(procedure, verifiedPrior, thirdStep, false)).toBeNull();
  });

  it('rejects completion when the session or step is unavailable', () => {
    expect(validateStepCompletion(null, session(), criticalStep, true)).toBe(
      'No active procedure step is available.'
    );
    expect(validateStepCompletion(procedure, null, criticalStep, true)).toBe(
      'No active procedure step is available.'
    );
    expect(validateStepCompletion(procedure, session(), null, true)).toBe(
      'No active procedure step is available.'
    );
    expect(
      validateStepCompletion(procedure, session({ status: 'COMPLETED' }), criticalStep, true)
    ).toBe('Session is COMPLETED and can no longer accept steps.');
    expect(
      validateStepCompletion(procedure, session({ status: 'ABORTED' }), criticalStep, true)
    ).toBe('Session is ABORTED and can no longer accept steps.');
  });

  it('returns the next incomplete step in order', () => {
    expect(getNextIncompleteStep(procedure, session())?.stepNumber).toBe(1);
    expect(
      getNextIncompleteStep(
        procedure,
        session({ completedSteps: [{ stepNumber: 1, safetyVerified: true }] })
      )?.stepNumber
    ).toBe(2);
    expect(
      getNextIncompleteStep(
        procedure,
        session({
          completedSteps: [
            { stepNumber: 1, safetyVerified: true },
            { stepNumber: 2, safetyVerified: false }
          ]
        })
      )?.stepNumber
    ).toBe(3);
    expect(
      getNextIncompleteStep(
        procedure,
        session({
          completedSteps: [
            { stepNumber: 1, safetyVerified: true },
            { stepNumber: 2, safetyVerified: false },
            { stepNumber: 3, safetyVerified: false }
          ]
        })
      )
    ).toBeNull();
    expect(
      getNextIncompleteStep(procedure, session({ status: 'COMPLETED' }))
    ).toBeNull();
    expect(getNextIncompleteStep(null, session())).toBeNull();
  });

  it('builds the exact step PATCH payload', () => {
    expect(buildCompleteStepPayload(2, true)).toEqual({
      stepNumber: 2,
      safetyVerified: true
    });
    expect(buildCompleteStepPayload(1, false)).toEqual({
      stepNumber: 1,
      safetyVerified: false
    });
  });
});
