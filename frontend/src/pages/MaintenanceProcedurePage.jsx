import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Factory,
  Gauge,
  HardHat,
  Layers,
  ListChecks,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sun,
  Tag,
  Wrench,
  XCircle
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import InductionMotor3DViewer from '../components/InductionMotor3DViewer.jsx';
import { LIGHTING_PRESETS } from '../data/pbrMaterials.js';
import { resolveMachineAnimationState } from '../data/machineAnimations.js';
import { getStepChoreography } from '../data/stepChoreography.js';

const PRESET_ORDER = ['studio', 'shopfloor', 'daylight', 'darkbay'];

// Internal parts across all 10 machines that benefit from automatic X-ray shell view
const INTERNAL_COMPONENTS = new Set([
  'Stator',
  'Rotor',
  'Bearings',
  'Impeller',
  'MechanicalSeal',
  'ScrewRotors',
  'OilSeparatorTank',
  'HelicalBullGear',
  'InputPinion',
  'TaperedBearings',
  'PlatePack',
  'PistonAssembly',
  'RodSeals',
  'SunGear',
  'PlanetGears',
  'CarrierBearings',
  'WedgeGate',
  'StemPacking',
  'ClawRotor',
  'RectifierBridge',
  'JournalBearings',
  'CenterHousing'
]);

export default function MaintenanceProcedurePage() {
  const { procedureCode } = useParams();
  const { user, login, register } = useAuth();
  const rootRef = useRef(null);
  const videoRef = useRef(null);
  const sessionPromiseRef = useRef({ key: '', promise: null });

  const [procedure, setProcedure] = useState(null);
  const [machine, setMachine] = useState(null);
  const [session, setSession] = useState(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [safetyChecked, setSafetyChecked] = useState(false);
  const [checkedItems, setCheckedItems] = useState({});
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');

  // Interactive 3D / AR / HUD controls
  const [xray, setXray] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [showAllPins, setShowAllPins] = useState(true);
  const [showPartLabels, setShowPartLabels] = useState(false);
  const [showEnvironment, setShowEnvironment] = useState(true);
  const [latestReading, setLatestReading] = useState(null);
  const [choreoPlaying, setChoreoPlaying] = useState(true);
  const [choreoSpeed, setChoreoSpeed] = useState(1);
  const [choreoReplayKey, setChoreoReplayKey] = useState(0);
  const [choreoSeek, setChoreoSeek] = useState(null);
  const [choreoStatus, setChoreoStatus] = useState({ index: 0, total: 1, caption: '', progress: 0, finished: false });
  const [lightingPreset, setLightingPreset] = useState('studio');
  const [resetSignal, setResetSignal] = useState(0);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');

  // Load procedure & create exactly ONE logged session across React.StrictMode remounts
  useEffect(() => {
    let active = true;
    setProcedure(null);
    setSession(null);
    setLoadError('');
    setError('');
    setActiveStepIdx(0);
    setSafetyChecked(false);
    setCheckedItems({});

    api
      .get(`/maintenance/procedures/${procedureCode}`)
      .then(async (res) => {
        if (!active) return;
        const loadedProc = res.data.procedure;
        setProcedure(loadedProc);
        setMachine(res.data.machine);

        if (!user?.badgeId) {
          sessionPromiseRef.current = { key: '', promise: null };
          return;
        }

        const cacheKey = `${procedureCode}:${user.badgeId}`;
        if (sessionPromiseRef.current.key !== cacheKey || !sessionPromiseRef.current.promise) {
          sessionPromiseRef.current = {
            key: cacheKey,
            promise: api.post('/maintenance/sessions', {
              machineId: loadedProc.machineId,
              procedureCode: loadedProc.procedureCode,
              executionMode: 'WEB'
            })
          };
        }

        try {
          const sessionRes = await sessionPromiseRef.current.promise;
          if (active) setSession(sessionRes.data.session);
        } catch (sessionErr) {
          // If the running backend enforces single-active-session lock (409), resume it seamlessly
          const existingSession = sessionErr.response?.data?.session;
          if (sessionErr.response?.status === 409 && existingSession) {
            if (active) setSession(existingSession);
            return;
          }
          sessionPromiseRef.current = { key: '', promise: null };
          if (active) {
            setLoadError(
              sessionErr.response?.data?.message || 'Unable to start a guided maintenance session.'
            );
          }
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err.response?.data?.message || 'Unable to load this maintenance procedure.');
        }
      });

    return () => {
      active = false;
    };
  }, [procedureCode, user?.badgeId]);

  // Auto-align X-Ray & Explode when changing steps
  const currentStep = procedure?.steps?.[activeStepIdx] || null;
  useEffect(() => {
    if (!currentStep) return;
    setXray(INTERNAL_COMPONENTS.has(currentStep.associatedComponentKey));
    setExploded(currentStep.animationTrigger === 'EXPLODE_INTERNAL_CORE');
  }, [currentStep]);

  // Native Fullscreen sync (plus CSS fallback when Fullscreen API is unavailable)
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) setIsFullscreen(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const el = rootRef.current;
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (el?.requestFullscreen) await el.requestFullscreen();
      } catch {
        // CSS .is-fullscreen fallback still expands cleanly
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
      } catch {
        // Already exited
      }
    }
  }, [isFullscreen]);

  // Optional live camera AR background inside the cockpit (with unmount track-leak guard)
  useEffect(() => {
    if (!cameraOn) {
      setCameraError('');
      return undefined;
    }
    let stream = null;
    let cancelled = false;

    async function startCam() {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setCameraError('Camera API unavailable (needs HTTPS or localhost).');
          setCameraOn(false);
        }
        return;
      }
      try {
        const ms = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        if (cancelled) {
          ms.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = ms;
        if (videoRef.current) videoRef.current.srcObject = ms;
        setCameraError('');
      } catch (err) {
        if (!cancelled) {
          setCameraError(`Camera blocked (${err.message}). Showing PBR Studio.`);
          setCameraOn(false);
        }
      }
    }
    startCam();

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [cameraOn]);

  const stepPins = useMemo(() => {
    if (!procedure || !session) return [];
    return procedure.steps.map((step, idx) => ({
      stepNumber: step.stepNumber,
      componentKey: step.associatedComponentKey,
      title: step.title,
      active: idx === activeStepIdx,
      done: session.completedSteps.some((c) => c.stepNumber === step.stepNumber),
      isSafetyCritical: step.isSafetyCritical
    }));
  }, [procedure, session, activeStepIdx]);

  const targetMachineId = machine?.machineId || procedure?.machineId || '';

  const animationState = useMemo(
    () =>
      resolveMachineAnimationState({
        machineId: targetMachineId || 'MACHINE-001',
        machine,
        reading: latestReading,
        openFaults: []
      }),
    [targetMachineId, machine, latestReading]
  );

  const stepChoreography = useMemo(
    () => (targetMachineId && currentStep ? getStepChoreography(targetMachineId, currentStep.stepNumber) : null),
    [targetMachineId, currentStep]
  );

  useEffect(() => {
    setChoreoPlaying(true);
    setChoreoSeek(null);
    setChoreoStatus({ index: 0, total: stepChoreography?.beats?.length || 1, caption: stepChoreography?.beats?.[0]?.caption || '', progress: 0, finished: false });
  }, [targetMachineId, currentStep?.stepNumber, stepChoreography]);

  const handleChoreoBeat = useCallback((info) => {
    setChoreoStatus((prev) =>
      prev.index === info.index && prev.finished === info.finished && Math.abs(prev.progress - info.progress) < 0.015
        ? prev
        : info
    );
    if (info.finished) {
      setChoreoPlaying(false);
    }
  }, []);

  useEffect(() => {
    if (!targetMachineId) return;
    let cancelled = false;
    api
      .get(`/telemetry/${targetMachineId}`)
      .then((res) => {
        if (cancelled) return;
        const rows = res.data?.readings || [];
        setLatestReading(rows.length ? rows[rows.length - 1] : null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [targetMachineId]);

  if (!user) {
    return (
      <main className="page-container page-container-narrow">
        <Link to="/machines" className="back-link">
          <ArrowLeft size={14} /> Machine library
        </Link>
        <div className="card">
          <div className="empty-state">
            <span className="empty-icon">
              <Lock size={22} />
            </span>
            <h3>Sign in to start a guided procedure</h3>
            <p>
              Procedure steps are safety-gated and recorded against your technician badge. Sign in with
              your operator account to start or resume this procedure.
            </p>
            <Link to="/login" className="btn btn-primary btn-sm" style={{ marginTop: '0.5rem' }}>
              Operator sign in
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!procedure || !session || !currentStep) {
    return (
      <main className="page-container page-container-narrow">
        <Link to="/machines" className="back-link">
          <ArrowLeft size={14} /> Machine library
        </Link>
        {loadError ? (
          <div className="alert-error" role="alert">
            {loadError}
          </div>
        ) : (
          <div className="card loading-card">
            <div className="loading-state">
              <span className="spinner" /> Initializing guided maintenance cockpit…
            </div>
          </div>
        )}
      </main>
    );
  }

  const totalSteps = procedure.steps.length;
  const completedCount = session.completedSteps.length;
  const progressPct = Math.round((completedCount / totalSteps) * 100);
  const isComplete = session.status === 'COMPLETED';
  const isStepCompleted = session.completedSteps.some(
    (c) => c.stepNumber === currentStep.stepNumber
  );
  const completeDisabled = isStepCompleted || (currentStep.isSafetyCritical && !safetyChecked);

  const handleSelectStep = (idx) => {
    setActiveStepIdx(idx);
    setSafetyChecked(false);
    setError('');
    setRightOpen(true);
    setChoreoPlaying(true);
    setChoreoSeek(null);
    setChoreoReplayKey((k) => k + 1);
  };

  const handleSelectPin = (stepNumber) => {
    const idx = procedure.steps.findIndex((s) => s.stepNumber === stepNumber);
    if (idx >= 0) handleSelectStep(idx);
  };

  const handleCompleteStep = async () => {
    setError('');
    try {
      const { data } = await api.patch(`/maintenance/sessions/${session._id}/step`, {
        stepNumber: currentStep.stepNumber,
        safetyVerified: currentStep.isSafetyCritical ? safetyChecked : true
      });
      setSession(data.session);
      setSafetyChecked(false);
      if (activeStepIdx < totalSteps - 1) {
        setActiveStepIdx((idx) => idx + 1);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to verify step');
    }
  };

  const toggleChecklist = (i) => {
    const key = `${currentStep.stepNumber}:${i}`;
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeCallout = {
    componentKey: currentStep.associatedComponentKey,
    stepNumber: currentStep.stepNumber,
    title: currentStep.title,
    actionText:
      currentStep.detailedSteps?.[0] ||
      (currentStep.instructions || '').slice(0, 110),
    passCriteria: currentStep.expectedMeasurement || '',
    isSafetyCritical: currentStep.isSafetyCritical
  };

  return (
    <div
      ref={rootRef}
      className={`cockpit-root${isFullscreen ? ' is-fullscreen' : ''}`}
    >
      {/* Compact Header Strip */}
      <header className="cockpit-topbar">
        <div className="cockpit-top-left">
          <Link to={`/machines/${targetMachineId}`} className="cockpit-back">
            <ArrowLeft size={13} /> {targetMachineId}
          </Link>
          <div className="cockpit-heading">
            <div className="cockpit-title-row">
              <span className="badge badge-info mono">{procedure.procedureCode}</span>
              <h1 className="cockpit-title">{procedure.title}</h1>
            </div>
          </div>
        </div>

        <div className="cockpit-top-right">
          <span className="badge badge-warn">
            <Clock size={11} /> {procedure.estimatedMinutes} min
          </span>
          <div className="cockpit-progress-mini" aria-label={`Progress ${progressPct}%`}>
            <div className="bar">
              <div className="fill" style={{ width: `${progressPct}%` }} />
            </div>
            <span>
              {completedCount}/{totalSteps} ({progressPct}%)
            </span>
          </div>
          {isComplete && (
            <Link to="/history" className="btn btn-secondary btn-sm">
              Audit <ArrowRight size={13} />
            </Link>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen HUD' : 'Open fullscreen 3D/AR HUD'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{isFullscreen ? 'Exit FS' : 'Fullscreen HUD'}</span>
          </button>
        </div>
      </header>

      {/* 3-Pane Single-Screen Body (becomes glass overlays over full 3D/AR in Fullscreen) */}
      <div
        className={`cockpit-body${!leftOpen ? ' left-collapsed' : ''}${
          !rightOpen ? ' right-collapsed' : ''
        }`}
      >
        {/* LEFT: All Steps Visible at Once */}
        <aside className={`cockpit-left${!leftOpen ? ' is-collapsed' : ''}`} aria-label="All procedure steps">
          <div className="cockpit-pane-head">
            {leftOpen && <span>All steps ({totalSteps})</span>}
            <button
              type="button"
              className="cockpit-pane-toggle"
              aria-label={leftOpen ? 'Collapse steps list' : 'Expand steps list'}
              onClick={() => setLeftOpen((v) => !v)}
            >
              {leftOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
            </button>
          </div>

          {leftOpen && (
            <div className="cockpit-step-list">
              {procedure.steps.map((step, idx) => {
                const done = session.completedSteps.some((c) => c.stepNumber === step.stepNumber);
                const isActive = idx === activeStepIdx;
                return (
                  <button
                    key={step.stepNumber}
                    type="button"
                    className={`cockpit-step-item${isActive ? ' is-active' : ''}${
                      done ? ' is-done' : ''
                    }`}
                    aria-current={isActive ? 'step' : undefined}
                    onClick={() => handleSelectStep(idx)}
                  >
                    <span className="cockpit-step-num">
                      {done ? (
                        <CheckCircle2 size={13} />
                      ) : (
                        String(step.stepNumber).padStart(2, '0')
                      )}
                    </span>
                    <div className="cockpit-step-meta">
                      <div className="cockpit-step-name">{step.title}</div>
                      <div className="cockpit-step-part">
                        <MapPin size={10} /> {step.associatedComponentKey}
                        {step.isSafetyCritical && <ShieldAlert size={11} color="#ef4444" />}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* CENTER: Dominant 3D / AR Interactive Stage with Projected Callouts */}
        <section className="cockpit-stage" aria-label="Interactive 3D AR stage">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`cockpit-camera-video${cameraOn ? ' is-live' : ''}`}
          />

          <div className="cockpit-canvas-wrap">
            <InductionMotor3DViewer
              machineId={targetMachineId}
              modelUrl={machine?.assets?.modelUrl || ''}
              highlightedComponent={currentStep.associatedComponentKey}
              xray={xray}
              exploded={exploded}
              animationTrigger={currentStep.animationTrigger}
              transparentBackground={cameraOn}
              lightingPreset={lightingPreset}
              fillHeight={true}
              resetSignal={resetSignal}
              callout={activeCallout}
              stepPins={stepPins}
              showAllPins={showAllPins}
              partLabels={machine?.components || []}
              showPartLabels={showPartLabels}
              showEnvironment={showEnvironment}
              animationState={animationState}
              choreography={stepChoreography}
              choreoPlaying={choreoPlaying}
              choreoSpeed={choreoSpeed}
              choreoReplayKey={choreoReplayKey}
              choreoSeek={choreoSeek}
              onChoreoBeat={handleChoreoBeat}
              pinSafeInsets={
                isFullscreen
                  ? {
                      left: leftOpen ? 268 : 28,
                      right: rightOpen ? 338 : 28,
                      top: 66,
                      bottom: 84
                    }
                  : { left: 28, right: 28, top: 48, bottom: 76 }
              }
              onSelectPin={handleSelectPin}
              onSelectComponent={(compKey) => {
                const idx = procedure.steps.findIndex((s) => s.associatedComponentKey === compKey);
                if (idx >= 0) handleSelectStep(idx);
              }}
            />
          </div>

          <div className="cockpit-stage-badge">
            <Activity size={12} />
            <span>
              Step {currentStep.stepNumber}/{totalSteps} · Touch: {currentStep.associatedComponentKey}
            </span>
          </div>

          {cameraError && (
            <div className="cockpit-camera-msg" role="status">
              {cameraError}
            </div>
          )}

          {/* Floating Action Playback Bar (when step has 3D choreography) */}
          {stepChoreography && (
            <div className="choreo-bar" role="region" aria-label="3D step animation playback">
              <button
                type="button"
                className="choreo-btn"
                title={choreoStatus.finished ? 'Replay step' : choreoPlaying ? 'Pause' : 'Play'}
                onClick={() => {
                  if (choreoStatus.finished) {
                    setChoreoSeek(null);
                    setChoreoStatus((prev) => ({ ...prev, progress: 0, finished: false }));
                    setChoreoReplayKey((k) => k + 1);
                    setChoreoPlaying(true);
                  } else {
                    setChoreoPlaying((p) => !p);
                  }
                }}
              >
                {choreoStatus.finished ? (
                  <RotateCcw size={13} />
                ) : choreoPlaying ? (
                  <Pause size={13} />
                ) : (
                  <Play size={13} />
                )}
              </button>
              <button
                type="button"
                className="choreo-btn"
                title="Restart step from beginning"
                onClick={() => {
                  setChoreoSeek(null);
                  setChoreoStatus((prev) => ({ ...prev, progress: 0, finished: false }));
                  setChoreoReplayKey((k) => k + 1);
                  setChoreoPlaying(true);
                }}
              >
                <RotateCcw size={13} />
              </button>
              <button
                type="button"
                className="choreo-speed"
                title="Cycle speed"
                onClick={() => setChoreoSpeed((s) => (s === 0.5 ? 1 : s === 1 ? 2 : 0.5))}
              >
                {choreoSpeed}x
              </button>
              <input
                type="range"
                className="choreo-scrub"
                min={0}
                max={1}
                step={0.01}
                value={choreoStatus.progress}
                aria-label="Scrub step animation"
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setChoreoPlaying(false);
                  setChoreoSeek((prev) => ({ seq: (prev?.seq || 0) + 1, t: val }));
                }}
              />
              <span className="choreo-caption">
                {choreoStatus.finished ? 'Done · ' : ''}
                {choreoStatus.total > 1 ? `Beat ${choreoStatus.index + 1}/${choreoStatus.total}: ` : ''}
                {choreoStatus.caption}
              </span>
            </div>
          )}

          {/* Floating Stage Toolbar */}
          <div className="cockpit-toolbar" role="toolbar" aria-label="3D and AR controls">
            <button
              type="button"
              className={`cockpit-tool-btn${xray ? ' is-active' : ''}`}
              onClick={() => setXray((v) => !v)}
            >
              <Eye size={14} /> {xray ? 'Solid' : 'X-Ray'}
            </button>
            <button
              type="button"
              className={`cockpit-tool-btn${exploded ? ' is-active' : ''}`}
              onClick={() => setExploded((v) => !v)}
            >
              <Layers size={14} /> {exploded ? 'Assemble' : 'Explode'}
            </button>
            <button
              type="button"
              className={`cockpit-tool-btn${showAllPins ? ' is-active' : ''}`}
              onClick={() => setShowAllPins((v) => !v)}
            >
              <MapPin size={14} /> Pins
            </button>
            <button
              type="button"
              className={`cockpit-tool-btn${showPartLabels ? ' is-active' : ''}`}
              onClick={() => setShowPartLabels((v) => !v)}
            >
              <Tag size={14} /> Labels
            </button>
            <button
              type="button"
              className={`cockpit-tool-btn${showEnvironment ? ' is-active' : ''}`}
              aria-pressed={showEnvironment}
              onClick={() => setShowEnvironment((v) => !v)}
            >
              <Factory size={14} /> Bay
            </button>
            <button
              type="button"
              className="cockpit-tool-btn"
              onClick={() =>
                setLightingPreset((cur) => PRESET_ORDER[(PRESET_ORDER.indexOf(cur) + 1) % PRESET_ORDER.length])
              }
            >
              <Sun size={14} /> {LIGHTING_PRESETS[lightingPreset]?.label || 'Light'}
            </button>
            <button
              type="button"
              className={`cockpit-tool-btn${cameraOn ? ' is-active' : ''}`}
              onClick={() => setCameraOn((v) => !v)}
            >
              <Camera size={14} /> {cameraOn ? 'AR On' : 'Camera AR'}
            </button>
            <button
              type="button"
              className="cockpit-tool-btn"
              onClick={() => setResetSignal((n) => n + 1)}
            >
              <RotateCcw size={14} /> Reset
            </button>
            <button
              type="button"
              className={`cockpit-tool-btn${isFullscreen ? ' is-active' : ''}`}
              onClick={toggleFullscreen}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              {isFullscreen ? 'Exit' : 'Full'}
            </button>
          </div>
        </section>

        {/* RIGHT: Complete Active Step Instructions & Safety Gate HUD */}
        <aside
          className={`cockpit-right${!rightOpen ? ' is-collapsed' : ''}`}
          aria-label="Active step instructions"
        >
          <div className="cockpit-pane-head">
            <button
              type="button"
              className="cockpit-pane-toggle"
              aria-label={rightOpen ? 'Collapse step details' : 'Expand step details'}
              onClick={() => setRightOpen((v) => !v)}
            >
              {rightOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
            </button>
            {rightOpen && (
              <span>
                Step {currentStep.stepNumber} of {totalSteps} · {currentStep.associatedComponentKey}
              </span>
            )}
          </div>

          {rightOpen && (
            <>
              <div className="cockpit-right-scroll">
                <div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.32rem' }}>
                    <span className="badge badge-info">
                      Target · {currentStep.associatedComponentKey}
                    </span>
                    {currentStep.isSafetyCritical && (
                      <span className="badge badge-crit">
                        <ShieldAlert size={11} /> Safety critical
                      </span>
                    )}
                    {isStepCompleted && (
                      <span className="badge badge-ok">
                        <CheckCircle2 size={11} /> Verified
                      </span>
                    )}
                  </div>
                  <h2 className="cockpit-step-head-title">{currentStep.title}</h2>
                  <p className="cockpit-step-desc">{currentStep.instructions}</p>
                </div>

                {(currentStep.expectedMeasurement || currentStep.requiredPpe?.length > 0) && (
                  <div className="cockpit-mini-grid">
                    {currentStep.expectedMeasurement && (
                      <div className="cockpit-kv">
                        <div className="cockpit-kv-label">
                          <Gauge size={11} /> Pass criteria
                        </div>
                        <div className="cockpit-kv-value mono">
                          {currentStep.expectedMeasurement}
                        </div>
                      </div>
                    )}
                    {currentStep.requiredPpe?.length > 0 && (
                      <div className="cockpit-kv">
                        <div className="cockpit-kv-label">
                          <HardHat size={11} /> Step PPE
                        </div>
                        <div className="cockpit-kv-value">
                          {currentStep.requiredPpe.join(' · ')}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {procedure.requiredTools?.length > 0 && (
                  <div className="cockpit-block">
                    <div className="cockpit-block-label">
                      <Wrench size={12} /> Required tools
                    </div>
                    <div className="cockpit-tools-row">
                      {procedure.requiredTools.map((tool, i) => (
                        <span key={i} className="cockpit-tool-pill">
                          {tool}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {currentStep.detailedSteps?.length > 0 && (
                  <div className="cockpit-block">
                    <div className="cockpit-block-label">
                      <ListChecks size={12} /> Execution checklist
                    </div>
                    <div className="cockpit-checklist">
                      {currentStep.detailedSteps.map((item, i) => {
                        const checked = Boolean(checkedItems[`${currentStep.stepNumber}:${i}`]);
                        return (
                          <label
                            key={i}
                            className={`cockpit-check-row${checked ? ' is-checked' : ''}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleChecklist(i)}
                            />
                            <span>
                              <strong>{String(i + 1).padStart(2, '0')}.</strong> {item}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(currentStep.dos?.length > 0 || currentStep.donts?.length > 0) && (
                  <div className="cockpit-dos-grid">
                    {currentStep.dos?.length > 0 && (
                      <div className="cockpit-rule is-do">
                        <strong>
                          <CheckCircle2 size={12} style={{ verticalAlign: '-2px' }} /> Do&apos;s
                        </strong>
                        <ul>
                          {currentStep.dos.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {currentStep.donts?.length > 0 && (
                      <div className="cockpit-rule is-dont">
                        <strong>
                          <XCircle size={12} style={{ verticalAlign: '-2px' }} /> Don&apos;ts
                        </strong>
                        <ul>
                          {currentStep.donts.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                <div
                  className={`cockpit-safety${currentStep.isSafetyCritical ? ' is-critical' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
                    <ShieldAlert size={14} />
                    {currentStep.isSafetyCritical ? 'Safety-critical gate' : 'Safety precaution'}
                  </div>
                  <p style={{ marginTop: '0.2rem', lineHeight: 1.35 }}>
                    {currentStep.safetyPrecautions}
                  </p>
                  {currentStep.isSafetyCritical && !isStepCompleted && (
                    <label className="cockpit-safety-check">
                      <input
                        type="checkbox"
                        checked={safetyChecked}
                        onChange={(e) => setSafetyChecked(e.target.checked)}
                      />
                      <span>I verify isolation &amp; LOTO are physically complete.</span>
                    </label>
                  )}
                </div>

                {error && (
                  <div className="alert-error" role="alert">
                    {error}
                  </div>
                )}
              </div>

              <footer className="cockpit-right-footer">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={activeStepIdx === 0}
                  onClick={() => handleSelectStep(activeStepIdx - 1)}
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  disabled={completeDisabled}
                  onClick={handleCompleteStep}
                >
                  {isStepCompleted ? (
                    <>
                      <CheckCircle2 size={14} /> Done
                    </>
                  ) : currentStep.isSafetyCritical && !safetyChecked ? (
                    <>
                      <Lock size={14} /> Verify safety first
                    </>
                  ) : (
                    <>
                      Complete step {currentStep.stepNumber} <ChevronRight size={14} />
                    </>
                  )}
                </button>
              </footer>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
