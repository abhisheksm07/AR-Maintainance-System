import React from 'react';
import { act, render, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn()
}));

const mockSocket = {
  on: jest.fn(),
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

import { authApi, getAuthToken, telemetryApi, type User } from '../src/api';
import {
  CACHE_PREFIX,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  AuthProvider,
  clearActiveSessionPointer,
  clearAppCaches,
  readActiveSessionPointer,
  readCache,
  removeCache,
  useAuth,
  writeActiveSessionPointer,
  writeCache
} from '../src/state';
import { useMachineTelemetry } from '../src/realtime';
import { StaleDataBanner } from '../src/ui/base';

const mockedTelemetryGet = telemetryApi.get as jest.Mock;
const mockSecureMap: Record<string, string> = {};

const mockUser: User = {
  id: 'user-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'TECHNICIAN',
  badgeId: 'TECH-001'
};

beforeEach(async () => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockSecureMap)) delete mockSecureMap[key];
  await AsyncStorage.clear();

  (SecureStore.getItemAsync as jest.Mock).mockImplementation(
    async (key: string) => mockSecureMap[key] ?? null
  );
  (SecureStore.setItemAsync as jest.Mock).mockImplementation(
    async (key: string, value: string) => {
      mockSecureMap[key] = value;
    }
  );
  (SecureStore.deleteItemAsync as jest.Mock).mockImplementation(async (key: string) => {
    delete mockSecureMap[key];
  });

  mockIo.mockImplementation(() => mockSocket as never);
  jest.restoreAllMocks();
  jest.spyOn(authApi, 'me').mockRejectedValue(new Error('Network Error'));
});

describe('cache helpers', () => {
  it('writes and reads entries under the indusxr.cache.* prefix with savedAt', async () => {
    const before = Date.now();
    const savedAt = await writeCache('machines.list', { count: 1, machines: [{ machineId: 'M1' }] });
    expect(Date.parse(savedAt)).toBeGreaterThanOrEqual(before - 5);

    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}machines.list`);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string)).toEqual({
      data: { count: 1, machines: [{ machineId: 'M1' }] },
      savedAt
    });

    const cached = await readCache<{ count: number }>('machines.list');
    expect(cached).toEqual({
      data: { count: 1, machines: [{ machineId: 'M1' }] },
      savedAt
    });

    // Already-prefixed keys are not double-prefixed.
    await writeCache(`${CACHE_PREFIX}custom`, { ok: true });
    expect(await AsyncStorage.getItem(`${CACHE_PREFIX}custom`)).toBeTruthy();
    expect(await AsyncStorage.getItem(`${CACHE_PREFIX}${CACHE_PREFIX}custom`)).toBeNull();
  });

  it('returns null for missing, malformed, or unreadable cache entries', async () => {
    expect(await readCache('missing')).toBeNull();

    await AsyncStorage.setItem(`${CACHE_PREFIX}bad-json`, '{not json');
    expect(await readCache('bad-json')).toBeNull();

    await AsyncStorage.setItem(
      `${CACHE_PREFIX}no-saved-at`,
      JSON.stringify({ data: { ok: true } })
    );
    expect(await readCache('no-saved-at')).toBeNull();

    await AsyncStorage.setItem(
      `${CACHE_PREFIX}no-data`,
      JSON.stringify({ savedAt: new Date().toISOString() })
    );
    expect(await readCache('no-data')).toBeNull();

    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('storage unavailable'));
    expect(await readCache('anything')).toBeNull();
  });

  it('removes individual entries and clears only app cache keys', async () => {
    await AsyncStorage.setItem('unrelated.preference', 'keep-me');
    await writeCache('one', { value: 1 });
    await writeCache('two', { value: 2 });
    await writeActiveSessionPointer('TECH-001', {
      sessionId: 'session-1',
      machineId: 'MACH-001',
      procedureCode: 'PROC-001'
    });

    await removeCache('one');
    expect(await readCache('one')).toBeNull();
    expect(await readCache('two')).not.toBeNull();

    await clearAppCaches();
    const keys = await AsyncStorage.getAllKeys();
    expect(keys).toEqual(['unrelated.preference']);
    expect(await readCache('two')).toBeNull();
    expect(await readActiveSessionPointer('TECH-001')).toBeNull();
  });

  it('stores the active-session pointer per badge inside the cache namespace', async () => {
    await writeActiveSessionPointer('TECH-001', {
      sessionId: 'session-9',
      machineId: 'MACH-002',
      procedureCode: 'PROC-009'
    });
    expect(await AsyncStorage.getItem('activeSession.TECH-001')).toBeNull();
    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}activeSession.TECH-001`);
    expect(raw).toBeTruthy();

    const pointer = await readActiveSessionPointer('TECH-001');
    expect(pointer).toMatchObject({
      sessionId: 'session-9',
      machineId: 'MACH-002',
      procedureCode: 'PROC-009'
    });
    expect(Date.parse(pointer?.savedAt || '')).not.toBeNaN();
    expect(await readActiveSessionPointer('TECH-999')).toBeNull();

    await clearActiveSessionPointer('TECH-001');
    expect(await readActiveSessionPointer('TECH-001')).toBeNull();
  });
});

describe('offline fallback and stale marker', () => {
  it('falls back to the cached telemetry snapshot on a network error with its savedAt', async () => {
    const cachedPayload = {
      readings: [
        {
          id: 'MACH-001:SIMULATED:2026-01-01T00:00:00.000Z',
          machineId: 'MACH-001',
          timestamp: '2026-01-01T00:00:00.000Z',
          source: 'SIMULATED',
          datasetRef: 'normal',
          temperatureC: 71.5,
          rpm: 2900,
          vibrationMmS: 2.2,
          torqueNm: 21,
          operatingStatus: 'NORMAL'
        }
      ],
      faults: [],
      scenario: 'NORMAL'
    };
    const savedAt = await writeCache('telemetry.MACH-001', cachedPayload);
    mockedTelemetryGet.mockRejectedValue({ message: 'Network Error', isAxiosError: true });

    const { result, unmount } = await renderHook(() =>
      useMachineTelemetry('MACH-001', null)
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() => expect(result.current.offline).toBe(true));
    expect(result.current.savedAt).toBe(savedAt);
    expect(result.current.readings).toHaveLength(1);
    expect(result.current.latest?.temperatureC).toBe(71.5);
    expect(result.current.error).toBe(
      'Cannot reach the IndusXR server. Check your connection and try again.'
    );

    await unmount();
  });

  it('reports offline with no saved time when no cache exists', async () => {
    mockedTelemetryGet.mockRejectedValue({ message: 'Network Error', isAxiosError: true });
    const { result, unmount } = await renderHook(() =>
      useMachineTelemetry('MACH-404', null)
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.offline).toBe(true);
    expect(result.current.savedAt).toBeNull();
    expect(result.current.readings).toEqual([]);
    await unmount();
  });

  it('renders the stale read-only banner with the saved timestamp', async () => {
    const { getByTestId, getByText } = await render(
      React.createElement(StaleDataBanner, { savedAt: '2026-01-01T00:00:00.000Z' })
    );
    expect(getByTestId('stale-data-banner')).toBeTruthy();
    expect(getByText(/Offline - saved at/)).toBeTruthy();
    expect(getByText(/actions are disabled until you reconnect/i)).toBeTruthy();
  });
});

describe('auth storage hygiene', () => {
  it('clears caches and secure storage on logout and never stores auth in AsyncStorage', async () => {
    jest.spyOn(authApi, 'login').mockResolvedValue({
      token: 'jwt-secret-token',
      user: mockUser
    });
    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(AuthProvider, null, children);

    const { result } = await renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.isRestoring).toBe(false));

    await act(async () => {
      await result.current.login('asha@example.com', 'correct-horse');
    });
    expect(result.current.user?.badgeId).toBe('TECH-001');
    expect(getAuthToken()).toBe('jwt-secret-token');

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(TOKEN_STORAGE_KEY, 'jwt-secret-token');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      USER_STORAGE_KEY,
      JSON.stringify(mockUser)
    );

    await writeCache('machines.list', { count: 0, machines: [] });
    await writeActiveSessionPointer('TECH-001', {
      sessionId: 'session-1',
      machineId: 'MACH-001',
      procedureCode: 'PROC-001'
    });

    const keysWhileLoggedIn = await AsyncStorage.getAllKeys();
    expect(keysWhileLoggedIn.every((key) => key.startsWith(CACHE_PREFIX))).toBe(true);
    const valuesWhileLoggedIn = await AsyncStorage.multiGet(keysWhileLoggedIn);
    expect(JSON.stringify(valuesWhileLoggedIn)).not.toContain('jwt-secret-token');
    expect(keysWhileLoggedIn).not.toContain(TOKEN_STORAGE_KEY);

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
    expect(getAuthToken()).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(TOKEN_STORAGE_KEY);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(USER_STORAGE_KEY);
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });

  it('restores an existing secure session and clears caches after a sign out', async () => {
    mockSecureMap[TOKEN_STORAGE_KEY] = 'restored-token';
    mockSecureMap[USER_STORAGE_KEY] = JSON.stringify(mockUser);
    (authApi.me as jest.Mock).mockResolvedValue({ user: mockUser });
    await writeCache('procedure.PROC-001', { procedure: { procedureCode: 'PROC-001' } });

    const wrapper = ({ children }: { children: React.ReactNode }) =>
      React.createElement(AuthProvider, null, children);
    const { result } = await renderHook(() => useAuth(), { wrapper });

    await waitFor(() => expect(result.current.isRestoring).toBe(false));
    await waitFor(() => expect(result.current.user?.email).toBe(mockUser.email));
    expect(result.current.token).toBe('restored-token');
    expect(getAuthToken()).toBe('restored-token');

    await act(async () => {
      await result.current.logout();
    });
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
    expect(mockSecureMap[TOKEN_STORAGE_KEY]).toBeUndefined();
    expect(mockSecureMap[USER_STORAGE_KEY]).toBeUndefined();
  });
});
