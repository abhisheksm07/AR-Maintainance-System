import type { AxiosRequestConfig } from 'axios';
import api, {
  authApi,
  getApiErrorMessage,
  getApiErrorStatus,
  getAuthToken,
  isNetworkError,
  machinesApi,
  maintenanceApi,
  registerUnauthorizedHandler,
  setAuthToken,
  telemetryApi
} from '../src/api';

interface CapturedRequest {
  url?: string;
  method?: string;
  baseURL?: string;
  headers?: Record<string, unknown> & { get?: (name: string) => unknown };
  params?: Record<string, unknown>;
  data?: string;
}

let captured: CapturedRequest[] = [];
let nextError: unknown = null;
let nextData: unknown = {};

const originalEnv = process.env.EXPO_PUBLIC_API_URL;
const originalAdapter = api.defaults.adapter;

function installAdapter(): void {
  api.defaults.adapter = (async (config: AxiosRequestConfig) => {
    captured.push({
      url: config.url,
      method: config.method,
      baseURL: config.baseURL,
      headers: config.headers as CapturedRequest['headers'],
      params: config.params,
      data: typeof config.data === 'string' ? config.data : undefined
    });
    if (nextError) {
      const error = nextError as { config?: AxiosRequestConfig };
      nextError = null;
      if (!error.config) error.config = config;
      return Promise.reject(error);
    }
    return {
      data: nextData,
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
      request: {}
    };
  }) as never;
}

function failWithStatus(status: number, data: Record<string, unknown>): void {
  nextError = {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: {
      status,
      data,
      headers: {},
      config: {}
    }
  };
}

beforeAll(() => {
  process.env.EXPO_PUBLIC_API_URL = 'http://localhost:5000/api';
});

afterAll(() => {
  if (originalEnv === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = originalEnv;
  api.defaults.adapter = originalAdapter;
});

beforeEach(() => {
  captured = [];
  nextError = null;
  nextData = {};
  setAuthToken(null);
  registerUnauthorizedHandler(null);
  installAdapter();
});

describe('API client contract', () => {
  it('uses a 10 second timeout, resolves the base URL, and injects the bearer token', async () => {
    setAuthToken('jwt-token-123');
    nextData = { count: 0, machines: [] };

    await machinesApi.list();

    expect(api.defaults.timeout).toBe(10000);
    expect(getAuthToken()).toBe('jwt-token-123');
    expect(captured).toHaveLength(1);
    expect(captured[0].baseURL).toBe('http://localhost:5000/api');
    expect(captured[0].url).toBe('/machines');
    expect(captured[0].method).toBe('get');
    const headers = captured[0].headers || {};
    const authHeader =
      typeof headers.get === 'function' ? headers.get('Authorization') : headers.Authorization;
    expect(authHeader).toBe('Bearer jwt-token-123');
  });

  it('omits the Authorization header when signed out', async () => {
    nextData = { count: 0, machines: [] };
    await machinesApi.list();
    const headers = captured[0].headers || {};
    const authHeader =
      typeof headers.get === 'function' ? headers.get('Authorization') : headers.Authorization;
    expect(authHeader).toBeFalsy();
  });

  it('builds machine, telemetry, and maintenance endpoint paths and payloads', async () => {
    await machinesApi.get('MACH 001');
    expect(captured.pop()).toMatchObject({
      method: 'get',
      url: '/machines/MACH%20001'
    });

    await machinesApi.assists('MACH-001', { faultType: 'OVERHEATING', q: 'bearing' });
    expect(captured.pop()).toMatchObject({
      method: 'get',
      url: '/machines/MACH-001/assists',
      params: { faultType: 'OVERHEATING', q: 'bearing' }
    });

    await telemetryApi.get('MACH-001');
    expect(captured.pop()).toMatchObject({ method: 'get', url: '/telemetry/MACH-001' });

    await telemetryApi.resolveFault('fault 9');
    expect(captured.pop()).toMatchObject({
      method: 'patch',
      url: '/telemetry/faults/fault%209/resolve'
    });

    await maintenanceApi.assists({ severity: 'CRITICAL', machineId: 'MACH-001' });
    expect(captured.pop()).toMatchObject({
      method: 'get',
      url: '/maintenance/assists',
      params: { severity: 'CRITICAL', machineId: 'MACH-001' }
    });

    await maintenanceApi.procedure('PROC-001');
    expect(captured.pop()).toMatchObject({
      method: 'get',
      url: '/maintenance/procedures/PROC-001'
    });

    await maintenanceApi.history('MACH-001');
    expect(captured.pop()).toMatchObject({
      method: 'get',
      url: '/maintenance/history',
      params: { machineId: 'MACH-001' }
    });

    await maintenanceApi.history();
    expect(captured.pop()).toMatchObject({
      method: 'get',
      url: '/maintenance/history'
    });

    await maintenanceApi.activeSession('MACH-001');
    expect(captured.pop()).toMatchObject({
      method: 'get',
      url: '/maintenance/sessions/active',
      params: { machineId: 'MACH-001' }
    });

    await maintenanceApi.createSession({
      machineId: 'MACH-001',
      procedureCode: 'PROC-001',
      executionMode: 'MOBILE'
    });
    const create = captured.pop();
    expect(create).toMatchObject({ method: 'post', url: '/maintenance/sessions' });
    expect(JSON.parse(String(create?.data))).toEqual({
      machineId: 'MACH-001',
      procedureCode: 'PROC-001',
      executionMode: 'MOBILE'
    });

    await maintenanceApi.completeStep('session 1', { stepNumber: 2, safetyVerified: true });
    const complete = captured.pop();
    expect(complete).toMatchObject({
      method: 'patch',
      url: '/maintenance/sessions/session%201/step'
    });
    expect(JSON.parse(String(complete?.data))).toEqual({
      stepNumber: 2,
      safetyVerified: true
    });

    await maintenanceApi.abortSession('session-1');
    expect(captured.pop()).toMatchObject({
      method: 'patch',
      url: '/maintenance/sessions/session-1/abort'
    });

    await authApi.register({ name: 'A', email: 'a@b.c', password: 'pw', badgeId: 'T-1' });
    const register = captured.pop();
    expect(register).toMatchObject({ method: 'post', url: '/auth/register' });
    const registerBody = JSON.parse(String(register?.data));
    expect(registerBody).toEqual({
      name: 'A',
      email: 'a@b.c',
      password: 'pw',
      badgeId: 'T-1'
    });
    expect(registerBody).not.toHaveProperty('role');
  });
});

describe('API error helpers', () => {
  it('prefers backend message, then backend error, then fallback copy', () => {
    expect(getApiErrorMessage({ response: { data: { message: ' Machine locked ' } } })).toBe(
      'Machine locked'
    );
    expect(
      getApiErrorMessage({
        response: { data: { message: '  ', error: 'Fallback detail' } }
      })
    ).toBe('Fallback detail');
    expect(getApiErrorMessage({ response: { data: {} } }, 'Default failure')).toBe(
      'Default failure'
    );
    expect(getApiErrorMessage(null, 'Default failure')).toBe('Default failure');
  });

  it('maps timeout and network failures to readable field messages', () => {
    expect(getApiErrorMessage({ code: 'ECONNABORTED' })).toBe(
      'The server took too long to respond. Check your connection and try again.'
    );
    expect(getApiErrorMessage({ message: 'Network Error' })).toBe(
      'Cannot reach the IndusXR server. Check your connection and try again.'
    );
    expect(getApiErrorMessage({ message: 'timeout of 10000ms exceeded' })).toBe(
      'Cannot reach the IndusXR server. Check your connection and try again.'
    );
    expect(isNetworkError({ message: 'Network Error', isAxiosError: true })).toBe(true);
    expect(isNetworkError({ code: 'ECONNABORTED' })).toBe(true);
    expect(isNetworkError({ response: { status: 500 } })).toBe(false);
    expect(getApiErrorStatus({ response: { status: 409 } })).toBe(409);
    expect(getApiErrorStatus(new Error('x'))).toBeNull();
  });
});

describe('unauthorized handling', () => {
  it('does not fire the global handler for a 401 from login or register', async () => {
    const handler = jest.fn();
    registerUnauthorizedHandler(handler);

    failWithStatus(401, { message: 'Invalid email or password' });
    await expect(authApi.login('asha@example.com', 'wrong')).rejects.toBeTruthy();
    expect(handler).not.toHaveBeenCalled();

    failWithStatus(401, { message: 'Registration rejected' });
    await expect(
      authApi.register({ name: 'A', email: 'a@b.c', password: 'pw', badgeId: 'T-1' })
    ).rejects.toBeTruthy();
    expect(handler).not.toHaveBeenCalled();
  });

  it('fires the global handler for a 401 from a protected endpoint and exposes the backend message', async () => {
    const handler = jest.fn();
    const unregister = registerUnauthorizedHandler(handler);
    setAuthToken('expired-token');

    failWithStatus(401, { message: 'Not authorized, token expired' });
    let caught: unknown;
    try {
      await machinesApi.list();
    } catch (error) {
      caught = error;
    }

    expect(handler).toHaveBeenCalledTimes(1);
    expect(getApiErrorMessage(caught)).toBe('Not authorized, token expired');
    expect(getApiErrorStatus(caught)).toBe(401);

    unregister();
    failWithStatus(401, { message: 'Still unauthorized' });
    await expect(maintenanceApi.history()).rejects.toBeTruthy();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('surfaces backend messages for non-401 failures without firing the unauthorized handler', async () => {
    const handler = jest.fn();
    registerUnauthorizedHandler(handler);
    setAuthToken('valid-token');
    failWithStatus(409, {
      message: 'An active maintenance session already exists for this machine'
    });

    let caught: unknown;
    try {
      await maintenanceApi.createSession({
        machineId: 'MACH-001',
        procedureCode: 'PROC-001',
        executionMode: 'MOBILE'
      });
    } catch (error) {
      caught = error;
    }

    expect(handler).not.toHaveBeenCalled();
    expect(getApiErrorMessage(caught)).toBe(
      'An active maintenance session already exists for this machine'
    );
    expect(getApiErrorStatus(caught)).toBe(409);
  });
});
