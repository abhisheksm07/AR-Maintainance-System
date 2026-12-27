import axios from 'axios';
import { getConfig } from './config';

export type UserRole = 'ADMIN' | 'TECHNICIAN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  badgeId: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ComponentDefinition {
  componentKey: string;
  name: string;
  partNumber: string;
  material?: string;
  description: string;
  normalOperatingRange?: string;
}

export interface SensorThresholds {
  temperatureMaxC: number;
  rpmMin: number;
  rpmMax: number;
  vibrationMaxMmS: number;
  torqueMaxNm: number;
}

export type MachineStatus = 'OPERATIONAL' | 'WARNING' | 'CRITICAL' | 'MAINTENANCE';

export interface Machine {
  _id?: string;
  machineId: string;
  name: string;
  category: string;
  modelNumber: string;
  manufacturer?: string;
  location?: string;
  industrySector?: string;
  status: MachineStatus;
  specifications: {
    ratedPowerKw: number;
    voltageV: number;
    frequencyHz?: number;
    ratedRpm: number;
    insulationClass?: string;
    ipRating?: string;
  };
  components?: ComponentDefinition[];
  qrIdentifier?: string;
  assets?: {
    modelUrl?: string;
    arMarkerUrl?: string;
  };
  activeSessionId?: string | null;
  sensorConfig?: {
    mode?: string;
    pollingIntervalMs?: number;
    thresholds?: SensorThresholds;
  };
  createdAt?: string;
  updatedAt?: string;
}

export type OperatingStatus = 'NORMAL' | 'WARNING' | 'CRITICAL';

export type FaultSeverity = 'WARNING' | 'CRITICAL';
export type GuideSeverity = 'ADVISORY' | 'WARNING' | 'CRITICAL';
export type MaintenanceStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABORTED';
export type ExecutionMode = 'WEB' | 'MOBILE' | 'UNITY_DIGITAL_TWIN' | 'UNITY_AR' | 'UNITY_VR';

export interface SensorReading {
  _id?: string;
  machineId?: string;
  source?: string;
  datasetRef?: string;
  temperatureC: number;
  rpm: number;
  vibrationMmS: number;
  torqueNm: number;
  operatingStatus?: OperatingStatus;
  timestamp?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Internal reading shape used by every mobile screen. REST rows carry
 * `createdAt` while socket payloads carry `timestamp`; both normalize here.
 */
export interface TelemetryReading {
  id: string;
  machineId: string;
  timestamp: string;
  createdAt?: string;
  source: string;
  datasetRef: string;
  temperatureC: number;
  rpm: number;
  vibrationMmS: number;
  torqueNm: number;
  operatingStatus: OperatingStatus;
}

export interface RawTelemetryReading {
  _id?: string;
  id?: string;
  machineId?: string;
  timestamp?: string | Date;
  createdAt?: string | Date;
  source?: string;
  datasetRef?: string;
  temperatureC?: number;
  rpm?: number;
  vibrationMmS?: number;
  torqueNm?: number;
  operatingStatus?: string;
}

function normalizeIsoDate(value: string | Date | undefined | null): string | undefined {
  if (!value) return undefined;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

export function toTelemetryReading(raw: RawTelemetryReading): TelemetryReading {
  const machineId = String(raw.machineId || '').trim().toUpperCase();
  const createdIso = normalizeIsoDate(raw.createdAt);
  const timestampIso =
    normalizeIsoDate(raw.timestamp) || createdIso || new Date(0).toISOString();
  const explicitId = raw._id ? String(raw._id) : raw.id ? String(raw.id) : null;
  const source = raw.source ? String(raw.source) : 'UNKNOWN';
  const status = String(raw.operatingStatus || 'NORMAL').toUpperCase();
  const operatingStatus: OperatingStatus =
    status === 'CRITICAL' ? 'CRITICAL' : status === 'WARNING' ? 'WARNING' : 'NORMAL';

  return {
    id: explicitId || `${machineId}:${source}:${timestampIso}`,
    machineId,
    timestamp: timestampIso,
    ...(createdIso ? { createdAt: createdIso } : {}),
    source,
    datasetRef: raw.datasetRef ? String(raw.datasetRef) : '',
    temperatureC: Number(raw.temperatureC ?? 0),
    rpm: Number(raw.rpm ?? 0),
    vibrationMmS: Number(raw.vibrationMmS ?? 0),
    torqueNm: Number(raw.torqueNm ?? 0),
    operatingStatus
  };
}

export interface FaultRecord {
  _id?: string;
  machineId: string;
  faultType: string;
  severity: FaultSeverity;
  parameterName: string;
  observedValue: number;
  thresholdValue: number;
  affectedComponentKey: string;
  recommendedGuideCode?: string;
  recommendedProcedureCode: string;
  source?: string;
  datasetRef?: string;
  resolved: boolean;
  resolvedAt?: string | null;
  resolutionNotes?: string;
  createdAt?: string;
  updatedAt?: string;
  detectedAt?: string;
}

export interface TroubleshootGuide {
  _id?: string;
  guideCode: string;
  machineId: string;
  category: string;
  faultType: string;
  severity: GuideSeverity;
  title: string;
  summary: string;
  symptoms: string[];
  likelyCauses: string[];
  quickChecks: string[];
  immediateFixes: string[];
  affectedComponentKey: string;
  requiredPpe: string[];
  requiredTools: string[];
  safetyWarning: string;
  estimatedMinutes: number;
  whenToEscalate: string;
  recommendedProcedureCode?: string;
  isActiveFault?: boolean;
}

export interface ProcedureStep {
  stepNumber: number;
  title: string;
  instructions: string;
  detailedSteps?: string[];
  dos?: string[];
  donts?: string[];
  requiredPpe?: string[];
  expectedMeasurement?: string;
  safetyPrecautions: string;
  isSafetyCritical: boolean;
  associatedComponentKey: string;
  animationTrigger?: string;
}

export interface MaintenanceProcedure {
  _id?: string;
  procedureCode: string;
  machineId: string;
  faultType: string;
  title: string;
  estimatedMinutes: number;
  requiredTools: string[];
  steps: ProcedureStep[];
}

export interface CompletedStepLog {
  stepNumber: number;
  label?: string;
  stateChange?: string;
  completedAt?: string;
  safetyVerified: boolean;
}

export interface MaintenanceSession {
  _id: string;
  machineId: string;
  procedureCode: string;
  technicianName: string;
  technicianBadgeId: string;
  executionMode: ExecutionMode;
  status: MaintenanceStatus;
  completedSteps: CompletedStepLog[];
  notes?: string;
  completedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MachineDetailResponse {
  machine: Machine;
  procedures: MaintenanceProcedure[];
  openFaults: FaultRecord[];
  recentReadings: SensorReading[];
}

export interface MachineListResponse {
  count: number;
  machines: Machine[];
}

export interface MachineAssistsResponse {
  machineId: string;
  count: number;
  assists: TroubleshootGuide[];
}

export interface TelemetrySnapshotResponse {
  machineId: string;
  scenario: string;
  datasetInfo?: unknown;
  readings: SensorReading[];
  faults: FaultRecord[];
}

export interface MaintenanceAssistsResponse {
  count: number;
  assists: TroubleshootGuide[];
}

export interface ProcedureResponse {
  procedure: MaintenanceProcedure;
  machine: Machine | null;
}

export interface MaintenanceHistoryResponse {
  count: number;
  history: MaintenanceSession[];
}

export interface ActiveSessionResponse {
  session: MaintenanceSession | null;
}

export interface SessionResponse {
  session: MaintenanceSession;
}

export interface CreateMachinePayload {
  machineId: string;
  name: string;
  category: string;
  modelNumber: string;
  manufacturer?: string;
  location?: string;
  specifications: {
    ratedPowerKw: number;
    voltageV: number;
    frequencyHz?: number;
    ratedRpm: number;
    insulationClass?: string;
    ipRating?: string;
  };
  components: Array<{
    componentKey: string;
    name: string;
    partNumber: string;
    description: string;
  }>;
  sensorConfig?: {
    mode?: 'SIMULATED' | 'HARDWARE';
    thresholds?: Partial<SensorThresholds>;
  };
}

let authToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export function registerUnauthorizedHandler(handler: (() => void) | null): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null;
  };
}

const api = axios.create({
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' }
});

function isAuthAttempt(url: string | undefined): boolean {
  const path = String(url || '').split('?')[0].replace(/\/+$/, '');
  return path.endsWith('/auth/login') || path.endsWith('/auth/register');
}

api.interceptors.request.use((config) => {
  if (!config.baseURL) {
    config.baseURL = getConfig().apiUrl;
  }
  if (authToken) {
    config.headers = config.headers || {};
    (config.headers as Record<string, string>).Authorization = `Bearer ${authToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    if (status === 401 && !isAuthAttempt(error?.config?.url)) {
      unauthorizedHandler?.();
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(error: unknown, fallback = 'Request failed'): string {
  const candidate = error as {
    response?: { data?: { message?: unknown; error?: unknown }; status?: number };
    message?: string;
    code?: string;
  };
  const data = candidate?.response?.data;
  if (data) {
    if (typeof data.message === 'string' && data.message.trim()) return data.message.trim();
    if (typeof data.error === 'string' && data.error.trim()) return data.error.trim();
  }
  if (candidate?.code === 'ECONNABORTED') {
    return 'The server took too long to respond. Check your connection and try again.';
  }
  if (candidate?.message && /network|timeout|failed to fetch/i.test(candidate.message)) {
    return 'Cannot reach the IndusXR server. Check your connection and try again.';
  }
  return fallback;
}

export function isNetworkError(error: unknown): boolean {
  const candidate = error as {
    response?: unknown;
    code?: string;
    message?: string;
    isAxiosError?: boolean;
  };
  if (!candidate) return false;
  if (!candidate.response) {
    if (candidate.isAxiosError || candidate.code || candidate.message) return true;
  }
  return false;
}

export function getApiErrorStatus(error: unknown): number | null {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return typeof status === 'number' ? status : null;
}

export const healthApi = {
  async check(): Promise<{ status?: string; database?: string; timestamp?: string }> {
    const { data } = await api.get<{ status?: string; database?: string; timestamp?: string }>(
      '/health'
    );
    return data;
  }
};

export const authApi = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
    return data;
  },
  async register(payload: {
    name: string;
    email: string;
    password: string;
    badgeId: string;
  }): Promise<AuthResponse> {
    // Registration is always a technician on the server; no role is sent.
    const { data } = await api.post<AuthResponse>('/auth/register', payload);
    return data;
  },
  async me(): Promise<{ user: User }> {
    const { data } = await api.get<{ user: User }>('/auth/me');
    return data;
  }
};

export const machinesApi = {
  async list(params?: { search?: string; category?: string }): Promise<MachineListResponse> {
    const { data } = await api.get<MachineListResponse>('/machines', { params });
    return data;
  },
  async get(machineId: string): Promise<MachineDetailResponse> {
    const { data } = await api.get<MachineDetailResponse>(
      `/machines/${encodeURIComponent(machineId)}`
    );
    return data;
  },
  async assists(machineId: string, params?: { faultType?: string; q?: string }): Promise<MachineAssistsResponse> {
    const { data } = await api.get<MachineAssistsResponse>(
      `/machines/${encodeURIComponent(machineId)}/assists`,
      { params }
    );
    return data;
  },
  async create(payload: CreateMachinePayload): Promise<{ machine: Machine }> {
    const { data } = await api.post<{ machine: Machine }>('/machines', payload);
    return data;
  },
  async remove(machineId: string): Promise<{ message: string }> {
    const { data } = await api.delete<{ message: string }>(
      `/machines/${encodeURIComponent(machineId)}`
    );
    return data;
  }
};

export const telemetryApi = {
  async get(machineId: string): Promise<TelemetrySnapshotResponse> {
    const { data } = await api.get<TelemetrySnapshotResponse>(
      `/telemetry/${encodeURIComponent(machineId)}`
    );
    return data;
  },
  async resolveFault(faultId: string): Promise<{ fault: FaultRecord }> {
    const { data } = await api.patch<{ fault: FaultRecord }>(
      `/telemetry/faults/${encodeURIComponent(faultId)}/resolve`
    );
    return data;
  }
};

export const maintenanceApi = {
  async assists(params?: {
    machineId?: string;
    category?: string;
    severity?: string;
    faultType?: string;
    q?: string;
  }): Promise<MaintenanceAssistsResponse> {
    const { data } = await api.get<MaintenanceAssistsResponse>('/maintenance/assists', { params });
    return data;
  },
  async procedure(procedureCode: string): Promise<ProcedureResponse> {
    const { data } = await api.get<ProcedureResponse>(
      `/maintenance/procedures/${encodeURIComponent(procedureCode)}`
    );
    return data;
  },
  async history(machineId?: string): Promise<MaintenanceHistoryResponse> {
    const { data } = await api.get<MaintenanceHistoryResponse>('/maintenance/history', {
      params: machineId ? { machineId } : undefined
    });
    return data;
  },
  async activeSession(machineId: string): Promise<ActiveSessionResponse> {
    const { data } = await api.get<ActiveSessionResponse>('/maintenance/sessions/active', {
      params: { machineId }
    });
    return data;
  },
  async createSession(payload: {
    machineId: string;
    procedureCode: string;
    executionMode: 'MOBILE';
  }): Promise<SessionResponse> {
    const { data } = await api.post<SessionResponse>('/maintenance/sessions', payload);
    return data;
  },
  async completeStep(
    sessionId: string,
    payload: { stepNumber: number; safetyVerified: boolean; notes?: string }
  ): Promise<SessionResponse> {
    const { data } = await api.patch<SessionResponse>(
      `/maintenance/sessions/${encodeURIComponent(sessionId)}/step`,
      payload
    );
    return data;
  },
  async abortSession(sessionId: string): Promise<SessionResponse> {
    const { data } = await api.patch<SessionResponse>(
      `/maintenance/sessions/${encodeURIComponent(sessionId)}/abort`
    );
    return data;
  }
};

export default api;
