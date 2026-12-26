import { MAX_MACHINE_ID_LENGTH, MAX_QR_LENGTH, parseMachineQr } from '../src/qr';

describe('parseMachineQr', () => {
  it('parses an IndusXR JSON label payload', () => {
    const raw = JSON.stringify({
      system: 'INDUSXR',
      machineId: ' machine-001 ',
      qrIdentifier: 'QR-1'
    });
    expect(parseMachineQr(raw)).toBe('MACHINE-001');
  });

  it('falls back to qrIdentifier when machineId is absent', () => {
    const raw = JSON.stringify({ system: 'indusxr', qrIdentifier: 'Lathe-04' });
    expect(parseMachineQr(raw)).toBe('LATHE-04');
  });

  it('accepts a plain machine ID with whitespace and mixed case', () => {
    expect(parseMachineQr('  pump-07\n')).toBe('PUMP-07');
  });

  it('rejects empty and whitespace-only input', () => {
    expect(() => parseMachineQr('')).toThrow('QR code is empty.');
    expect(() => parseMachineQr('   ')).toThrow('QR code is empty.');
  });

  it('rejects malformed JSON and non-IndusXR labels', () => {
    expect(() => parseMachineQr('{bad json')).toThrow('QR code is not a valid IndusXR label.');
    expect(() =>
      parseMachineQr(JSON.stringify({ system: 'OTHER', machineId: 'M-1' }))
    ).toThrow('Unsupported QR code. Expected an IndusXR machine label.');
    expect(() => parseMachineQr('[]')).toThrow('QR code is not a valid IndusXR label.');
    expect(() => parseMachineQr(JSON.stringify({ system: 'INDUSXR' }))).toThrow(
      'QR code does not contain a machine ID.'
    );
  });

  it('rejects oversized payloads and machine IDs', () => {
    expect(() => parseMachineQr('A'.repeat(MAX_QR_LENGTH + 1))).toThrow(
      'QR code is too long to be an IndusXR machine label.'
    );
    expect(() => parseMachineQr('A'.repeat(MAX_MACHINE_ID_LENGTH + 1))).toThrow(
      'Machine ID in QR code is too long.'
    );
  });

  it('rejects control characters', () => {
    expect(() => parseMachineQr('MACHINE\u000001')).toThrow(
      'QR code contains invalid control characters.'
    );
    expect(() =>
      parseMachineQr(JSON.stringify({ system: 'INDUSXR', machineId: 'MACHINE\u001f01' }))
    ).toThrow('QR code contains invalid control characters.');
  });
});
