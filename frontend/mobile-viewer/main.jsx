import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import InductionMotor3DViewer from '../src/components/InductionMotor3DViewer.jsx';
import { getStepChoreography } from '../src/data/stepChoreography.js';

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
  showPartLabels: false,
  showEnvironment: !IS_AR,
  partLabels: [],
  stepNumber: 0,
  choreoPlaying: true,
  choreoSpeed: 1,
  choreoReplayKey: 0,
  choreoSeek: null,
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
        if (typeof patch.showPartLabels === 'boolean') next.showPartLabels = patch.showPartLabels;
        if (typeof patch.showEnvironment === 'boolean') next.showEnvironment = patch.showEnvironment;
        if (Array.isArray(patch.partLabels)) {
          next.partLabels = patch.partLabels
            .filter((item) => item && typeof item.componentKey === 'string')
            .map((item) => ({
              componentKey: item.componentKey,
              name: typeof item.name === 'string' ? item.name : item.componentKey,
              partNumber: typeof item.partNumber === 'string' ? item.partNumber : ''
            }));
        }
        if (typeof patch.stepNumber === 'number' && Number.isFinite(patch.stepNumber)) {
          next.stepNumber = Math.max(0, Math.floor(patch.stepNumber));
        }
        if (typeof patch.choreoPlaying === 'boolean') next.choreoPlaying = patch.choreoPlaying;
        if (typeof patch.choreoSpeed === 'number' && Number.isFinite(patch.choreoSpeed)) {
          next.choreoSpeed = clamp(patch.choreoSpeed, 0.25, 4);
        }
        if (typeof patch.choreoReplayKey === 'number' && Number.isFinite(patch.choreoReplayKey)) {
          next.choreoReplayKey = patch.choreoReplayKey;
        }
        if (patch.choreoSeek === null) {
          next.choreoSeek = null;
        } else if (patch.choreoSeek && typeof patch.choreoSeek === 'object') {
          const tVal = Number(patch.choreoSeek.t);
          const seqVal = Number(patch.choreoSeek.seq);
          if (Number.isFinite(tVal) && Number.isFinite(seqVal)) {
            next.choreoSeek = { seq: seqVal, t: clamp(tVal, 0, 1) };
          }
        }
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

  const choreography = useMemo(
    () => (state.stepNumber > 0 ? getStepChoreography(PARAMS.machineId, state.stepNumber) : null),
    [state.stepNumber]
  );

  const handleChoreoBeat = useMemo(
    () => (info) => {
      if (!info) return;
      postNative('choreoBeat', {
        index: info.index ?? 0,
        total: info.total ?? 1,
        caption: typeof info.caption === 'string' ? info.caption : '',
        progress: typeof info.progress === 'number' ? info.progress : 0,
        finished: Boolean(info.finished)
      });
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
        partLabels={state.partLabels}
        showPartLabels={state.showPartLabels}
        showEnvironment={IS_AR ? false : state.showEnvironment}
        choreography={choreography}
        choreoPlaying={state.choreoPlaying}
        choreoSpeed={state.choreoSpeed}
        choreoReplayKey={state.choreoReplayKey}
        choreoSeek={state.choreoSeek}
        onChoreoBeat={handleChoreoBeat}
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
