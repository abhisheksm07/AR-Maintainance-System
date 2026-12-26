import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn()
}));

import { authApi, getAuthToken, setAuthToken, type User } from '../src/api';
import {
  AuthProvider,
  CACHE_PREFIX,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  useAuth,
  writeActiveSessionPointer,
  writeCache
} from '../src/state';

const cachedUser: User = {
  id: 'user-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  role: 'TECHNICIAN',
  badgeId: 'TECH-001'
};

const validatedUser: User = {
  ...cachedUser,
  name: 'Asha R. Rao'
};

const secureMap: Record<string, string> = {};

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(AuthProvider, null, children);

function renderAuth() {
  return renderHook(() => useAuth(), { wrapper });
}

function storeSession(token: string, user: User | string): void {
  secureMap[TOKEN_STORAGE_KEY] = token;
  secureMap[USER_STORAGE_KEY] = typeof user === 'string' ? user : JSON.stringify(user);
}

beforeEach(async () => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  for (const key of Object.keys(secureMap)) delete secureMap[key];
  await AsyncStorage.clear();
  setAuthToken(null);

  (SecureStore.getItemAsync as jest.Mock).mockImplementation(
    async (key: string) => secureMap[key] ?? null
  );
  (SecureStore.setItemAsync as jest.Mock).mockImplementation(
    async (key: string, value: string) => {
      secureMap[key] = value;
    }
  );
  (SecureStore.deleteItemAsync as jest.Mock).mockImplementation(async (key: string) => {
    delete secureMap[key];
  });

  jest
    .spyOn(authApi, 'me')
    .mockRejectedValue(Object.assign(new Error('Network Error'), { isAxiosError: true }));
});

describe('AuthProvider restore', () => {
  it('restores from SecureStore immediately and validates with GET /auth/me', async () => {
    storeSession('stored-token', cachedUser);
    jest.spyOn(authApi, 'me').mockResolvedValue({ user: validatedUser });

    const { result } = await renderAuth();

    await waitFor(() => expect(result.current.isRestoring).toBe(false));
    await waitFor(() => expect(result.current.user?.name).toBe('Asha R. Rao'));

    expect(result.current.token).toBe('stored-token');
    expect(getAuthToken()).toBe('stored-token');
    expect(authApi.me).toHaveBeenCalledTimes(1);
    expect(SecureStore.getItemAsync).toHaveBeenCalledWith(TOKEN_STORAGE_KEY);
    expect(SecureStore.getItemAsync).toHaveBeenCalledWith(USER_STORAGE_KEY);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      USER_STORAGE_KEY,
      JSON.stringify(validatedUser)
    );
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
  });

  it('keeps the cached session when /auth/me fails due to a network error', async () => {
    storeSession('stored-token', cachedUser);
    jest
      .spyOn(authApi, 'me')
      .mockRejectedValue(Object.assign(new Error('Network Error'), { isAxiosError: true }));

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.isRestoring).toBe(false));

    expect(result.current.user).toEqual(cachedUser);
    expect(result.current.token).toBe('stored-token');
    expect(getAuthToken()).toBe('stored-token');
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('logs out and clears storage when /auth/me returns 401', async () => {
    storeSession('expired-token', cachedUser);
    await writeCache('machines.list', { count: 0, machines: [] });
    jest.spyOn(authApi, 'me').mockRejectedValue({
      response: { status: 401, data: { message: 'Token expired' } }
    });

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.isRestoring).toBe(false));
    await waitFor(() => expect(result.current.user).toBeNull());

    expect(result.current.token).toBeNull();
    expect(getAuthToken()).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(TOKEN_STORAGE_KEY);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(USER_STORAGE_KEY);
    expect(secureMap[TOKEN_STORAGE_KEY]).toBeUndefined();
    expect(await AsyncStorage.getAllKeys()).toEqual([]);
    expect(authApi.me).toHaveBeenCalledTimes(1);
  });

  it('discards a corrupted stored user record and starts signed out', async () => {
    storeSession('stored-token', '{not valid json');

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.isRestoring).toBe(false));

    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(TOKEN_STORAGE_KEY);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(USER_STORAGE_KEY);
    expect(authApi.me).not.toHaveBeenCalled();
  });

  it('starts signed out when SecureStore has no session', async () => {
    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.isRestoring).toBe(false));
    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
    expect(authApi.me).not.toHaveBeenCalled();
  });
});

describe('AuthProvider login, register, and logout', () => {
  it('logs in, persists the token and user only in SecureStore, and exposes role state', async () => {
    jest.spyOn(authApi, 'login').mockResolvedValue({
      token: 'login-token',
      user: cachedUser
    });

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.isRestoring).toBe(false));

    let returned: User | null = null;
    await act(async () => {
      returned = await result.current.login('asha@example.com', 'correct-horse');
    });

    expect(authApi.login).toHaveBeenCalledWith('asha@example.com', 'correct-horse');
    expect(returned).toEqual(cachedUser);
    expect(result.current.user).toEqual(cachedUser);
    expect(result.current.token).toBe('login-token');
    expect(result.current.isAdmin).toBe(false);
    expect(getAuthToken()).toBe('login-token');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(TOKEN_STORAGE_KEY, 'login-token');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      USER_STORAGE_KEY,
      JSON.stringify(cachedUser)
    );

    const keys = await AsyncStorage.getAllKeys();
    expect(keys).toEqual([]);
    const storedValues = await AsyncStorage.multiGet(keys);
    expect(JSON.stringify(storedValues)).not.toContain('login-token');
  });

  it('registers a technician without sending a role field', async () => {
    jest.spyOn(authApi, 'register').mockResolvedValue({
      token: 'register-token',
      user: cachedUser
    });

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.isRestoring).toBe(false));

    const payload = {
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'correct-horse',
      badgeId: 'TECH-001'
    };
    await act(async () => {
      await result.current.register(payload);
    });

    expect(authApi.register).toHaveBeenCalledWith(payload);
    expect(payload).not.toHaveProperty('role');
    expect(result.current.user?.role).toBe('TECHNICIAN');
    expect(result.current.token).toBe('register-token');
    expect(getAuthToken()).toBe('register-token');
  });

  it('logs out and clears SecureStore plus every app cache', async () => {
    storeSession('stored-token', cachedUser);
    jest.spyOn(authApi, 'me').mockResolvedValue({ user: cachedUser });
    await AsyncStorage.setItem('unrelated.preference', 'keep-me');
    await writeCache('machines.list', { count: 0, machines: [] });
    await writeActiveSessionPointer('TECH-001', {
      sessionId: 'session-1',
      machineId: 'MACH-001',
      procedureCode: 'PROC-001'
    });

    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.isRestoring).toBe(false));
    await waitFor(() => expect(result.current.user).toEqual(cachedUser));

    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.user).toBeNull();
    expect(result.current.token).toBeNull();
    expect(getAuthToken()).toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(TOKEN_STORAGE_KEY);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith(USER_STORAGE_KEY);
    expect(await AsyncStorage.getAllKeys()).toEqual(['unrelated.preference']);
    expect(
      (await AsyncStorage.getAllKeys()).every((key) => !key.startsWith(CACHE_PREFIX))
    ).toBe(true);
  });
});
