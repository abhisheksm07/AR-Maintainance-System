const MAX_QR_LENGTH = 512;
const MAX_MACHINE_ID_LENGTH = 64;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function normalizeMachineId(value: unknown): string {
  if (typeof value !== 'string') {
    throw new Error('QR code does not contain a machine ID.');
  }
  const cleaned = value.trim();
  if (!cleaned) {
    throw new Error('QR code does not contain a machine ID.');
  }
  if (CONTROL_CHARS.test(cleaned)) {
    throw new Error('QR code contains invalid control characters.');
  }
  if (cleaned.length > MAX_MACHINE_ID_LENGTH) {
    throw new Error('Machine ID in QR code is too long.');
  }
  return cleaned.toUpperCase();
}

/**
 * Parse either an IndusXR QR JSON payload:
 *   { "system": "INDUSXR", "machineId": "...", "qrIdentifier": "..." }
 * or a plain machine ID / qr identifier printed on a label.
 *
 * Returns a trimmed, uppercase machine identifier and throws a
 * user-presentable Error for malformed or unsafe input.
 */
export function parseMachineQr(raw: string): string {
  if (typeof raw !== 'string') {
    throw new Error('QR code is empty.');
  }
  const text = raw.trim();
  if (!text) {
    throw new Error('QR code is empty.');
  }
  if (text.length > MAX_QR_LENGTH) {
    throw new Error('QR code is too long to be an IndusXR machine label.');
  }
  if (CONTROL_CHARS.test(text)) {
    throw new Error('QR code contains invalid control characters.');
  }

  if (text.startsWith('{') || text.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('QR code is not a valid IndusXR label.');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('QR code is not a valid IndusXR label.');
    }
    const record = parsed as Record<string, unknown>;
    if (record.system !== undefined && String(record.system).trim().toUpperCase() !== 'INDUSXR') {
      throw new Error('Unsupported QR code. Expected an IndusXR machine label.');
    }
    const candidate = record.machineId ?? record.qrIdentifier;
    return normalizeMachineId(candidate);
  }

  return normalizeMachineId(text);
}

export { MAX_MACHINE_ID_LENGTH, MAX_QR_LENGTH };
