export interface AppConfig {
  apiUrl: string;
  socketUrl: string;
  isProduction: boolean;
  skipAuth?: boolean;
}

export interface ConfigEnv {
  EXPO_PUBLIC_API_URL?: string;
  EXPO_PUBLIC_SOCKET_URL?: string;
  EXPO_PUBLIC_ALLOW_INSECURE_HTTP?: string;
  EXPO_PUBLIC_SKIP_AUTH?: string;
}

function stripTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '');
}

function parseHttpUrl(value: string, name: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid absolute URL (for example http://192.168.1.20:5000/api).`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${name} must start with http:// or https://.`);
  }
  if (!parsed.hostname) {
    throw new Error(`${name} must include a host name.`);
  }
  return parsed;
}

function isLocalOrLanHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  const parts = host.split('.');
  if (parts.length !== 4 || !parts.every((p) => /^\d+$/.test(p))) return false;
  const nums = parts.map(Number);
  if (nums.some((n) => n < 0 || n > 255)) return false;
  const [a, b] = nums;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

/**
 * Resolve and validate the runtime configuration.
 * - API URL is required and stripped of trailing slashes.
 * - Socket origin is an optional override, otherwise derived by removing a
 *   trailing /api segment from the API URL.
 * - Production builds refuse plain HTTP unless the local LAN test opt-in
 *   EXPO_PUBLIC_ALLOW_INSECURE_HTTP=true is explicitly set for a loopback or
 *   RFC1918 LAN host.
 */
export function resolveConfig(env: ConfigEnv, isDev: boolean): AppConfig {
  const rawApi = String(env.EXPO_PUBLIC_API_URL || '').trim();
  if (!rawApi) {
    throw new Error(
      'EXPO_PUBLIC_API_URL is missing. Set it in mobile/.env or the shell before starting IndusXR Field.'
    );
  }

  const allowInsecureHttp = String(env.EXPO_PUBLIC_ALLOW_INSECURE_HTTP || '').trim() === 'true';
  const apiUrl = stripTrailingSlashes(rawApi);
  const apiParsed = parseHttpUrl(apiUrl, 'EXPO_PUBLIC_API_URL');

  if (!isDev && apiParsed.protocol !== 'https:') {
    if (!allowInsecureHttp) {
      throw new Error('EXPO_PUBLIC_API_URL must use HTTPS when __DEV__ is false.');
    }
    if (!isLocalOrLanHost(apiParsed.hostname)) {
      throw new Error(
        'EXPO_PUBLIC_ALLOW_INSECURE_HTTP only permits loopback or private LAN hosts for EXPO_PUBLIC_API_URL.'
      );
    }
  }

  const rawSocket = String(env.EXPO_PUBLIC_SOCKET_URL || '').trim();
  let socketUrl: string;
  if (rawSocket) {
    socketUrl = stripTrailingSlashes(rawSocket);
    const socketParsed = parseHttpUrl(socketUrl, 'EXPO_PUBLIC_SOCKET_URL');
    if (!isDev && socketParsed.protocol !== 'https:') {
      if (!allowInsecureHttp) {
        throw new Error('EXPO_PUBLIC_SOCKET_URL must use HTTPS when __DEV__ is false.');
      }
      if (!isLocalOrLanHost(socketParsed.hostname)) {
        throw new Error(
          'EXPO_PUBLIC_ALLOW_INSECURE_HTTP only permits loopback or private LAN hosts for EXPO_PUBLIC_SOCKET_URL.'
        );
      }
    }
  } else if (apiUrl.endsWith('/api')) {
    socketUrl = apiUrl.slice(0, -4);
  } else {
    socketUrl = apiUrl;
  }

  const skipAuthRequested = String(env.EXPO_PUBLIC_SKIP_AUTH || '').trim() === 'true';
  const skipAuth = skipAuthRequested && (isDev || allowInsecureHttp);

  return {
    apiUrl,
    socketUrl,
    isProduction: !isDev,
    skipAuth
  };
}

/**
 * Read the Expo inlined public environment variables at runtime.
 * Static property reads are required so Expo/Metro can inline them.
 */
export function getConfig(): AppConfig {
  const isDev = typeof __DEV__ === 'undefined' ? true : __DEV__;
  return resolveConfig(
    {
      EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
      EXPO_PUBLIC_SOCKET_URL: process.env.EXPO_PUBLIC_SOCKET_URL,
      EXPO_PUBLIC_ALLOW_INSECURE_HTTP: process.env.EXPO_PUBLIC_ALLOW_INSECURE_HTTP,
      EXPO_PUBLIC_SKIP_AUTH: process.env.EXPO_PUBLIC_SKIP_AUTH
    },
    isDev
  );
}
