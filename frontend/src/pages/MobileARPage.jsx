import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Eye,
  Layers,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  ChevronUp,
  ChevronDown,
  Lock,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  SlidersHorizontal,
  Sun,
  Tag
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import InductionMotor3DViewer from '../components/InductionMotor3DViewer.jsx';
import { LIGHTING_PRESETS } from '../data/pbrMaterials.js';

const PRESET_ORDER = ['shopfloor', 'daylight', 'studio', 'darkbay'];

export default function MobileARPage() {
  const { machineId = 'MACHINE-001' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const videoRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [machineList, setMachineList] = useState([]);
  const [machine, setMachine] = useState(null);
  const [procedures, setProcedures] = useState([]);
  const [procedure, setProcedure] = useState(null);
  const [session, setSession] = useState(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [stepError, setStepError] = useState('');
  const [xray, setXray] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [showPartLabels, setShowPartLabels] = useState(false);
  const [safetyChecked, setSafetyChecked] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedPart, setSelectedPart] = useState('');
  const [modelScale, setModelScale] = useState(1);
  const [modelOffset, setModelOffset] = useState({ x: 0, y: 0 });
  const [autoRotate, setAutoRotate] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [lightingPreset, setLightingPreset] = useState('shopfloor');
  const sessionPromiseRef = useRef({ key: '', promise: null });

  // Start rear camera feed for Mobile WebAR overlay (with unmount leak guard)
  useEffect(() => {
    let stream = null;
    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!cancelled) {
          setCameraError('Camera API unavailable (use HTTPS or localhost via adb reverse). Showing 3D AR Studio fallback.');
        }
        return;
      }
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        if (cancelled) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraActive(true);
          setCameraError('');
        }
      } catch (err) {
        if (!cancelled) {
          setCameraError(`Camera permission/HTTPS required (${err.message}). Showing 3D AR Studio fallback.`);
        }
      }
    }
    startCamera();

    return () => {
      cancelled = true;
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Load machine & available procedures (respects ?part=&xray=1&explode=1 deep links from fix guides)
  useEffect(() => {
    let cancelled = false;
    const qPart = searchParams.get('part') || '';
    const qXray = searchParams.get('xray') === '1';
    const qExplode = searchParams.get('explode') === '1';

    setStepIdx(0);
    setStepError('');
    setSelectedPart(qPart);
    setXray(qXray);
    setExploded(qExplode);
    setSafetyChecked(false);
    setProcedure(null);
    setSession(null);

    api
      .get('/machines')
      .then((res) => {
        if (!cancelled) setMachineList(res.data.machines || []);
      })
      .catch(() => {});

    api
      .get(`/machines/${machineId}`)
      .then((res) => {
        if (cancelled) return;
        setMachine(res.data.machine);
        setProcedures(res.data.procedures || []);
      })
      .catch(() => {
        if (!cancelled) {
          setProcedures([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [machineId, searchParams]);

  const handleStartProcedure = async (proc) => {
    setStepError('');
    setStepIdx(0);
    setSafetyChecked(false);
    setProcedure(proc);
    setDrawerOpen(true);

    if (!user || !machine) {
      setSession(null);
      return;
    }

    const cacheKey = `${machine.machineId}:${proc.procedureCode}:${user.badgeId || 'anon'}`;
    if (sessionPromiseRef.current.key !== cacheKey || !sessionPromiseRef.current.promise) {
      sessionPromiseRef.current = {
        key: cacheKey,
        promise: api.post('/maintenance/sessions', {
          machineId: machine.machineId,
          procedureCode: proc.procedureCode,
          technicianName: user.name,
          technicianBadgeId: user.badgeId || 'TECH-104',
          executionMode: 'MOBILE_WEBAR'
        })
      };
    }

    try {
      const sRes = await sessionPromiseRef.current.promise;
      setSession(sRes.data.session);
    } catch {
      sessionPromiseRef.current = { key: '', promise: null };
      setSession(null);
      setStepError('Could not start a logged session — running in preview mode.');
    }
  };

  const currentStep = procedure?.steps?.[stepIdx] || null;
  const activeHighlight = selectedPart || currentStep?.associatedComponentKey || '';
  const isStepDone = session?.completedSteps?.some((c) => c.stepNumber === currentStep?.stepNumber);

  const handleCompleteStep = async () => {
    if (!currentStep) return;
    setStepError('');
    if (session) {
      try {
        const { data } = await api.patch(`/maintenance/sessions/${session._id}/step`, {
          stepNumber: currentStep.stepNumber,
          safetyVerified: currentStep.isSafetyCritical ? safetyChecked : true
        });
        setSession(data.session);
      } catch (err) {
        setStepError(
          err.response?.data?.message || 'Safety gate blocked step completion. Verify prior steps first.'
        );
        return;
      }
    }
    setSafetyChecked(false);
    if (procedure && stepIdx < procedure.steps.length - 1) {
      setStepIdx((i) => i + 1);
    }
  };

  return (
    <div className={`ar-root${cameraError ? ' has-alert' : ''}`}>
      {/* Live Mobile Rear Camera Feed */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className={`ar-video${cameraActive ? ' is-active' : ''}`}
      />

      {/* Transparent 3D AR Model Overlay */}
      <div className="ar-layer">
        <InductionMotor3DViewer
          machineId={machineId}
          modelUrl={machine?.assets?.modelUrl || ''}
          highlightedComponent={activeHighlight}
          xray={xray}
          exploded={exploded}
          partLabels={machine?.components || []}
          showPartLabels={showPartLabels}
          animationTrigger={currentStep?.animationTrigger || ''}
          transparentBackground={true}
          lightingPreset={lightingPreset}
          containerHeight="100%"
          modelScale={modelScale}
          modelOffset={modelOffset}
          autoRotate={autoRotate}
          resetSignal={resetSignal}
          onSelectComponent={(key) => setSelectedPart(key)}
        />
      </div>

      {/* Top Floating AR Controls */}
      <div className="ar-hud">
        <div className="ar-hud-row">
          <div className="ar-pill">
            <span className={`ar-camera-dot${cameraActive ? ' is-live' : ''}`} aria-hidden="true" />
            <select
              className="ar-select"
              value={machineId}
              onChange={(e) => navigate(`/ar/${e.target.value}`)}
              aria-label="Select machine"
            >
              {machineList.length > 0 ? (
                machineList.map((m) => (
                  <option key={m.machineId} value={m.machineId}>
                    {m.machineId} ({m.name.split(' (')[0]})
                  </option>
                ))
              ) : (
                <option value={machineId}>{machine?.name || machineId}</option>
              )}
            </select>
          </div>

          <div className="ar-hud-group">
            <button
              type="button"
              className={`ar-icon-btn${xray ? ' is-active' : ''}`}
              onClick={() => setXray((x) => !x)}
              title="Toggle X-Ray"
            >
              <Eye size={15} />
              <span className="btn-text">{xray ? 'Solid' : 'X-Ray'}</span>
            </button>
            <button
              type="button"
              className={`ar-icon-btn${exploded ? ' is-active' : ''}`}
              onClick={() => setExploded((e) => !e)}
              title="Toggle Exploded View"
            >
              <Layers size={15} />
              <span className="btn-text">{exploded ? 'Assemble' : 'Explode'}</span>
            </button>
            <button
              type="button"
              className={`ar-icon-btn${showPartLabels ? ' is-active' : ''}`}
              onClick={() => setShowPartLabels((l) => !l)}
              title="Toggle Part Labels"
            >
              <Tag size={15} />
              <span className="btn-text">Labels</span>
            </button>
            <button
              type="button"
              className="ar-icon-btn"
              onClick={() =>
                setLightingPreset((cur) => {
                  const idx = PRESET_ORDER.indexOf(cur);
                  return PRESET_ORDER[(idx + 1) % PRESET_ORDER.length];
                })
              }
              title="Cycle AR Lighting Environment"
            >
              <Sun size={15} />
              <span className="btn-text">{LIGHTING_PRESETS[lightingPreset]?.label || 'Light'}</span>
            </button>
            <button
              type="button"
              className={`ar-icon-btn${controlsOpen ? ' is-active' : ''}`}
              onClick={() => setControlsOpen((c) => !c)}
              title="Toggle Model Controls"
            >
              <SlidersHorizontal size={15} />
            </button>
          </div>
        </div>

        {cameraError && (
          <div className="ar-alert" role="status">
            {cameraError}
          </div>
        )}
      </div>

      {/* Right Floating Touch Controls for Scale, Nudge, Auto-Rotate & Reset */}
      {controlsOpen && (
        <div className="ar-controls">
          <div className="ar-controls-label">Placement</div>

          <div className="ar-control-row">
            <button
              type="button"
              className="ar-control-btn"
              onClick={() => setModelScale((s) => Math.max(0.5, +(s - 0.15).toFixed(2)))}
              title="Scale Down"
            >
              <ZoomOut size={14} />
            </button>
            <span className="ar-control-value">{modelScale.toFixed(1)}x</span>
            <button
              type="button"
              className="ar-control-btn"
              onClick={() => setModelScale((s) => Math.min(2.2, +(s + 0.15).toFixed(2)))}
              title="Scale Up"
            >
              <ZoomIn size={14} />
            </button>
          </div>

          <div className="ar-nudge-grid">
            <div />
            <button
              type="button"
              className="ar-control-btn"
              onClick={() => setModelOffset((o) => ({ ...o, y: +(o.y + 0.15).toFixed(2) }))}
              title="Move Up"
            >
              <ArrowUp size={13} />
            </button>
            <div />
            <button
              type="button"
              className="ar-control-btn"
              onClick={() => setModelOffset((o) => ({ ...o, x: +(o.x - 0.15).toFixed(2) }))}
              title="Move Left"
            >
              <ArrowLeft size={13} />
            </button>
            <button
              type="button"
              className="ar-control-btn"
              onClick={() => setModelOffset((o) => ({ ...o, y: +(o.y - 0.15).toFixed(2) }))}
              title="Move Down"
            >
              <ArrowDown size={13} />
            </button>
            <button
              type="button"
              className="ar-control-btn"
              onClick={() => setModelOffset((o) => ({ ...o, x: +(o.x + 0.15).toFixed(2) }))}
              title="Move Right"
            >
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="ar-control-row">
            <button
              type="button"
              className={`ar-control-btn${autoRotate ? ' is-active' : ''}`}
              onClick={() => setAutoRotate((r) => !r)}
              title="Auto-Rotate"
            >
              <RotateCw size={13} /> Spin
            </button>
            <button
              type="button"
              className="ar-control-btn"
              onClick={() => {
                setModelScale(1);
                setModelOffset({ x: 0, y: 0 });
                setAutoRotate(false);
                setSelectedPart('');
                setResetSignal((n) => n + 1);
              }}
              title="Reset Position & View"
            >
              <RotateCcw size={13} /> Reset
            </button>
          </div>
        </div>
      )}

      {/* Selected Part Indicator Chip */}
      {selectedPart && (
        <button
          type="button"
          className="ar-selected-chip"
          onClick={() => setSelectedPart('')}
          title="Clear selected part"
        >
          Part: {selectedPart} ×
        </button>
      )}

      {/* Procedure / Problem Picker Drawer before jumping into Step 1 */}
      {!procedure && procedures.length > 0 && (
        <div className={`ar-drawer${drawerOpen ? '' : ' is-collapsed'}`}>
          <div className="ar-drawer-head">
            <div className="ar-drawer-chips">
              <span className="ar-chip ar-chip-accent">SELECT PROBLEM / PROCEDURE</span>
              <span className="ar-chip">{machineId}</span>
            </div>
            <button
              type="button"
              className="ar-drawer-toggle"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-label={drawerOpen ? 'Collapse selector' : 'Expand selector'}
            >
              {drawerOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </button>
          </div>
          <div className="ar-drawer-title">
            {machine?.name || machineId}
          </div>
          {drawerOpen && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginTop: '0.5rem' }}>
              {procedures.map((proc) => (
                <button
                  key={proc.procedureCode}
                  type="button"
                  className="ar-btn ar-btn-success"
                  style={{ justifyContent: 'space-between', textAlign: 'left', width: '100%' }}
                  onClick={() => handleStartProcedure(proc)}
                >
                  <span>
                    {proc.title} ({proc.steps?.length || 0} steps · {proc.estimatedMinutes} min)
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Empty-state hint when no procedure is attached */}
      {!procedure && procedures.length === 0 && (
        <div className="ar-empty-chip">
          {`${machine?.name || machineId} · No maintenance procedure attached.`}
        </div>
      )}

      {/* Bottom Collapsible AR Maintenance Assist Drawer */}
      {currentStep && (
        <div className={`ar-drawer${drawerOpen ? '' : ' is-collapsed'}`}>
          <div className="ar-drawer-head">
            <div className="ar-drawer-chips">
              <button
                type="button"
                className="ar-chip"
                onClick={() => {
                  setProcedure(null);
                  setSession(null);
                  setStepError('');
                  sessionPromiseRef.current = { key: '', promise: null };
                }}
                title="Back to problem selector"
              >
                <ChevronLeft size={12} style={{ verticalAlign: '-1px' }} /> Problems
              </button>
              <span className="ar-chip ar-chip-accent">
                STEP {currentStep.stepNumber} OF {procedure.steps.length}
              </span>
              <span className="ar-chip">{activeHighlight}</span>
            </div>
            <button
              type="button"
              className="ar-drawer-toggle"
              onClick={() => setDrawerOpen((o) => !o)}
              aria-label={drawerOpen ? 'Collapse procedure' : 'Expand procedure'}
            >
              {drawerOpen ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            </button>
          </div>

          <div className="ar-drawer-title">{currentStep.title}</div>

          {stepError && (
            <div className="ar-alert" role="alert" style={{ marginTop: '0.45rem' }}>
              {stepError}
            </div>
          )}

          {drawerOpen && (
            <>
              <p className="ar-drawer-instructions">{currentStep.instructions}</p>

              {currentStep.detailedSteps?.length > 0 && (
                <ol className="ar-drawer-list">
                  {currentStep.detailedSteps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              )}

              {(currentStep.dos?.length > 0 || currentStep.donts?.length > 0) && (
                <div className="ar-rule-grid">
                  <div className="ar-rule is-do">
                    <div className="ar-rule-head">
                      <CheckCircle2 size={13} /> DOs
                    </div>
                    <div className="ar-rule-items">
                      {currentStep.dos?.map((d, i) => (
                        <div key={i}>• {d}</div>
                      ))}
                    </div>
                  </div>
                  <div className="ar-rule is-dont">
                    <div className="ar-rule-head">
                      <XCircle size={13} /> DON&apos;Ts
                    </div>
                    <div className="ar-rule-items">
                      {currentStep.donts?.map((d, i) => (
                        <div key={i}>• {d}</div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {currentStep.isSafetyCritical && !isStepDone && (
                <label className="ar-safety-check">
                  <input
                    type="checkbox"
                    checked={safetyChecked}
                    onChange={(e) => setSafetyChecked(e.target.checked)}
                  />
                  <span>
                    <ShieldAlert size={14} style={{ verticalAlign: '-2px', marginRight: '0.3rem' }} />
                    Verify LOTO &amp; zero-energy safety gate
                  </span>
                </label>
              )}

              <div className="ar-drawer-actions">
                <button
                  type="button"
                  className="ar-btn"
                  disabled={stepIdx === 0}
                  onClick={() => {
                    setStepIdx((i) => i - 1);
                    setSafetyChecked(false);
                  }}
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <button
                  type="button"
                  className="ar-btn ar-btn-success"
                  disabled={currentStep.isSafetyCritical && !safetyChecked && !isStepDone}
                  onClick={handleCompleteStep}
                >
                  {currentStep.isSafetyCritical && !safetyChecked && !isStepDone ? (
                    <>
                      <Lock size={14} /> Confirm Safety Gate
                    </>
                  ) : (
                    <>
                      Complete Step &amp; Next <ChevronRight size={14} />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
