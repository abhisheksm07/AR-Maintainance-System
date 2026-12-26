import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { io, type Socket } from 'socket.io-client';
import {
  getApiErrorMessage,
  telemetryApi,
  toTelemetryReading,
  type FaultRecord,
  type MachineStatus,
  type RawTelemetryReading,
  type SensorThresholds,
  type TelemetryReading
} from './api';
import { getConfig } from './config';
import { readCache, writeCache } from './state';

export const MAX_TELEMETRY_READINGS = 60;

export interface ThresholdBreaches {
  temperatureHigh: boolean;
  rpmLow: boolean;
  rpmHigh: boolean;
  vibrationHigh: boolean;
  torqueHigh: boolean;
  any: boolean;
}

export function evaluateThresholdBreaches(
  reading: TelemetryReading | null,
  thresholds: Partial<SensorThresholds> | null | undefined
): ThresholdBreaches {
  const empty: ThresholdBreaches = {
    temperatureHigh: false,
    rpmLow: false,
    rpmHigh: false,
    vibrationHigh: false,
    torqueHigh: false,
    any: false
  };
  if (!reading || !thresholds) return empty;

  const temperatureHigh =
    typeof thresholds.temperatureMaxC === 'number' &&
    reading.temperatureC > thresholds.temperatureMaxC;
  const rpmLow =
    typeof thresholds.rpmMin === 'number' && reading.rpm < thresholds.rpmMin;
  const rpmHigh =
    typeof thresholds.rpmMax === 'number' && reading.rpm > thresholds.rpmMax;
  const vibrationHigh =
    typeof thresholds.vibrationMaxMmS === 'number' &&
    reading.vibrationMmS > thresholds.vibrationMaxMmS;
  const torqueHigh =
    typeof thresholds.torqueMaxNm === 'number' && reading.torqueNm > thresholds.torqueMaxNm;

  return {
    temperatureHigh,
    rpmLow,
    rpmHigh,
    vibrationHigh,
    torqueHigh,
    any: temperatureHigh || rpmLow || rpmHigh || vibrationHigh || torqueHigh
  };
}

export function readingDedupeKey(reading: TelemetryReading): string {
  return `${reading.machineId}|${reading.timestamp}|${reading.source}`;
}

function sameReadingShape(a: TelemetryReading, b: TelemetryReading): boolean {
  return (
    a.machineId === b.machineId &&
    a.timestamp === b.timestamp &&
    a.temperatureC === b.temperatureC &&
    a.rpm === b.rpm &&
    a.vibrationMmS === b.vibrationMmS &&
    a.torqueNm === b.torqueNm
  );
}

/**
 * Append readings in timestamp order, dedupe by reading id + timestamp (and by
 * identical machine/time/value snapshots so REST and socket copies of the same
 * sample collapse), and keep only the latest 60 readings.
 */
export function mergeTelemetryReadings(
  existing: TelemetryReading[],
  incoming: TelemetryReading | TelemetryReading[]
): TelemetryReading[] {
  const additions = Array.isArray(incoming) ? incoming : [incoming];
  const combined = [...existing];
  for (const candidate of additions) {
    const duplicate = combined.some(
      (item) =>
        (item.id === candidate.id && item.timestamp === candidate.timestamp) ||
        (readingDedupeKey(item) === readingDedupeKey(candidate) &&
          sameReadingShape(item, candidate))
    );
    if (!duplicate) combined.push(candidate);
  }
  combined.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  return combined.slice(-MAX_TELEMETRY_READINGS);
}

export function faultDedupeKey(fault: FaultRecord): string {
  if (fault._id) return String(fault._id);
  return [
    fault.machineId,
    fault.faultType,
    fault.parameterName,
    fault.affectedComponentKey,
    fault.detectedAt || fault.createdAt || ''
  ].join('|');
}

export function dedupeFaults(existing: FaultRecord[], incoming: FaultRecord | FaultRecord[]): FaultRecord[] {
  const additions = Array.isArray(incoming) ? incoming : [incoming];
  const seen = new Set(existing.map(faultDedupeKey));
  const merged = [...existing];
  for (const fault of additions) {
    const key = faultDedupeKey(fault);
    if (!seen.has(key)) {
      seen.add(key);
      merged.unshift(fault);
    }
  }
  return merged;
}

export function deriveMachineStatusFromFaults(faults: FaultRecord[]): MachineStatus {
  const open = faults.filter((fault) => !fault.resolved);
  if (open.some((fault) => fault.severity === 'CRITICAL')) return 'CRITICAL';
  if (open.length > 0) return 'WARNING';
  return 'OPERATIONAL';
}

export function createRealtimeSocket(socketUrl: string): Socket {
  return io(socketUrl, {
    path: '/socket.io',
    transports: ['websocket'],
    reconnection: true
  });
}

interface CachedTelemetry {
  readings: TelemetryReading[];
  faults: FaultRecord[];
  scenario: string;
}

export interface MachineTelemetryState {
  readings: TelemetryReading[];
  latest: TelemetryReading | null;
  faults: FaultRecord[];
  openFaults: FaultRecord[];
  scenario: string | null;
  loading: boolean;
  error: string | null;
  offline: boolean;
  savedAt: string | null;
  lastUpdated: string | null;
  connected: boolean;
  breaches: ThresholdBreaches;
  machineStatus: MachineStatus;
  refresh: () => Promise<void>;
}

export function useMachineTelemetry(
  machineId: string,
  thresholds?: Partial<SensorThresholds> | null
): MachineTelemetryState {
  const normalizedId = String(machineId || '').trim().toUpperCase();
  const [readings, setReadings] = useState<TelemetryReading[]>([]);
  const [faults, setFaults] = useState<FaultRecord[]>([]);
  const [scenario, setScenario] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const mountedRef = useRef(true);
  const lastUpdatedRef = useRef<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!normalizedId) return;
    try {
      const snapshot = await telemetryApi.get(normalizedId);
      if (!mountedRef.current) return;
      const normalizedReadings = mergeTelemetryReadings(
        [],
        (snapshot.readings || []).map((row) => toTelemetryReading(row))
      );
      const snapshotFaults = snapshot.faults || [];
      setReadings(normalizedReadings);
      setFaults(snapshotFaults);
      setScenario(snapshot.scenario || null);
      setLoading(false);
      setError(null);
      setOffline(false);
      setSavedAt(null);
      const nowIso = new Date().toISOString();
      setLastUpdated(nowIso);
      try {
        await writeCache<CachedTelemetry>(`telemetry.${normalizedId}`, {
          readings: normalizedReadings,
          faults: snapshotFaults,
          scenario: snapshot.scenario || 'NORMAL'
        });
      } catch {
        // Caching is best effort.
      }
    } catch (err) {
      if (!mountedRef.current) return;
      const cached = await readCache<CachedTelemetry>(`telemetry.${normalizedId}`);
      if (!mountedRef.current) return;
      if (cached) {
        setReadings(cached.data.readings || []);
        setFaults(cached.data.faults || []);
        setScenario(cached.data.scenario || null);
        setSavedAt(cached.savedAt);
        setLastUpdated((prev) => prev || cached.savedAt);
      } else {
        setSavedAt((prev) => prev || lastUpdatedRef.current);
      }
      setLoading(false);
      setOffline(true);
      setError(getApiErrorMessage(err, 'Unable to refresh live telemetry.'));
    }
  }, [normalizedId]);

  useEffect(() => {
    lastUpdatedRef.current = lastUpdated;
  }, [lastUpdated]);

  useEffect(() => {
    if (!normalizedId) {
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    setReadings([]);
    setFaults([]);
    setError(null);
    setOffline(false);
    setSavedAt(null);
    setLastUpdated(null);
    setConnected(false);

    let socket: Socket | null = null;
    let cancelled = false;

    void refresh();

    try {
      const { socketUrl } = getConfig();
      socket = createRealtimeSocket(socketUrl);
    } catch (configError) {
      setLoading(false);
      setError(getApiErrorMessage(configError, 'Realtime configuration is missing.'));
    }

    if (socket) {
      socket.on('connect', () => {
        if (cancelled || !mountedRef.current) return;
        setConnected(true);
        // Initial connect and every reconnect refetch the authoritative snapshot.
        void refresh();
      });
      socket.on('disconnect', () => {
        if (cancelled || !mountedRef.current) return;
        setConnected(false);
      });
      socket.on('telemetry:update', (payload: RawTelemetryReading) => {
        if (cancelled || !mountedRef.current) return;
        if (String(payload?.machineId || '').trim().toUpperCase() !== normalizedId) return;
        const reading = toTelemetryReading(payload);
        setReadings((previous) => mergeTelemetryReadings(previous, reading));
        setLastUpdated(reading.timestamp);
      });
      socket.on('fault:detected', (payload: FaultRecord) => {
        if (cancelled || !mountedRef.current) return;
        if (String(payload?.machineId || '').trim().toUpperCase() !== normalizedId) return;
        setFaults((previous) => dedupeFaults(previous, payload));
      });
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (!cancelled && nextState === 'active') {
        void refresh();
      }
    });

    return () => {
      cancelled = true;
      subscription.remove();
      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
      }
    };
  }, [normalizedId, refresh]);

  const latest = readings.length > 0 ? readings[readings.length - 1] : null;
  const openFaults = faults.filter((fault) => !fault.resolved);
  const breaches = evaluateThresholdBreaches(latest, thresholds);
  const machineStatus = deriveMachineStatusFromFaults(openFaults);

  return {
    readings,
    latest,
    faults,
    openFaults,
    scenario,
    loading,
    error,
    offline,
    savedAt,
    lastUpdated,
    connected,
    breaches,
    machineStatus,
    refresh
  };
}
