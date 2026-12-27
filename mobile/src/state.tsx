import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
  authApi,
  getApiErrorStatus,
  registerUnauthorizedHandler,
  setAuthToken,
  type AuthResponse,
  type User
} from './api';
import { getConfig } from './config';

const TOKEN_STORAGE_KEY = 'indusxr.auth.token';
const USER_STORAGE_KEY = 'indusxr.auth.user';
export const CACHE_PREFIX = 'indusxr.cache.';
export const DEV_BYPASS_USER: User = {
  id: 'dev-admin',
  name: 'Plant Administrator (Dev)',
  email: 'admin@indusxr.io',
  role: 'ADMIN',
  badgeId: 'ADM-001'
};

function isSkipAuthEnabled(): boolean {
  try {
    return Boolean(getConfig().skipAuth);
  } catch {
    return false;
  }
}

export interface CachedEntry<T> {
  data: T;
  savedAt: string;
}

export interface ActiveSessionPointer {
  sessionId: string;
  machineId: string;
  procedureCode: string;
  savedAt: string;
}

function fullCacheKey(key: string): string {
  return key.startsWith(CACHE_PREFIX) ? key : `${CACHE_PREFIX}${key}`;
}

export async function writeCache<T>(key: string, data: T): Promise<string> {
  const savedAt = new Date().toISOString();
  const entry: CachedEntry<T> = { data, savedAt };
  await AsyncStorage.setItem(fullCacheKey(key), JSON.stringify(entry));
  return savedAt;
}

export async function readCache<T>(key: string): Promise<CachedEntry<T> | null> {
  try {
    const raw = await AsyncStorage.getItem(fullCacheKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEntry<T>;
    if (!parsed || typeof parsed !== 'object' || !('data' in parsed) || typeof parsed.savedAt !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function removeCache(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(fullCacheKey(key));
  } catch {
    // Cache cleanup is best effort.
  }
}

export async function clearAppCaches(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = (keys || []).filter((key) => key.startsWith(CACHE_PREFIX));
    if (cacheKeys.length > 0) {
      await AsyncStorage.multiRemove(cacheKeys);
    }
  } catch {
    // Cache cleanup is best effort.
  }
}

function activeSessionKey(badgeId: string): string {
  return `activeSession.${badgeId}`;
}

export async function writeActiveSessionPointer(
  badgeId: string,
  pointer: Omit<ActiveSessionPointer, 'savedAt'>
): Promise<void> {
  if (!badgeId) return;
  const entry: ActiveSessionPointer = { ...pointer, savedAt: new Date().toISOString() };
  await AsyncStorage.setItem(fullCacheKey(activeSessionKey(badgeId)), JSON.stringify(entry));
}

export async function readActiveSessionPointer(badgeId: string): Promise<ActiveSessionPointer | null> {
  if (!badgeId) return null;
  try {
    const raw = await AsyncStorage.getItem(fullCacheKey(activeSessionKey(badgeId)));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSessionPointer;
    if (!parsed?.sessionId || !parsed.machineId || !parsed.procedureCode) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearActiveSessionPointer(badgeId: string): Promise<void> {
  if (!badgeId) return;
  await removeCache(activeSessionKey(badgeId));
}

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isRestoring: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    badgeId: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const skipAuth = isSkipAuthEnabled();
  const [user, setUser] = useState<User | null>(skipAuth ? DEV_BYPASS_USER : null);
  const [token, setToken] = useState<string | null>(skipAuth ? 'dev-bypass' : null);
  const [isRestoring, setIsRestoring] = useState(!skipAuth);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const logout = useCallback(async () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    try {
      await Promise.all([
        SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY),
        SecureStore.deleteItemAsync(USER_STORAGE_KEY)
      ]);
    } catch {
      // Continue clearing in-memory state and caches.
    }
    await clearAppCaches();
  }, []);

  useEffect(() => {
    if (skipAuth) return undefined;
    const unregister = registerUnauthorizedHandler(() => {
      void logout();
    });
    return unregister;
  }, [logout, skipAuth]);

  const persistSession = useCallback(async (session: AuthResponse) => {
    setAuthToken(session.token);
    setToken(session.token);
    setUser(session.user);
    try {
      await Promise.all([
        SecureStore.setItemAsync(TOKEN_STORAGE_KEY, session.token),
        SecureStore.setItemAsync(USER_STORAGE_KEY, JSON.stringify(session.user))
      ]);
    } catch {
      // The in-memory session still works for this launch; do not log secrets.
    }
  }, []);

  useEffect(() => {
    if (skipAuth) {
      setIsRestoring(false);
      return undefined;
    }
    let active = true;
    (async () => {
      try {
        const [storedToken, storedUser] = await Promise.all([
          SecureStore.getItemAsync(TOKEN_STORAGE_KEY),
          SecureStore.getItemAsync(USER_STORAGE_KEY)
        ]);
        if (!storedToken || !storedUser) {
          if (active) {
            setAuthToken(null);
            setToken(null);
            setUser(null);
          }
          return;
        }
        let parsedUser: User | null = null;
        try {
          parsedUser = JSON.parse(storedUser) as User;
          if (!parsedUser || !parsedUser.id || !parsedUser.badgeId) parsedUser = null;
        } catch {
          parsedUser = null;
        }
        if (!parsedUser) {
          await Promise.all([
            SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY),
            SecureStore.deleteItemAsync(USER_STORAGE_KEY)
          ]);
          return;
        }

        setAuthToken(storedToken);
        if (active) {
          setToken(storedToken);
          setUser(parsedUser);
        }

        try {
          const { user: validatedUser } = await authApi.me();
          if (active) {
            setUser(validatedUser);
            await SecureStore.setItemAsync(USER_STORAGE_KEY, JSON.stringify(validatedUser));
          }
        } catch (error) {
          if (getApiErrorStatus(error) === 401) {
            await logout();
          }
          // Network failure: keep the cached session until a request proves otherwise.
        }
      } catch {
        // Unreadable secure storage: start signed out.
      } finally {
        if (active) setIsRestoring(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [logout, skipAuth]);

  const login = useCallback(async (email: string, password: string) => {
    const session = await authApi.login(email, password);
    await persistSession(session);
    return session.user;
  }, [persistSession]);

  const register = useCallback(
    async (payload: { name: string; email: string; password: string; badgeId: string }) => {
      const session = await authApi.register(payload);
      await persistSession(session);
      return session.user;
    },
    [persistSession]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isRestoring,
      isAdmin: user?.role === 'ADMIN',
      login,
      register,
      logout
    }),
    [user, token, isRestoring, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}

export { TOKEN_STORAGE_KEY, USER_STORAGE_KEY };
