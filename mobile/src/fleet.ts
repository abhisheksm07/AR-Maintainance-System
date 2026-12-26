import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Socket } from 'socket.io-client';
import {
  getApiErrorMessage,
  machinesApi,
  type FaultRecord,
  type Machine,
  type MachineStatus,
  type RawTelemetryReading
} from './api';
import { getConfig } from './config';
import { createRealtimeSocket } from './realtime';
import { readCache, writeCache } from './state';

export interface FleetCounts {
  total: number;
  operational: number;
  warning: number;
  critical: number;
  maintenance: number;
  attention: number;
}

export function computeFleetCounts(machines: Machine[]): FleetCounts {
  const counts: FleetCounts = {
    total: machines.length,
    operational: 0,
    warning: 0,
    critical: 0,
    maintenance: 0,
    attention: 0
  };
  for (const machine of machines) {
    const status = String(machine.status || '').toUpperCase();
    if (status === 'OPERATIONAL') counts.operational += 1;
    else if (status === 'WARNING') counts.warning += 1;
    else if (status === 'CRITICAL') counts.critical += 1;
    else if (status === 'MAINTENANCE') counts.maintenance += 1;
  }
  counts.attention = counts.warning + counts.critical;
  return counts;
}

export function sortAttentionMachines(machines: Machine[]): Machine[] {
  const rank: Record<string, number> = { CRITICAL: 0, WARNING: 1 };
  return machines
    .filter((machine) => machine.status === 'CRITICAL' || machine.status === 'WARNING')
    .sort((a, b) => {
      const rankDiff = (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      return a.machineId.localeCompare(b.machineId);
    });
}

export function applyTelemetryStatus(
  machines: Machine[],
  machineId: string,
  operatingStatus: string | undefined
): Machine[] {
  const normalizedId = String(machineId || '').trim().toUpperCase();
  const statusKey = String(operatingStatus || '').trim().toUpperCase();
  if (!normalizedId || !statusKey) return machines;
  const nextStatus: MachineStatus | null =
    statusKey === 'CRITICAL'
      ? 'CRITICAL'
      : statusKey === 'WARNING'
      ? 'WARNING'
      : statusKey === 'NORMAL' || statusKey === 'OPERATIONAL'
      ? 'OPERATIONAL'
      : null;
  if (!nextStatus) return machines;
  let changed = false;
  const next = machines.map((machine) => {
    if (machine.machineId !== normalizedId) return machine;
    // The backend does not overwrite MAINTENANCE while telemetry ticks.
    if (machine.status === 'MAINTENANCE' && nextStatus === 'OPERATIONAL') return machine;
    if (machine.status === nextStatus) return machine;
    changed = true;
    return { ...machine, status: nextStatus };
  });
  return changed ? next : machines;
}

export function applyFaultDetected(machines: Machine[], fault: FaultRecord): Machine[] {
  const normalizedId = String(fault?.machineId || '').trim().toUpperCase();
  if (!normalizedId) return machines;
  const nextStatus: MachineStatus | null =
    fault.severity === 'CRITICAL'
      ? 'CRITICAL'
      : fault.severity === 'WARNING'
      ? 'WARNING'
      : null;
  if (!nextStatus) return machines;
  let changed = false;
  const next = machines.map((machine) => {
    if (machine.machineId !== normalizedId) return machine;
    if (machine.status === 'MAINTENANCE') return machine;
    if (machine.status === nextStatus) return machine;
    changed = true;
    return { ...machine, status: nextStatus };
  });
  return changed ? next : machines;
}

interface CachedMachines {
  count: number;
  machines: Machine[];
}

export interface FleetMachinesState {
  machines: Machine[];
  counts: FleetCounts;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  offline: boolean;
  savedAt: string | null;
  connected: boolean;
  refresh: (manual?: boolean) => Promise<void>;
}

export function useFleetMachines(realtime = true): FleetMachinesState {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const mountedRef = useRef(true);
  const inFlightRef = useRef<Promise<void> | null>(null);
  const lastSavedAtRef = useRef<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async (manual = false): Promise<void> => {
    if (inFlightRef.current) return inFlightRef.current;
    const run = (async () => {
      if (manual) setRefreshing(true);
      try {
        const response = await machinesApi.list();
        if (!mountedRef.current) return;
        const nextMachines = Array.isArray(response?.machines) ? response.machines : [];
        setMachines(nextMachines);
        setOffline(false);
        setSavedAt(null);
        lastSavedAtRef.current = null;
        setError(null);
        try {
          await writeCache<CachedMachines>('machines.list', {
            count: nextMachines.length,
            machines: nextMachines
          });
        } catch {
          // Cache writes are best effort.
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const cached = await readCache<CachedMachines>('machines.list');
        if (!mountedRef.current) return;
        if (cached) {
          const cachedMachines = Array.isArray(cached.data?.machines) ? cached.data.machines : [];
          setMachines(cachedMachines);
          setOffline(true);
          setSavedAt(cached.savedAt);
          lastSavedAtRef.current = cached.savedAt;
        } else if (lastSavedAtRef.current) {
          setOffline(true);
          setSavedAt(lastSavedAtRef.current);
        }
        setError(getApiErrorMessage(err, 'Unable to load the machine fleet.'));
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
        inFlightRef.current = null;
      }
    })();
    inFlightRef.current = run;
    return run;
  }, []);

  useEffect(() => {
    setLoading(true);
    void refresh(false);
  }, [refresh]);

  useEffect(() => {
    if (!realtime) return undefined;
    let socket: Socket | null = null;
    let disposed = false;
    let hasConnectedOnce = false;

    try {
      const { socketUrl } = getConfig();
      socket = createRealtimeSocket(socketUrl);
    } catch {
      return undefined;
    }

    socket.on('connect', () => {
      if (disposed) return;
      setConnected(true);
      if (hasConnectedOnce) {
        void refresh(false);
      }
      hasConnectedOnce = true;
    });
    socket.on('disconnect', () => {
      if (!disposed) setConnected(false);
    });
    socket.on('telemetry:update', (payload: RawTelemetryReading) => {
      if (disposed || !payload?.machineId) return;
      setMachines((previous) =>
        applyTelemetryStatus(previous, String(payload.machineId), payload.operatingStatus)
      );
    });
    socket.on('fault:detected', (fault: FaultRecord) => {
      if (disposed || !fault?.machineId) return;
      setMachines((previous) => applyFaultDetected(previous, fault));
    });

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (!disposed && nextState === 'active') {
        void refresh(false);
      }
    });

    return () => {
      disposed = true;
      subscription.remove();
      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
      }
    };
  }, [realtime, refresh]);

  return {
    machines,
    counts: computeFleetCounts(machines),
    loading,
    refreshing,
    error,
    offline,
    savedAt,
    connected,
    refresh
  };
}
