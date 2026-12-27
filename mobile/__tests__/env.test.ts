import { resolveConfig } from '../src/config';

describe('resolveConfig', () => {
  it('strips trailing slashes and derives the Socket.IO origin from /api', () => {
    const config = resolveConfig(
      { EXPO_PUBLIC_API_URL: 'http://192.168.1.20:5000/api///' },
      true
    );
    expect(config.apiUrl).toBe('http://192.168.1.20:5000/api');
    expect(config.socketUrl).toBe('http://192.168.1.20:5000');
    expect(config.isProduction).toBe(false);
  });

  it('keeps a non-/api API URL as the socket origin', () => {
    const config = resolveConfig({ EXPO_PUBLIC_API_URL: 'https://field.example.com' }, false);
    expect(config.apiUrl).toBe('https://field.example.com');
    expect(config.socketUrl).toBe('https://field.example.com');
    expect(config.isProduction).toBe(true);
  });

  it('honours an explicit socket URL override and trims it', () => {
    const config = resolveConfig(
      {
        EXPO_PUBLIC_API_URL: 'https://field.example.com/api',
        EXPO_PUBLIC_SOCKET_URL: 'https://realtime.example.com/'
      },
      false
    );
    expect(config.apiUrl).toBe('https://field.example.com/api');
    expect(config.socketUrl).toBe('https://realtime.example.com');
  });

  it('derives emulator and simulator hosts unchanged', () => {
    const android = resolveConfig(
      { EXPO_PUBLIC_API_URL: 'http://10.0.2.2:5000/api' },
      true
    );
    expect(android.socketUrl).toBe('http://10.0.2.2:5000');
    const ios = resolveConfig(
      { EXPO_PUBLIC_API_URL: 'http://localhost:5000/api' },
      true
    );
    expect(ios.apiUrl).toBe('http://localhost:5000/api');
  });

  it('raises a readable error when the API URL is missing', () => {
    expect(() => resolveConfig({}, true)).toThrow(/EXPO_PUBLIC_API_URL is missing/);
    expect(() => resolveConfig({ EXPO_PUBLIC_API_URL: '   ' }, true)).toThrow(
      /EXPO_PUBLIC_API_URL is missing/
    );
  });

  it('rejects malformed and non-http URLs', () => {
    expect(() => resolveConfig({ EXPO_PUBLIC_API_URL: 'not-a-url' }, true)).toThrow(
      /must be a valid absolute URL/
    );
    expect(() => resolveConfig({ EXPO_PUBLIC_API_URL: 'ftp://field.example.com/api' }, true)).toThrow(
      /must start with http:\/\/ or https:\/\//
    );
    expect(() =>
      resolveConfig(
        {
          EXPO_PUBLIC_API_URL: 'https://field.example.com/api',
          EXPO_PUBLIC_SOCKET_URL: 'ws://realtime.example.com'
        },
        true
      )
    ).toThrow(/EXPO_PUBLIC_SOCKET_URL must start with http:\/\/ or https:\/\//);
  });

  it('requires HTTPS for production API and socket URLs', () => {
    expect(() =>
      resolveConfig({ EXPO_PUBLIC_API_URL: 'http://field.example.com/api' }, false)
    ).toThrow(/must use HTTPS when __DEV__ is false/);
    expect(() =>
      resolveConfig(
        {
          EXPO_PUBLIC_API_URL: 'https://field.example.com/api',
          EXPO_PUBLIC_SOCKET_URL: 'http://realtime.example.com'
        },
        false
      )
    ).toThrow(/EXPO_PUBLIC_SOCKET_URL must use HTTPS when __DEV__ is false/);
  });

  it('allows plain HTTP in a production build only for loopback/LAN hosts with the explicit opt-in', () => {
    const config = resolveConfig(
      {
        EXPO_PUBLIC_API_URL: 'http://10.151.192.46:5000/api',
        EXPO_PUBLIC_ALLOW_INSECURE_HTTP: 'true'
      },
      false
    );
    expect(config.apiUrl).toBe('http://10.151.192.46:5000/api');
    expect(config.socketUrl).toBe('http://10.151.192.46:5000');
    expect(config.isProduction).toBe(true);

    const lan = resolveConfig(
      {
        EXPO_PUBLIC_API_URL: 'http://192.168.1.25:5000/api',
        EXPO_PUBLIC_SOCKET_URL: 'http://172.16.0.10:5000',
        EXPO_PUBLIC_ALLOW_INSECURE_HTTP: 'true'
      },
      false
    );
    expect(lan.apiUrl).toBe('http://192.168.1.25:5000/api');
    expect(lan.socketUrl).toBe('http://172.16.0.10:5000');
  });

  it('still rejects plain HTTP to public hosts even when EXPO_PUBLIC_ALLOW_INSECURE_HTTP is true', () => {
    expect(() =>
      resolveConfig(
        {
          EXPO_PUBLIC_API_URL: 'http://api.example.com/api',
          EXPO_PUBLIC_ALLOW_INSECURE_HTTP: 'true'
        },
        false
      )
    ).toThrow(/loopback or private LAN hosts/);
    expect(() =>
      resolveConfig(
        {
          EXPO_PUBLIC_API_URL: 'http://192.168.1.25:5000/api',
          EXPO_PUBLIC_SOCKET_URL: 'http://socket.example.com',
          EXPO_PUBLIC_ALLOW_INSECURE_HTTP: 'true'
        },
        false
      )
    ).toThrow(/loopback or private LAN hosts/);
  });

  it('enables skipAuth only in dev or explicit LAN test mode, never in strict HTTPS production', () => {
    const dev = resolveConfig(
      { EXPO_PUBLIC_API_URL: 'http://localhost:5000/api', EXPO_PUBLIC_SKIP_AUTH: 'true' },
      true
    );
    expect(dev.skipAuth).toBe(true);

    const lan = resolveConfig(
      {
        EXPO_PUBLIC_API_URL: 'http://192.168.1.25:5000/api',
        EXPO_PUBLIC_ALLOW_INSECURE_HTTP: 'true',
        EXPO_PUBLIC_SKIP_AUTH: 'true'
      },
      false
    );
    expect(lan.skipAuth).toBe(true);

    const prod = resolveConfig(
      { EXPO_PUBLIC_API_URL: 'https://api.example.com/api', EXPO_PUBLIC_SKIP_AUTH: 'true' },
      false
    );
    expect(prod.skipAuth).toBe(false);
  });
});
