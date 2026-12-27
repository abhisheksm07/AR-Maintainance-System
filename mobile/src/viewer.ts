import { getConfig } from './config';

export type ViewerMode = '3d' | 'ar';

export interface ViewerUrlOptions {
  machineId: string;
  modelUrl?: string;
  mode?: ViewerMode;
  apiUrl: string;
}

export function backendOriginFromApiUrl(apiUrl: string): string {
  const trimmed = String(apiUrl || '')
    .trim()
    .replace(/\/+$/, '');
  return trimmed.endsWith('/api') ? trimmed.slice(0, -4) : trimmed;
}

export function buildViewerUrl({
  machineId,
  modelUrl,
  mode = '3d',
  apiUrl
}: ViewerUrlOptions): string {
  const normalizedId = String(machineId || '').trim().toUpperCase();
  if (!normalizedId) {
    throw new Error('Machine ID is required to open the 3D viewer.');
  }
  const origin = backendOriginFromApiUrl(apiUrl);
  const params = new URLSearchParams();
  params.set('machineId', normalizedId);
  params.set('mode', mode === 'ar' ? 'ar' : '3d');
  const trimmedModel = String(modelUrl || '').trim();
  if (trimmedModel) params.set('modelUrl', trimmedModel);
  return `${origin}/mobile-viewer/?${params.toString()}`;
}

export function getViewerUrl(
  machineId: string,
  modelUrl?: string,
  mode: ViewerMode = '3d'
): string {
  const { apiUrl } = getConfig();
  return buildViewerUrl({ machineId, modelUrl, mode, apiUrl });
}

export interface ArRouteInput {
  machineId: string;
  guideCode?: string;
  procedureCode?: string;
  part?: string;
  step?: number;
}

export function buildArRouteParams({
  machineId,
  guideCode,
  procedureCode,
  part,
  step
}: ArRouteInput): {
  pathname: '/(app)/ar/[machineId]';
  params: { machineId: string; [key: string]: string };
} {
  const params: { machineId: string; [key: string]: string } = {
    machineId: String(machineId || '').trim().toUpperCase()
  };
  if (guideCode) params.guideCode = String(guideCode).trim();
  if (procedureCode) params.procedureCode = String(procedureCode).trim();
  if (part) params.part = String(part).trim();
  if (typeof step === 'number' && Number.isFinite(step) && step > 0) {
    params.step = String(Math.floor(step));
  }
  return { pathname: '/(app)/ar/[machineId]', params };
}
