import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import type {
  MaintenanceHistoryResponse,
  MaintenanceSession,
  Machine,
  TroubleshootGuide
} from '../src/api';
import type { FleetMachinesState } from '../src/fleet';
import { GuideCard } from '../src/ui/domain';
import HistoryScreen from '../app/(app)/history';
import HomeScreen from '../app/(app)/(tabs)/index';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();

jest.mock('expo-router', () => {
  const React = require('react');
  return {
    useRouter: () => ({
      push: mockPush,
      replace: mockReplace,
      back: mockBack,
      canGoBack: () => false
    }),
    useFocusEffect: (callback: () => void | (() => void)) => {
      React.useEffect(() => callback(), [callback]);
    }
  };
});

const mockUseAuth = jest.fn();
const mockHistory = jest.fn();
const mockUseFleetMachines = jest.fn();

jest.mock('../src/state', () => ({
  useAuth: () => mockUseAuth(),
  readCache: jest.fn().mockResolvedValue(null),
  writeCache: jest.fn().mockResolvedValue('2026-01-01T00:00:00.000Z')
}));

jest.mock('../src/api', () => {
  const actual = jest.requireActual('../src/api');
  return {
    ...actual,
    maintenanceApi: {
      ...actual.maintenanceApi,
      history: (...args: unknown[]) => mockHistory(...args)
    }
  };
});

jest.mock('../src/fleet', () => {
  const actual = jest.requireActual('../src/fleet');
  return {
    ...actual,
    useFleetMachines: (...args: unknown[]) => mockUseFleetMachines(...args)
  };
});

const guideFixture: TroubleshootGuide = {
  _id: 'guide-object-id',
  guideCode: 'GUIDE-001',
  machineId: 'MACHINE-001',
  category: 'Thermal',
  faultType: 'OVERHEATING',
  severity: 'CRITICAL',
  title: 'Motor overheating response',
  summary: 'Check airflow and bearing temperature before continuing production.',
  symptoms: ['High winding temperature'],
  likelyCauses: ['Blocked cooling fins'],
  quickChecks: ['Verify fan rotation'],
  immediateFixes: ['Clear cooling fins'],
  affectedComponentKey: 'MotorCasing',
  requiredPpe: ['Heat gloves'],
  requiredTools: ['Infrared thermometer'],
  safetyWarning: 'Lock out and cool the motor before touching the casing.',
  estimatedMinutes: 15,
  whenToEscalate: 'Escalate if temperature remains above limit after clearing airflow.',
  recommendedProcedureCode: 'PROC-001'
  // Deliberately no `isActiveFault`: the /maintenance/assists endpoint does not send it.
};

const historyRows: MaintenanceSession[] = [
  {
    _id: 'history-1',
    machineId: 'MACHINE-001',
    procedureCode: 'PROC-001',
    technicianName: 'Asha Rao',
    technicianBadgeId: 'TECH-001',
    executionMode: 'MOBILE',
    status: 'COMPLETED',
    completedSteps: [
      { stepNumber: 1, safetyVerified: true },
      { stepNumber: 2, safetyVerified: false }
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    completedAt: '2026-01-01T01:00:00.000Z'
  },
  {
    _id: 'history-2',
    machineId: 'MACHINE-002',
    procedureCode: 'PROC-002',
    technicianName: 'Ravi Kumar',
    technicianBadgeId: 'TECH-002',
    executionMode: 'MOBILE',
    status: 'ABORTED',
    completedSteps: [{ stepNumber: 1, safetyVerified: true }],
    createdAt: '2026-01-01T02:00:00.000Z'
  }
];

const historyResponse: MaintenanceHistoryResponse = {
  count: historyRows.length,
  history: historyRows
};

const machines: Machine[] = [
  {
    machineId: 'MACHINE-001',
    name: 'Main Drive Motor',
    category: 'Electric Motors',
    modelNumber: 'IND-MTR-7.5KW',
    location: 'Bay 3 near north gate',
    status: 'CRITICAL',
    specifications: { ratedPowerKw: 7.5, voltageV: 415, ratedRpm: 2900 }
  },
  {
    machineId: 'MACHINE-002',
    name: 'Coolant Pump',
    category: 'Pumps',
    modelNumber: 'IND-PMP-5.5KW',
    location: 'Utility room, east aisle',
    status: 'WARNING',
    specifications: { ratedPowerKw: 5.5, voltageV: 415, ratedRpm: 1450 }
  },
  {
    machineId: 'MACHINE-003',
    name: 'Conveyor Gearbox',
    category: 'Gearboxes',
    modelNumber: 'IND-GBX-3KW',
    location: 'Packaging line 2',
    status: 'OPERATIONAL',
    specifications: { ratedPowerKw: 3, voltageV: 415, ratedRpm: 1750 }
  }
];

const fleetState: FleetMachinesState = {
  machines,
  counts: {
    total: 3,
    operational: 1,
    warning: 1,
    critical: 1,
    maintenance: 0,
    attention: 2
  },
  loading: false,
  refreshing: false,
  error: null,
  offline: false,
  savedAt: null,
  connected: true,
  refresh: jest.fn()
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUseAuth.mockReturnValue({
    user: {
      id: 'user-1',
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'TECHNICIAN',
      badgeId: 'TECH-001'
    },
    token: 'token',
    isRestoring: false,
    isAdmin: false,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn()
  });
  mockHistory.mockResolvedValue(historyResponse);
  mockUseFleetMachines.mockReturnValue(fleetState);
});

describe('mobile endpoint payload contracts', () => {
  it('renders guide cards from GET /maintenance/assists without reading a missing isActiveFault field', async () => {
    const assistResponse = { count: 1, assists: [guideFixture] };
    const guide = assistResponse.assists[0];
    expect(guide).not.toHaveProperty('isActiveFault');

    await render(React.createElement(GuideCard, { guide, showActiveFault: true }));

    expect(screen.getByText(guideFixture.title)).toBeTruthy();
    expect(screen.getByText(guideFixture.summary)).toBeTruthy();
    expect(screen.getByText(guideFixture.safetyWarning)).toBeTruthy();
    expect(screen.queryByText('Active fault')).toBeNull();
  });

  it('renders maintenance history completed-step counts from the endpoint completedSteps array', async () => {
    await render(React.createElement(HistoryScreen));

    await screen.findByTestId('history-completed-steps-history-1');
    expect(screen.getByText('2 completed steps')).toBeTruthy();
    expect(screen.getByText('1 completed step')).toBeTruthy();
    expect(screen.queryByText(/steps? of \d+/i)).toBeNull();
    expect(mockHistory).toHaveBeenCalledTimes(1);
  });

  it('renders free-text locations on Home without deriving distance or nearest-machine copy', async () => {
    await render(React.createElement(HomeScreen));

    await waitFor(() => expect(screen.getByText(/Bay 3 near north gate/)).toBeTruthy());
    expect(screen.getByText(/Utility room, east aisle/)).toBeTruthy();
    expect(screen.getByText('Main Drive Motor')).toBeTruthy();
    expect(screen.getByText('Coolant Pump')).toBeTruthy();

    expect(
      screen.queryByText(/\b(nearest|distance|km|miles?)\b/i)
    ).toBeNull();
  });
});
