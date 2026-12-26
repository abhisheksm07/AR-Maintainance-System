export interface AppConfig {
  apiUrl: string;
  socketUrl: string;
  isProduction: boolean;
}

export interface ConfigEnv {
  EXPO_PUBLIC_API_URL?: string;
  EXPO_PUBLIC_SOCKET_URL?: string;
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

/**
 * Resolve and validate the runtime configuration.
 * - API URL is required and stripped of trailing slashes.
 * - Socket origin is an optional override, otherwise derived by removing a
 *   trailing /api segment from the API URL.
 * - Production builds refuse plain HTTP.
 */
export function resolveConfig(env: ConfigEnv, isDev: boolean): AppConfig {
  const rawApi = String(env.EXPO_PUBLIC_API_URL || '').trim();
  if (!rawApi) {
    throw new Error(
      'EXPO_PUBLIC_API_URL is missing. Set it in mobile/.env or the shell before starting IndusXR Field.'
    );
  }

  const apiUrl = stripTrailingSlashes(rawApi);
  const apiParsed = parseHttpUrl(apiUrl, 'EXPO_PUBLIC_API_URL');

  if (!isDev && apiParsed.protocol !== 'https:') {
    throw new Error('EXPO_PUBLIC_API_URL must use HTTPS when __DEV__ is false.');
  }

  const rawSocket = String(env.EXPO_PUBLIC_SOCKET_URL || '').trim();
  let socketUrl: string;
  if (rawSocket) {
    socketUrl = stripTrailingSlashes(rawSocket);
    const socketParsed = parseHttpUrl(socketUrl, 'EXPO_PUBLIC_SOCKET_URL');
    if (!isDev && socketParsed.protocol !== 'https:') {
      throw new Error('EXPO_PUBLIC_SOCKET_URL must use HTTPS when __DEV__ is false.');
    }
  } else if (apiUrl.endsWith('/api')) {
    socketUrl = apiUrl.slice(0, -4);
  } else {
    socketUrl = apiUrl;
  }

  return {
    apiUrl,
    socketUrl,
    isProduction: !isDev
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
      EXPO_PUBLIC_SOCKET_URL: process.env.EXPO_PUBLIC_SOCKET_URL
    },
    isDev
  );
}
