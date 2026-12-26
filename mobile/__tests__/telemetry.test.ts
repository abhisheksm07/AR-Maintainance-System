import React from 'react';
import { AppState } from 'react-native';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type {
  FaultRecord,
  RawTelemetryReading,
  TelemetryReading,
  TelemetrySnapshotResponse
} from '../src/api';
import {
  MAX_TELEMETRY_READINGS,
  dedupeFaults,
  deriveMachineStatusFromFaults,
  evaluateThresholdBreaches,
  mergeTelemetryReadings,
  useMachineTelemetry
} from '../src/realtime';

type SocketHandler = (...args: unknown[]) => void;

const mockHandlers: Record<string, SocketHandler[]> = {};
const mockSocket = {
  on: jest.fn((event: string, handler: SocketHandler) => {
    mockHandlers[event] = [...(mockHandlers[event] || []), handler];
  }),
  removeAllListeners: jest.fn(),
  disconnect: jest.fn()
};
const mockIo = jest.fn((..._args: unknown[]) => mockSocket);

jest.mock('socket.io-client', () => ({
  io: (...args: unknown[]) => mockIo(...args)
}));

jest.mock('../src/config', () => ({
  getConfig: () => ({
    apiUrl: 'http://localhost:5000/api',
    socketUrl: 'http://localhost:5000',
    isProduction: false
  })
}));

jest.mock('../src/state', () => ({
  readCache: jest.fn(),
  writeCache: jest.fn()
}));

jest.mock('../src/api', () => {
  const actual = jest.requireActual('../src/api');
  return {
    ...actual,
    telemetryApi: {
      get: jest.fn(),
      resolveFault: jest.fn()
    }
  };
});

import { telemetryApi, toTelemetryReading } from '../src/api';
import { readCache, writeCache } from '../src/state';

const mockedTelemetryApi = telemetryApi as jest.Mocked<typeof telemetryApi>;
const mockedReadCache = readCache as jest.MockedFunction<typeof readCache>;
const mockedWriteCache = writeCache as jest.MockedFunction<typeof writeCache>;

function emit(event: string, payload?: unknown): void {
  for (const handler of mockHandlers[event] || []) {
    handler(payload);
  }
}

function socketReading(
  timestamp: string,
  overrides: Partial<RawTelemetryReading> = {}
): RawTelemetryReading {
  return {
    machineId: 'MACH-001',
    source: 'SIMULATED',
    datasetRef: 'normal',
    timestamp,
    temperatureC: 68.5,
    rpm: 2900,
    vibrationMmS: 2.1,
    torqueNm: 21,
    operatingStatus: 'NORMAL',
    ...overrides
  };
}

const thresholds = {
  temperatureMaxC: 75,
  rpmMin: 2500,
  rpmMax: 3100,
  vibrationMaxMmS: 4.5,
  torqueMaxNm: 45
};

const openFault: FaultRecord = {
  _id: 'fault-1',
  machineId: 'MACH-001',
  faultType: 'OVERHEATING',
  severity: 'CRITICAL',
  parameterName: 'temperatureC',
  observedValue: 91,
  thresholdValue: 75,
  affectedComponentKey: 'Bearings',
  recommendedProcedureCode: 'PROC-001',
  resolved: false,
  createdAt: '2026-01-01T00:05:00.000Z'
};

const resolvedFault: FaultRecord = {
  ...openFault,
  _id: 'fault-0',
  severity: 'WARNING',
  resolved: true,
  resolvedAt: '2026-01-01T00:03:00.000Z'
};

const snapshot: TelemetrySnapshotResponse = {
  machineId: 'MACH-001',
  scenario: 'NORMAL',
  readings: [
    {
      _id: 'rest-1',
      machineId: 'MACH-001',
      source: 'SIMULATED',
      datasetRef: 'normal',
      temperatureC: 66,
      rpm: 2880,
      vibrationMmS: 1.8,
      torqueNm: 19,
      operatingStatus: 'NORMAL',
      createdAt: '2026-01-01T00:00:00.000Z'
    },
    {
      _id: 'rest-2',
      machineId: 'MACH-001',
      source: 'SIMULATED',
      datasetRef: 'normal',
      temperatureC: 69,
      rpm: 2905,
      vibrationMmS: 2,
      torqueNm: 20,
      operatingStatus: 'NORMAL',
      createdAt: '2026-01-01T00:01:00.000Z'
    }
  ],
  faults: [resolvedFault]
};

const appStateListeners: Array<(state: string) => void> = [];
const subscriptionRemove = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockHandlers)) delete mockHandlers[key];
  appStateListeners.length = 0;
  mockIo.mockImplementation(() => mockSocket as never);
  mockSocket.on.mockImplementation((event: string, handler: SocketHandler) => {
    mockHandlers[event] = [...(mockHandlers[event] || []), handler];
  });
  mockedWriteCache.mockResolvedValue('2026-01-01T00:00:00.000Z');
  mockedReadCache.mockResolvedValue(null);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, handler) => {
    if (type === 'change') appStateListeners.push(handler as (state: string) => void);
    return { remove: subscriptionRemove } as never;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('toTelemetryReading', () => {
  it('normalizes REST createdAt rows and socket timestamp payloads through one shape', () => {
    const rest = toTelemetryReading({
      _id: 'rest-1',
      machineId: ' mach-001 ',
      createdAt: '2026-01-01T00:00:00.000Z',
      source: 'SIMULATED',
      temperatureC: 66,
      rpm: 2900,
      vibrationMmS: 1.8,
      torqueNm: 19,
      operatingStatus: 'normal'
    });
    expect(rest).toMatchObject({
      id: 'rest-1',
      machineId: 'MACH-001',
      timestamp: '2026-01-01T00:00:00.000Z',
      createdAt: '2026-01-01T00:00:00.000Z',
      operatingStatus: 'NORMAL'
    });

    const socket = toTelemetryReading({
      machineId: 'MACH-001',
      timestamp: '2026-01-01T00:02:00.000Z',
      source: 'SIMULATED',
      temperatureC: 70,
      rpm: 2950,
      vibrationMmS: 2.1,
      torqueNm: 22,
      operatingStatus: 'warning'
    });
    expect(socket).toMatchObject({
      machineId: 'MACH-001',
      timestamp: '2026-01-01T00:02:00.000Z',
      operatingStatus: 'WARNING'
    });
    expect(socket.createdAt).toBeUndefined();
    expect(socket.id).toBe('MACH-001:SIMULATED:2026-01-01T00:02:00.000Z');
  });

  it('prefers timestamp when both fields exist and falls back to epoch when neither parses', () => {
    const both = toTelemetryReading({
      machineId: 'MACH-001',
      timestamp: '2026-01-01T00:02:00.000Z',
      createdAt: '2026-01-01T00:01:00.000Z'
    });
    expect(both.timestamp).toBe('2026-01-01T00:02:00.000Z');
    expect(both.createdAt).toBe('2026-01-01T00:01:00.000Z');

    const fromCreated = toTelemetryReading({
      machineId: 'MACH-001',
      createdAt: '2026-01-01T00:01:00.000Z'
    });
    expect(fromCreated.timestamp).toBe('2026-01-01T00:01:00.000Z');

    const missing = toTelemetryReading({ machineId: 'MACH-001', timestamp: 'not-a-date' });
    expect(missing.timestamp).toBe(new Date(0).toISOString());
    expect(missing.operatingStatus).toBe('NORMAL');
    expect(missing.source).toBe('UNKNOWN');
  });
});

describe('telemetry merge helpers', () => {
  const reading = (index: number, overrides: Partial<TelemetryReading> = {}): TelemetryReading =>
    toTelemetryReading({
      ...socketReading(
        new Date(Date.UTC(2026, 0, 1, 0, index, 0)).toISOString(),
        { temperatureC: 60 + index }
      ),
      ...overrides
    });

  it('dedupes by id + timestamp and by equal machine/time/source snapshot', () => {
    const first = reading(1);
    const sameShape = reading(1);
    const differentValueSameKey = reading(1, { temperatureC: 99 });

    const once = mergeTelemetryReadings([], [first, sameShape]);
    expect(once).toHaveLength(1);

    const withDifferent = mergeTelemetryReadings(once, differentValueSameKey);
    expect(withDifferent).toHaveLength(1);
    expect(withDifferent[0].temperatureC).toBe(first.temperatureC);

    const byId = mergeTelemetryReadings(
      [reading(2)],
      { ...reading(2), temperatureC: 101, source: 'OTHER' }
    );
    // Same id + timestamp collapses even when the source differs.
    expect(byId).toHaveLength(1);
    expect(byId[0].id).toBe(reading(2).id);
  });

  it('appends in timestamp order regardless of arrival order', () => {
    const merged = mergeTelemetryReadings([reading(3), reading(1)], [reading(2)]);
    expect(merged.map((entry) => entry.timestamp)).toEqual([
      reading(1).timestamp,
      reading(2).timestamp,
      reading(3).timestamp
    ]);
  });

  it('caps the buffer at 60 readings keeping the newest samples', () => {
    const all = Array.from({ length: MAX_TELEMETRY_READINGS + 10 }, (_, index) =>
      reading(index)
    );
    const shuffled = [...all].reverse();
    const merged = mergeTelemetryReadings([], shuffled);
    expect(merged).toHaveLength(MAX_TELEMETRY_READINGS);
    expect(merged[0].timestamp).toBe(reading(10).timestamp);
    expect(merged[merged.length - 1].timestamp).toBe(
      reading(MAX_TELEMETRY_READINGS + 9).timestamp
    );
  });

  it('dedupes faults by id and by natural key, newest first', () => {
    const naturalKeyFault: FaultRecord = { ...openFault, _id: undefined };
    const deduped = dedupeFaults([], [naturalKeyFault]);
    expect(deduped).toHaveLength(1);
    expect(dedupeFaults(deduped, { ...naturalKeyFault }).map((fault) => fault._id)).toEqual([
      undefined
    ]);
    const second = { ...openFault, _id: 'fault-2', faultType: 'VIBRATION' };
    expect(dedupeFaults(deduped, second).map((fault) => fault.faultType)).toEqual([
      'VIBRATION',
      'OVERHEATING'
    ]);
  });

  it('maps open faults to machine status', () => {
    expect(deriveMachineStatusFromFaults([])).toBe('OPERATIONAL');
    expect(deriveMachineStatusFromFaults([resolvedFault])).toBe('OPERATIONAL');
    expect(
      deriveMachineStatusFromFaults([
        { ...openFault, severity: 'WARNING' },
        resolvedFault
      ])
    ).toBe('WARNING');
    expect(
      deriveMachineStatusFromFaults([
        { ...openFault, severity: 'WARNING' },
        openFault
      ])
    ).toBe('CRITICAL');
  });

  it('flags threshold breaches only beyond the configured limits', () => {
    const atLimit = toTelemetryReading({
      machineId: 'MACH-001',
      timestamp: '2026-01-01T00:00:00.000Z',
      temperatureC: 75,
      rpm: 2500,
      vibrationMmS: 4.5,
      torqueNm: 45
    });
    expect(evaluateThresholdBreaches(atLimit, thresholds)).toMatchObject({
      temperatureHigh: false,
      rpmLow: false,
      rpmHigh: false,
      vibrationHigh: false,
      torqueHigh: false,
      any: false
    });

    const breached = toTelemetryReading({
      machineId: 'MACH-001',
      timestamp: '2026-01-01T00:00:00.000Z',
      temperatureC: 75.1,
      rpm: 3200,
      vibrationMmS: 4.6,
      torqueNm: 45.1
    });
    expect(evaluateThresholdBreaches(breached, thresholds)).toMatchObject({
      temperatureHigh: true,
      rpmLow: false,
      rpmHigh: true,
      vibrationHigh: true,
      torqueHigh: true,
      any: true
    });

    const lowRpm = toTelemetryReading({
      machineId: 'MACH-001',
      timestamp: '2026-01-01T00:00:00.000Z',
      rpm: 2000
    });
    expect(evaluateThresholdBreaches(lowRpm, thresholds).rpmLow).toBe(true);
    expect(evaluateThresholdBreaches(null, thresholds).any).toBe(false);
    expect(evaluateThresholdBreaches(breached, null).any).toBe(false);
    expect(evaluateThresholdBreaches(breached, { temperatureMaxC: 80 }).any).toBe(false);
  });
});

describe('useMachineTelemetry', () => {
  it('loads the REST snapshot, filters socket telemetry by machine, and ignores duplicates', async () => {
    mockedTelemetryApi.get.mockResolvedValue(snapshot);
    const { result, unmount } = await renderHook(() =>
      useMachineTelemetry(' mach-001 ', thresholds)
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockedTelemetryApi.get).toHaveBeenCalledWith('MACH-001');
    expect(mockIo).toHaveBeenCalledWith(
      'http://localhost:5000',
      expect.objectContaining({ path: '/socket.io', transports: ['websocket'] })
    );
    expect(result.current.readings).toHaveLength(2);
    expect(result.current.latest?.temperatureC).toBe(69);
    expect(result.current.openFaults).toHaveLength(0);
    expect(result.current.machineStatus).toBe('OPERATIONAL');
    expect(mockedWriteCache).toHaveBeenCalledWith(
      'telemetry.MACH-001',
      expect.objectContaining({ scenario: 'NORMAL' })
    );

    await act(async () => {
      emit(
        'telemetry:update',
        socketReading('2026-01-01T00:03:00.000Z', { machineId: 'OTHER-002', temperatureC: 150 })
      );
    });
    expect(result.current.readings).toHaveLength(2);

    const live = socketReading('2026-01-01T00:02:00.000Z', { temperatureC: 81 });
    await act(async () => {
      emit('telemetry:update', live);
    });
    expect(result.current.readings).toHaveLength(3);
    expect(result.current.latest?.temperatureC).toBe(81);
    expect(result.current.latest?.timestamp).toBe('2026-01-01T00:02:00.000Z');

    await act(async () => {
      emit('telemetry:update', live);
    });
    expect(result.current.readings).toHaveLength(3);

    await unmount();
  });

  it('dedupes detected faults and derives WARNING/CRITICAL status', async () => {
    mockedTelemetryApi.get.mockResolvedValue(snapshot);
    const { result, unmount } = await renderHook(() =>
      useMachineTelemetry('MACH-001', thresholds)
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.openFaults).toHaveLength(0);

    const warningFault: FaultRecord = { ...openFault, _id: 'fault-w', severity: 'WARNING' };
    await act(async () => {
      emit('fault:detected', { ...warningFault, machineId: 'OTHER-002' });
    });
    expect(result.current.openFaults).toHaveLength(0);

    await act(async () => {
      emit('fault:detected', warningFault);
    });
    expect(result.current.openFaults).toHaveLength(1);
    expect(result.current.machineStatus).toBe('WARNING');

    await act(async () => {
      emit('fault:detected', openFault);
      emit('fault:detected', openFault);
    });
    expect(result.current.openFaults).toHaveLength(2);
    expect(result.current.machineStatus).toBe('CRITICAL');

    await unmount();
  });

  it('refetches and replaces state on socket connect/reconnect and app foreground', async () => {
    mockedTelemetryApi.get.mockResolvedValueOnce(snapshot);
    const { result, unmount } = await renderHook(() =>
      useMachineTelemetry('MACH-001', thresholds)
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mockedTelemetryApi.get).toHaveBeenCalledTimes(1);

    const reconnectedSnapshot: TelemetrySnapshotResponse = {
      ...snapshot,
      readings: [
        ...snapshot.readings,
        {
          ...snapshot.readings[1],
          _id: 'rest-3',
          createdAt: '2026-01-01T00:02:00.000Z',
          temperatureC: 95,
          operatingStatus: 'CRITICAL'
        }
      ]
    };
    mockedTelemetryApi.get.mockResolvedValueOnce(reconnectedSnapshot);
    await act(async () => {
      emit('connect');
    });
    await waitFor(() => expect(result.current.connected).toBe(true));
    await waitFor(() => expect(result.current.readings).toHaveLength(3));
    expect(mockedTelemetryApi.get).toHaveBeenCalledTimes(2);
    expect(result.current.latest?.temperatureC).toBe(95);

    // A second connect (reconnect) also refetches the authoritative snapshot.
    const foregroundSnapshot: TelemetrySnapshotResponse = {
      ...snapshot,
      readings: [
        {
          ...snapshot.readings[0],
          _id: 'rest-foreground',
          createdAt: '2026-01-01T00:04:00.000Z',
          temperatureC: 64
        }
      ]
    };
    mockedTelemetryApi.get.mockResolvedValueOnce(foregroundSnapshot);
    await act(async () => {
      appStateListeners.forEach((listener) => listener('active'));
    });
    await waitFor(() => expect(result.current.readings).toHaveLength(1));
    expect(mockedTelemetryApi.get).toHaveBeenCalledTimes(3);
    expect(result.current.readings[0].id).toBe('rest-foreground');

    await act(async () => {
      emit('disconnect');
    });
    expect(result.current.connected).toBe(false);

    await unmount();
  });

  it('cleans up socket listeners and the AppState subscription on unmount', async () => {
    mockedTelemetryApi.get.mockResolvedValue(snapshot);
    const { result, unmount } = await renderHook(() => useMachineTelemetry('MACH-001'));
    await waitFor(() => expect(result.current.loading).toBe(false));

    await unmount();
    expect(mockSocket.removeAllListeners).toHaveBeenCalled();
    expect(mockSocket.disconnect).toHaveBeenCalled();
    expect(subscriptionRemove).toHaveBeenCalled();
  });
});
