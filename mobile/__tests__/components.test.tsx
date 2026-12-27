import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type {
  MaintenanceProcedure,
  MaintenanceSession,
  Machine,
  TroubleshootGuide
} from '../src/api';
import { toTelemetryReading } from '../src/api';
import type { ProcedureFlow } from '../src/procedure';
import type { MachineTelemetryState } from '../src/realtime';
import { DELETE_MACHINE_WARNING, DeleteMachineDialog } from '../src/ui/admin';
import { StatusBadge } from '../src/ui/base';
import { GuideCard, SafetyGate } from '../src/ui/domain';
import ScanScreen from '../app/(app)/(tabs)/scan';
import MachineDetailScreen from '../app/(app)/machines/[machineId]';
import MachineARScreen from '../app/(app)/ar/[machineId]';
import ProcedureScreen from '../app/(app)/procedures/[procedureCode]';
import AdminLayout from '../app/(app)/admin/_layout';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    useRouter: () => ({
      push: mockPush,
      replace: mockReplace,
      back: mockBack,
      canGoBack: () => true
    }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (callback: () => void | (() => void)) => {
      React.useEffect(() => callback(), [callback]);
    },
    Stack: ({ children }: { children?: React.ReactNode }) =>
      React.createElement(View, { testID: 'mock-admin-stack' }, children)
  };
});

const mockUseAuth = jest.fn();
const mockReadCache = jest.fn();
const mockWriteCache = jest.fn();

jest.mock('../src/state', () => ({
  useAuth: () => mockUseAuth(),
  readCache: (...args: unknown[]) => mockReadCache(...args),
  writeCache: (...args: unknown[]) => mockWriteCache(...args)
}));

const mockMachinesGet = jest.fn();
const mockMachinesAssists = jest.fn();
const mockMaintenanceProcedure = jest.fn();
const mockResolveFault = jest.fn();

jest.mock('../src/api', () => {
  const actual = jest.requireActual('../src/api');
  return {
    ...actual,
    machinesApi: {
      ...actual.machinesApi,
      get: (...args: unknown[]) => mockMachinesGet(...args),
      assists: (...args: unknown[]) => mockMachinesAssists(...args)
    },
    maintenanceApi: {
      ...actual.maintenanceApi,
      procedure: (...args: unknown[]) => mockMaintenanceProcedure(...args)
    },
    telemetryApi: {
      ...actual.telemetryApi,
      resolveFault: (...args: unknown[]) => mockResolveFault(...args)
    }
  };
});

const mockUseMachineTelemetry = jest.fn();

jest.mock('../src/realtime', () => {
  const actual = jest.requireActual('../src/realtime');
  return {
    ...actual,
    useMachineTelemetry: (...args: unknown[]) => mockUseMachineTelemetry(...args)
  };
});

const mockUseProcedureFlow = jest.fn();

jest.mock('../src/procedure', () => {
  const actual = jest.requireActual('../src/procedure');
  return {
    ...actual,
    useProcedureFlow: (...args: unknown[]) => mockUseProcedureFlow(...args)
  };
});

const mockUseCameraPermissions = jest.fn();

jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    useCameraPermissions: (...args: unknown[]) => mockUseCameraPermissions(...args),
    CameraView: (props: Record<string, unknown>) => React.createElement(View, props)
  };
});

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  NotificationFeedbackType: { Success: 'success', Error: 'error' }
}));

const technicianUser = {
  id: 'user-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'TECHNICIAN' as const,
  badgeId: 'TECH-001'
};

const machine: Machine = {
  machineId: 'MACHINE-001',
  name: 'Main Drive Motor',
  category: 'Electric Motors',
  modelNumber: 'IND-MTR-7.5KW',
  manufacturer: 'IndusXR',
  location: 'Bay 3',
  status: 'CRITICAL',
  specifications: { ratedPowerKw: 7.5, voltageV: 415, ratedRpm: 2900 },
  assets: {
    modelUrl: '/assets/models/electric_induction_motor.glb',
    arMarkerUrl: '/assets/markers/machine_001_marker.png'
  },
  sensorConfig: {
    thresholds: {
      temperatureMaxC: 75,
      rpmMin: 2500,
      rpmMax: 3100,
      vibrationMaxMmS: 4.5,
      torqueMaxNm: 45
    }
  }
};

const openFault = {
  _id: 'fault-1',
  machineId: 'MACHINE-001',
  faultType: 'OVERHEATING',
  severity: 'CRITICAL' as const,
  parameterName: 'temperatureC',
  observedValue: 91,
  thresholdValue: 75,
  affectedComponentKey: 'Bearings',
  recommendedProcedureCode: 'PROC-001',
  resolved: false,
  createdAt: '2026-01-01T00:05:00.000Z'
};

const guide: TroubleshootGuide = {
  guideCode: 'GUIDE-001',
  machineId: 'MACHINE-001',
  category: 'Thermal',
  faultType: 'OVERHEATING',
  severity: 'CRITICAL',
  title: 'Motor overheating response',
  summary: 'Check airflow before continuing.',
  symptoms: ['High temperature'],
  likelyCauses: ['Blocked cooling fins'],
  quickChecks: ['Verify fan rotation'],
  immediateFixes: ['Clear cooling fins'],
  affectedComponentKey: 'MotorCasing',
  requiredPpe: ['Heat gloves'],
  requiredTools: ['Thermometer'],
  safetyWarning: 'Lock out the motor before touching the casing.',
  estimatedMinutes: 15,
  whenToEscalate: 'Escalate if temperatures remain high.'
};

const stepOne = {
  stepNumber: 1,
  title: 'Isolate and lock out',
  instructions: 'Disconnect power and apply lockout tag.',
  safetyPrecautions: 'Verify zero energy before work.',
  isSafetyCritical: true,
  associatedComponentKey: 'MotorCasing'
};

const procedure: MaintenanceProcedure = {
  procedureCode: 'PROC-001',
  machineId: 'MACHINE-001',
  faultType: 'OVERHEATING',
  title: 'Bearing inspection',
  estimatedMinutes: 30,
  requiredTools: ['Torque wrench'],
  steps: [stepOne]
};

const activeSession: MaintenanceSession = {
  _id: 'session-1',
  machineId: 'MACHINE-001',
  procedureCode: 'PROC-001',
  technicianName: 'Asha Rao',
  technicianBadgeId: 'TECH-001',
  executionMode: 'MOBILE',
  status: 'IN_PROGRESS',
  completedSteps: [],
  createdAt: '2026-01-01T00:00:00.000Z'
};

const detailResponse = {
  machine,
  procedures: [procedure],
  openFaults: [openFault],
  recentReadings: []
};

const reading = toTelemetryReading({
  _id: 'reading-1',
  machineId: 'MACHINE-001',
  source: 'SIMULATED',
  datasetRef: 'critical',
  temperatureC: 91,
  rpm: 2950,
  vibrationMmS: 4.8,
  torqueNm: 32,
  operatingStatus: 'CRITICAL',
  createdAt: '2026-01-01T00:06:00.000Z'
});

const mockTelemetryRefresh = jest.fn();

function makeTelemetryState(overrides: Partial<MachineTelemetryState> = {}): MachineTelemetryState {
  return {
    readings: [reading],
    latest: reading,
    faults: [openFault],
    openFaults: [openFault],
    scenario: 'OVERHEATING',
    loading: false,
    error: null,
    offline: false,
    savedAt: null,
    lastUpdated: reading.timestamp,
    connected: true,
    breaches: {
      temperatureHigh: true,
      rpmLow: false,
      rpmHigh: false,
      vibrationHigh: true,
      torqueHigh: false,
      any: true
    },
    machineStatus: 'CRITICAL',
    refresh: mockTelemetryRefresh,
    ...overrides
  };
}

function makeProcedureFlow(overrides: Partial<ProcedureFlow> = {}): ProcedureFlow {
  return {
    procedure,
    machine,
    loading: false,
    refreshing: false,
    offline: false,
    savedAt: null,
    error: null,
    actionError: null,
    stepError: null,
    activeSession: null,
    relation: 'none',
    holderMessage: null,
    session: activeSession,
    currentStep: stepOne,
    completedCount: 0,
    totalSteps: 1,
    starting: false,
    completing: false,
    aborting: false,
    load: jest.fn().mockResolvedValue(undefined),
    checkActive: jest.fn().mockResolvedValue(null),
    start: jest.fn().mockResolvedValue(activeSession),
    resume: jest.fn(),
    completeStep: jest.fn().mockResolvedValue(activeSession),
    abandon: jest.fn().mockResolvedValue({ ...activeSession, status: 'ABORTED' }),
    ...overrides
  };
}

const originalApiUrl = process.env.EXPO_PUBLIC_API_URL;

beforeAll(() => {
  process.env.EXPO_PUBLIC_API_URL = 'http://localhost:5000/api';
});

afterAll(() => {
  if (originalApiUrl === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = originalApiUrl;
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { machineId: 'MACHINE-001', procedureCode: 'PROC-001' };
  mockUseAuth.mockReturnValue({
    user: technicianUser,
    token: 'token',
    isRestoring: false,
    isAdmin: false,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn()
  });
  mockReadCache.mockResolvedValue(null);
  mockWriteCache.mockResolvedValue('2026-01-01T00:00:00.000Z');
  mockTelemetryRefresh.mockResolvedValue(undefined);
  mockMachinesGet.mockResolvedValue(detailResponse);
  mockMachinesAssists.mockResolvedValue({ machineId: 'MACHINE-001', count: 0, assists: [] });
  mockMaintenanceProcedure.mockResolvedValue({ procedure, machine });
  mockResolveFault.mockResolvedValue({ fault: { ...openFault, resolved: true }, machine });
  mockUseMachineTelemetry.mockReturnValue(makeTelemetryState());
  mockUseProcedureFlow.mockReturnValue(makeProcedureFlow());
  mockUseCameraPermissions.mockReturnValue([
    { status: 'denied', granted: false, canAskAgain: false },
    jest.fn().mockResolvedValue({ status: 'denied', granted: false, canAskAgain: false })
  ]);
});

describe('SafetyGate and procedure completion gating', () => {
  it('keeps completion disabled until the safety checkbox is checked and renders server rejection', async () => {
    const flow = makeProcedureFlow();
    mockUseProcedureFlow.mockReturnValue(flow);

    const { rerender } = await render(<ProcedureScreen />);

    const completeButton = screen.getByTestId('procedure-complete');
    expect(completeButton).toBeDisabled();
    await fireEvent.press(completeButton);
    expect(flow.completeStep).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('safety-gate-checkbox'));
    expect(screen.getByTestId('procedure-complete')).toBeEnabled();
    await fireEvent.press(screen.getByTestId('procedure-complete'));
    expect(flow.completeStep).toHaveBeenCalledWith(1, true);

    const serverMessage =
      'Explicit safety verification checkbox is required for this safety-critical step.';
    flow.stepError = serverMessage;
    await rerender(<ProcedureScreen />);
    expect(screen.getByText(serverMessage)).toBeTruthy();
  });

  it('renders SafetyGate directly with its checked state and error message', async () => {
    const onChange = jest.fn();
    await render(
      <SafetyGate
        checked={false}
        onChange={onChange}
        error="Server rejected the safety verification."
      />
    );
    const checkbox = screen.getByTestId('safety-gate-checkbox');
    expect(checkbox.props.accessibilityState).toMatchObject({ checked: false, disabled: false });
    expect(screen.getByText('Server rejected the safety verification.')).toBeTruthy();
    await fireEvent.press(checkbox);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('GuideCard', () => {
  it('shows severity and safety warning', async () => {
    await render(<GuideCard guide={guide} />);
    expect(screen.getByText('Motor overheating response')).toBeTruthy();
    expect(screen.getByLabelText('Severity: CRITICAL')).toBeTruthy();
    expect(screen.getByText('CRITICAL')).toBeTruthy();
    expect(screen.getByText('SAFETY')).toBeTruthy();
    expect(screen.getByText(guide.safetyWarning)).toBeTruthy();
    expect(screen.getByText('Component: MotorCasing')).toBeTruthy();
  });
});

describe('StatusBadge', () => {
  const cases: Array<[string, string]> = [
    ['OPERATIONAL', 'Operational'],
    ['WARNING', 'Warning'],
    ['CRITICAL', 'Critical'],
    ['MAINTENANCE', 'Maintenance'],
    ['IN_PROGRESS', 'In progress'],
    ['COMPLETED', 'Completed'],
    ['ABORTED', 'Aborted']
  ];

  it('maps every machine and session state to a readable label', async () => {
    const { rerender } = await render(<StatusBadge status="OPERATIONAL" />);
    for (const [status, label] of cases) {
      await rerender(<StatusBadge status={status} />);
      expect(screen.getByText(label)).toBeTruthy();
      expect(screen.getByLabelText(`Status: ${label}`)).toBeTruthy();
    }
  });
});

describe('ScanScreen permission denial', () => {
  it('shows Open Settings and manual lookup, and manual lookup opens the machine', async () => {
    const openSettings = jest
      .spyOn(Linking, 'openSettings')
      .mockResolvedValue(undefined as never);
    mockMachinesGet.mockResolvedValue({ machine: { machineId: 'MACHINE-001' } });

    await render(<ScanScreen />);

    expect(screen.getByTestId('scan-permission-denied')).toBeTruthy();
    expect(screen.getByText('Open Settings')).toBeTruthy();
    expect(screen.getByText('Manual machine lookup')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('scan-open-settings'));
    expect(openSettings).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(screen.getByTestId('scan-manual-input'), 'machine-001');
    await fireEvent.press(screen.getByTestId('scan-manual-submit'));

    await waitFor(() => expect(mockMachinesGet).toHaveBeenCalledWith('MACHINE-001'));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith('/(app)/machines/MACHINE-001')
    );
    openSettings.mockRestore();
  });
});

describe('DeleteMachineDialog and admin-only access', () => {
  it('shows the exact retained-records warning, gates confirmation on the typed ID, and supports cancel', async () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();

    await render(
      <DeleteMachineDialog
        visible
        machine={machine}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByText(DELETE_MACHINE_WARNING)).toBeTruthy();
    expect(screen.getByText(/This deletes only the machine record/)).toBeTruthy();
    expect(screen.getByTestId('delete-machine-confirm')).toBeDisabled();

    await fireEvent.changeText(screen.getByTestId('delete-machine-confirm-input'), 'wrong-id');
    expect(screen.getByTestId('delete-machine-confirm')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('delete-machine-confirm'));
    expect(onConfirm).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('delete-machine-confirm-input'), ' machine-001 ');
    expect(screen.getByTestId('delete-machine-confirm')).toBeEnabled();
    await fireEvent.press(screen.getByTestId('delete-machine-confirm'));
    expect(onConfirm).toHaveBeenCalledWith('MACHINE-001');

    await fireEvent.press(screen.getByTestId('delete-machine-cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('keeps the admin area unavailable to non-admin users and available to admins', async () => {
    const { rerender } = await render(<AdminLayout />);
    expect(screen.getByText('Admin access required')).toBeTruthy();
    expect(screen.queryByTestId('mock-admin-stack')).toBeNull();

    mockUseAuth.mockReturnValue({
      user: { ...technicianUser, role: 'ADMIN' },
      token: 'token',
      isRestoring: false,
      isAdmin: true,
      login: jest.fn(),
      register: jest.fn(),
      logout: jest.fn()
    });
    await rerender(<AdminLayout />);
    expect(screen.getByTestId('mock-admin-stack')).toBeTruthy();
    expect(screen.queryByText('Admin access required')).toBeNull();
  });
});

describe('MachineDetailScreen fault resolution', () => {
  it('confirms fault resolution and refreshes telemetry and the machine snapshot', async () => {
    await render(<MachineDetailScreen />);

    const faultCard = await screen.findByTestId('fault-card-fault-1');
    expect(faultCard).toBeTruthy();
    await fireEvent.press(screen.getByTestId('resolve-fault-fault-1'));

    expect(screen.getByText('Mark this fault resolved?')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('confirm-resolve-fault'));

    await waitFor(() => expect(mockResolveFault).toHaveBeenCalledWith('fault-1'));
    await waitFor(() => expect(mockTelemetryRefresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mockMachinesGet).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId('confirm-resolve-fault')).toBeNull());
  });

  it('shows the stale banner and disables fault resolution when offline', async () => {
    mockUseMachineTelemetry.mockReturnValue(
      makeTelemetryState({
        offline: true,
        connected: false,
        savedAt: '2026-01-01T03:00:00.000Z'
      })
    );

    await render(<MachineDetailScreen />);
    await screen.findByTestId('fault-card-fault-1');

    expect(screen.getByTestId('stale-data-banner')).toBeTruthy();
    expect(screen.getByText(/Offline - saved at/)).toBeTruthy();
    expect(
      screen.getByText(/Fault resolution is disabled until the backend is reachable/)
    ).toBeTruthy();

    const resolveButton = screen.getByTestId('resolve-fault-fault-1');
    expect(resolveButton).toBeDisabled();
    await fireEvent.press(resolveButton);
    expect(screen.queryByTestId('confirm-resolve-fault')).toBeNull();
    expect(mockResolveFault).not.toHaveBeenCalled();
  });
});

describe('Machine 3D viewer and AR overlay', () => {
  it('renders the 3D viewer from the backend asset route and opens the AR modal', async () => {
    await render(<MachineDetailScreen />);
    await screen.findByTestId('fault-card-fault-1');

    expect(screen.getByTestId('machine-3d-card')).toBeTruthy();
    const viewer = screen.getByTestId('machine-model-viewer-webview');
    const viewerUri = new URL(String(viewer.props.source?.uri));
    expect(viewerUri.origin).toBe('http://localhost:5000');
    expect(viewerUri.pathname).toBe('/mobile-viewer/');
    expect(viewerUri.searchParams.get('machineId')).toBe('MACHINE-001');
    expect(viewerUri.searchParams.get('mode')).toBe('3d');
    expect(viewerUri.searchParams.get('modelUrl')).toBe(
      '/assets/models/electric_induction_motor.glb'
    );

    await fireEvent.press(screen.getByTestId('machine-3d-xray'));
    expect(screen.getByText('X-ray on')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('machine-3d-exploded'));
    expect(screen.getByText('Exploded on')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('machine-open-ar'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/(app)/ar/[machineId]',
      params: { machineId: 'MACHINE-001' }
    });
  });

  it('shows camera permission recovery and never opens the camera when blocked', async () => {
    mockUseCameraPermissions.mockReturnValue([
      { status: 'denied', granted: false, canAskAgain: false },
      jest.fn().mockResolvedValue({ status: 'denied', granted: false, canAskAgain: false })
    ]);

    await render(<MachineARScreen />);
    await screen.findByTestId('ar-permission-screen');

    expect(screen.getByText(/Camera access is blocked/)).toBeTruthy();
    expect(screen.getByTestId('ar-open-settings')).toBeTruthy();
    expect(screen.queryByTestId('ar-camera-view')).toBeNull();
    expect(screen.queryByTestId('ar-model-viewer-webview')).toBeNull();
  });

  it('shows the AR camera with the transparent 3D model overlay and working controls', async () => {
    mockUseCameraPermissions.mockReturnValue([
      { status: 'granted', granted: true, canAskAgain: true },
      jest.fn().mockResolvedValue({ status: 'granted', granted: true, canAskAgain: true })
    ]);

    await render(<MachineARScreen />);

    expect(await screen.findByTestId('ar-camera-view')).toBeTruthy();
    const viewer = await screen.findByTestId('ar-model-viewer-webview');
    const viewerUri = new URL(String(viewer.props.source?.uri));
    expect(viewerUri.origin).toBe('http://localhost:5000');
    expect(viewerUri.pathname).toBe('/mobile-viewer/');
    expect(viewerUri.searchParams.get('machineId')).toBe('MACHINE-001');
    expect(viewerUri.searchParams.get('mode')).toBe('ar');
    expect(viewerUri.searchParams.get('modelUrl')).toBe(
      '/assets/models/electric_induction_motor.glb'
    );

    await fireEvent.press(screen.getByTestId('ar-toggle-xray'));
    expect(screen.getByText('X-ray on')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ar-toggle-exploded'));
    expect(screen.getByText('Exploded on')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ar-scale-up'));
    await fireEvent.press(screen.getByTestId('ar-scale-down'));
    await fireEvent.press(screen.getByTestId('ar-reset-view'));
    expect(screen.getByText('X-ray')).toBeTruthy();
    expect(screen.getByText('Exploded')).toBeTruthy();
  });

  it('opens the 3D step walkthrough on ProcedureScreen without requiring an active session', async () => {
    const flow = makeProcedureFlow({ session: null, activeSession: null, relation: 'none' });
    mockUseProcedureFlow.mockReturnValue(flow);

    await render(<ProcedureScreen />);

    expect(screen.getByTestId('procedure-3d-card')).toBeTruthy();
    expect(screen.getByTestId('procedure-3d-viewer-webview')).toBeTruthy();
    expect(screen.getByTestId('procedure-step-pill-1')).toBeTruthy();
    expect(screen.getByTestId('procedure-choreo-play')).toBeTruthy();
    expect(screen.getByTestId('procedure-choreo-replay')).toBeTruthy();
    expect(screen.getByTestId('procedure-choreo-speed')).toBeTruthy();
    expect(screen.getByTestId('procedure-open-ar')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('procedure-3d-labels'));
    await fireEvent.press(screen.getByTestId('procedure-3d-bay'));
    expect(flow.start).not.toHaveBeenCalled();
  });

  it('shows a direct AR quick-launch button on GuideCard', async () => {
    const onOpenAR = jest.fn();
    await render(<GuideCard guide={guide} onOpenAR={onOpenAR} />);
    await fireEvent.press(screen.getByTestId(`guide-ar-${guide.guideCode}`));
    expect(onOpenAR).toHaveBeenCalledWith(guide);
  });

  it('renders floating Fix Steps and 3D Proc HUD inside MachineARScreen including camera-denied 3D fallback', async () => {
    const nonMatchingGuide: TroubleshootGuide = {
      ...guide,
      guideCode: 'GUIDE-PMP-OVERLOAD',
      machineId: 'MACHINE-001',
      affectedComponentKey: 'PumpShaft',
      quickChecks: ['Inspect shaft coupling runout'],
      immediateFixes: ['Replace worn coupling elastomer']
    };
    mockParams = {
      machineId: 'MACHINE-001',
      guideCode: 'GUIDE-PMP-OVERLOAD',
      procedureCode: 'PROC-001',
      part: 'PumpShaft'
    };
    mockMachinesAssists.mockResolvedValue({
      machineId: 'MACHINE-001',
      count: 1,
      assists: [nonMatchingGuide]
    });
    mockUseCameraPermissions.mockReturnValue([
      { status: 'denied', granted: false, canAskAgain: false },
      jest.fn().mockResolvedValue({ status: 'denied', granted: false, canAskAgain: false })
    ]);

    await render(<MachineARScreen />);
    await fireEvent.press(await screen.findByTestId('ar-open-fallback-3d'));

    expect(await screen.findByTestId('ar-instruction-hud')).toBeTruthy();
    expect(await screen.findByText('Inspect shaft coupling runout')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ar-step-next'));
    expect(screen.getByText('Replace worn coupling elastomer')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('ar-hud-hide'));
    expect(screen.getByTestId('ar-hud-show')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ar-hud-show'));
    expect(screen.getByTestId('ar-instruction-hud')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('ar-mode-proc'));
    expect(screen.getByTestId('ar-choreo-play')).toBeTruthy();
  });
});
