export function formatDateTime(value?: string | number | Date | null): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.getDate().toString().padStart(2, '0');
  const month = date.toLocaleString('en-US', { month: 'short' });
  const hours24 = date.getHours();
  const hours = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  return `${day} ${month} ${date.getFullYear()}, ${hours}:${minutes} ${suffix}`;
}

export function completedStepCount(session: { completedSteps?: unknown[] } | null | undefined): number {
  return Array.isArray(session?.completedSteps) ? session.completedSteps.length : 0;
}

export function formatSavedAt(value?: string | null): string {
  if (!value) return 'no saved time available';
  return formatDateTime(value);
}

const STATUS_LABELS: Record<string, string> = {
  OPERATIONAL: 'Operational',
  WARNING: 'Warning',
  CRITICAL: 'Critical',
  MAINTENANCE: 'Maintenance',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  ABORTED: 'Aborted'
};

export function machineStatusLabel(status?: string): string {
  const key = String(status || '').toUpperCase();
  return STATUS_LABELS[key] || (key ? key.replace(/_/g, ' ') : 'Unknown');
}

export function formatNumber(value: number | undefined | null, digits = 1): string {
  if (value === undefined || value === null || Number.isNaN(Number(value))) return '—';
  const numeric = Number(value);
  return Number.isInteger(numeric) ? String(numeric) : numeric.toFixed(digits);
}
