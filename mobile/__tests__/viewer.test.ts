import { backendOriginFromApiUrl, buildViewerUrl } from '../src/viewer';

describe('viewer URL builder', () => {
  it('derives the backend origin from an /api URL', () => {
    expect(backendOriginFromApiUrl('http://192.168.1.20:5000/api/')).toBe(
      'http://192.168.1.20:5000'
    );
    expect(backendOriginFromApiUrl('https://field.example.com/api')).toBe(
      'https://field.example.com'
    );
    expect(backendOriginFromApiUrl('https://field.example.com')).toBe(
      'https://field.example.com'
    );
  });

  it('builds an encoded 3D viewer URL with machine and model parameters', () => {
    const raw = buildViewerUrl({
      machineId: ' machine-002 ',
      modelUrl: '/assets/models/centrifugal_process_pump.glb',
      mode: '3d',
      apiUrl: 'http://192.168.1.20:5000/api/'
    });
    const url = new URL(raw);
    expect(url.origin).toBe('http://192.168.1.20:5000');
    expect(url.pathname).toBe('/mobile-viewer/');
    expect(url.searchParams.get('machineId')).toBe('MACHINE-002');
    expect(url.searchParams.get('mode')).toBe('3d');
    expect(url.searchParams.get('modelUrl')).toBe(
      '/assets/models/centrifugal_process_pump.glb'
    );
  });

  it('switches to AR mode and omits an empty model URL', () => {
    const url = new URL(
      buildViewerUrl({
        machineId: 'machine-003',
        mode: 'ar',
        apiUrl: 'https://field.example.com/api'
      })
    );
    expect(url.origin).toBe('https://field.example.com');
    expect(url.searchParams.get('machineId')).toBe('MACHINE-003');
    expect(url.searchParams.get('mode')).toBe('ar');
    expect(url.searchParams.has('modelUrl')).toBe(false);
  });

  it('rejects a missing machine ID', () => {
    expect(() =>
      buildViewerUrl({
        machineId: '   ',
        apiUrl: 'http://localhost:5000/api'
      })
    ).toThrow(/Machine ID is required/);
  });
});
