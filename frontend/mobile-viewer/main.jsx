import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import InductionMotor3DViewer from '../src/components/InductionMotor3DViewer.jsx';

const MACHINE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function postNative(type, payload = {}) {
  try {
    window.ReactNativeWebView?.postMessage(JSON.stringify({ type, ...payload }));
  } catch {
    // The page also runs standalone in a normal browser.
  }
}

function parseParams() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode') === 'ar' ? 'ar' : '3d';
  const rawMachineId = String(params.get('machineId') || '').trim();
  const machineId = MACHINE_ID_PATTERN.test(rawMachineId)
    ? rawMachineId.toUpperCase()
    : 'MACHINE-001';

  // Only allow same-origin model paths/URLs; the page is served from the backend.
  let modelUrl = '';
  const rawModelUrl = String(params.get('modelUrl') || '').trim();
  if (rawModelUrl) {
    if (rawModelUrl.startsWith('/') && !rawModelUrl.startsWith('//')) {
      modelUrl = rawModelUrl;
    } else {
      try {
        const parsed = new URL(rawModelUrl, window.location.origin);
        if (parsed.origin === window.location.origin) {
          modelUrl = `${parsed.pathname}${parsed.search}`;
        }
      } catch {
        modelUrl = '';
      }
    }
  }

  return { mode, machineId, modelUrl };
}

const PARAMS = parseParams();
const IS_AR = PARAMS.mode === 'ar';
const INITIAL_STATE = {
  highlightedComponent: '',
  xray: false,
  exploded: false,
  autoRotate: IS_AR,
  modelScale: 1,
  modelOffset: { x: 0, y: 0 },
  lightingPreset: IS_AR ? 'shopfloor' : 'studio'
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function ViewerApp() {
  const [state, setState] = useState(INITIAL_STATE);
  const [resetSignal, setResetSignal] = useState(0);

  useEffect(() => {
    const api = {
      setState(patch) {
        if (!patch || typeof patch !== 'object') return;
        const next = {};
        if (typeof patch.highlightedComponent === 'string') {
          next.highlightedComponent = patch.highlightedComponent;
        }
        if (typeof patch.xray === 'boolean') next.xray = patch.xray;
        if (typeof patch.exploded === 'boolean') next.exploded = patch.exploded;
        if (typeof patch.autoRotate === 'boolean') next.autoRotate = patch.autoRotate;
        if (typeof patch.modelScale === 'number' && Number.isFinite(patch.modelScale)) {
          next.modelScale = clamp(patch.modelScale, 0.4, 2.5);
        }
        let offsetPatch = null;
        if (patch.modelOffset && typeof patch.modelOffset === 'object') {
          offsetPatch = {
            x: Number(patch.modelOffset.x),
            y: Number(patch.modelOffset.y)
          };
        }
        if (typeof patch.lightingPreset === 'string') next.lightingPreset = patch.lightingPreset;
        if (Object.keys(next).length > 0 || offsetPatch) {
          setState((previous) => ({
            ...previous,
            ...next,
            ...(offsetPatch
              ? {
                  modelOffset: {
                    x: Number.isFinite(offsetPatch.x)
                      ? clamp(offsetPatch.x, -4, 4)
                      : previous.modelOffset.x,
                    y: Number.isFinite(offsetPatch.y)
                      ? clamp(offsetPatch.y, -4, 4)
                      : previous.modelOffset.y
                  }
                }
              : {})
          }));
        }
        if (patch.reset === true) {
          setState({ ...INITIAL_STATE, modelOffset: { ...INITIAL_STATE.modelOffset } });
          setResetSignal((value) => value + 1);
        }
      }
    };
    window.__indusxrViewer = api;
    postNative('mounted', {
      mode: PARAMS.mode,
      machineId: PARAMS.machineId,
      modelUrl: PARAMS.modelUrl
    });
    return () => {
      if (window.__indusxrViewer === api) delete window.__indusxrViewer;
    };
  }, []);

  const handleSelectComponent = useMemo(
    () => (componentKey) => {
      setState((previous) => ({ ...previous, highlightedComponent: componentKey || '' }));
      postNative('select', { componentKey: componentKey || '' });
    },
    []
  );

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'transparent' }}>
      <InductionMotor3DViewer
        machineId={PARAMS.machineId}
        modelUrl={PARAMS.modelUrl}
        highlightedComponent={state.highlightedComponent}
        xray={state.xray}
        exploded={state.exploded}
        transparentBackground={IS_AR}
        lightingPreset={state.lightingPreset}
        fillHeight
        containerHeight="100%"
        modelScale={state.modelScale}
        modelOffset={state.modelOffset}
        autoRotate={state.autoRotate}
        resetSignal={resetSignal}
        onSelectComponent={handleSelectComponent}
        onReady={({ partsCount }) => postNative('ready', { partsCount })}
        onError={(message) => postNative('error', { message })}
      />
    </div>
  );
}

createRoot(document.getElementById('root')).render(<ViewerApp />);
