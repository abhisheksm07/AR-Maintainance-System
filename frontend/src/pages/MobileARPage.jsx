import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Camera,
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
  SlidersHorizontal
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import InductionMotor3DViewer from '../components/InductionMotor3DViewer.jsx';

export default function MobileARPage() {
  const { machineId = 'MACHINE-001' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const videoRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [machine, setMachine] = useState(null);
  const [procedure, setProcedure] = useState(null);
  const [session, setSession] = useState(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [xray, setXray] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [safetyChecked, setSafetyChecked] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [selectedPart, setSelectedPart] = useState('');
  const [modelScale, setModelScale] = useState(1);
  const [modelOffset, setModelOffset] = useState({ x: 0, y: 0 });
  const [autoRotate, setAutoRotate] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [controlsOpen, setControlsOpen] = useState(true);

  // Start rear camera feed for Mobile WebAR overlay
  useEffect(() => {
    let stream = null;
    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API unavailable (use HTTPS or localhost via adb reverse). Showing 3D AR Studio fallback.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setCameraActive(true);
          setCameraError('');
        }
      } catch (err) {
        setCameraError(`Camera permission/HTTPS required (${err.message}). Showing 3D AR Studio fallback.`);
      }
    }
    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Load machine, procedure, and optional maintenance session
  useEffect(() => {
    setStepIdx(0);
    setSelectedPart('');
    setSafetyChecked(false);

    api.get(`/machines/${machineId}`).then(async (res) => {
      setMachine(res.data.machine);
      const procs = res.data.procedures || [];
      if (procs.length > 0) {
        setProcedure(procs[0]);
        if (user) {
          try {
            const sRes = await api.post('/maintenance/sessions', {
              machineId: res.data.machine.machineId,
              procedureCode: procs[0].procedureCode,
              technicianName: user.name,
              technicianBadgeId: user.badgeId || 'TECH-104',
              executionMode: 'MOBILE_WEBAR'
            });
            setSession(sRes.data.session);
          } catch {
            setSession(null);
          }
        }
      } else {
        setProcedure(null);
      }
    });
  }, [machineId, user]);

  const currentStep = procedure?.steps?.[stepIdx] || null;
  const activeHighlight = selectedPart || currentStep?.associatedComponentKey || '';
  const isStepDone = session?.completedSteps?.some((c) => c.stepNumber === currentStep?.stepNumber);

  const handleCompleteStep = async () => {
    if (!currentStep) return;
    if (session) {
      try {
        const { data } = await api.patch(`/maintenance/sessions/${session._id}/step`, {
          stepNumber: currentStep.stepNumber,
          safetyVerified: currentStep.isSafetyCritical ? safetyChecked : true
        });
        setSession(data.session);
      } catch {
        // Ignore if unauthenticated preview
      }
    }
    setSafetyChecked(false);
    if (procedure && stepIdx < procedure.steps.length - 1) {
      setStepIdx((i) => i + 1);
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: 'calc(100dvh - 54px)',
        minHeight: '520px',
        background: cameraActive ? '#000' : 'linear-gradient(160deg, #1e293b 0%, #0f172a 100%)',
        overflow: 'hidden'
      }}
    >
      {/* Live Mobile Rear Camera Feed */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: cameraActive ? 1 : 0,
          pointerEvents: 'none'
        }}
      />

      {/* Transparent 3D AR Model Overlay */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 2 }}>
        <InductionMotor3DViewer
          machineId={machineId}
          highlightedComponent={activeHighlight}
          xray={xray}
          exploded={exploded}
          animationTrigger={currentStep?.animationTrigger || ''}
          transparentBackground={true}
          containerHeight="100%"
          modelScale={modelScale}
          modelOffset={modelOffset}
          autoRotate={autoRotate}
          resetSignal={resetSignal}
          onSelectComponent={(key) => setSelectedPart(key)}
        />
      </div>

      {/* Top Floating AR Controls */}
      <div
        style={{
          position: 'absolute',
          top: '0.75rem',
          left: '0.75rem',
          right: '0.75rem',
          zIndex: 10,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.5rem',
          pointerEvents: 'none'
        }}
      >
        <div
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            background: 'rgba(15, 23, 42, 0.85)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(148, 163, 184, 0.3)',
            borderRadius: '6px',
            padding: '0.4rem 0.65rem',
            color: '#f8fafc'
          }}
        >
          <Camera size={15} color={cameraActive ? '#4ade80' : '#fbbf24'} />
          <select
            value={machineId}
            onChange={(e) => navigate(`/ar/${e.target.value}`)}
            style={{
              background: 'transparent',
              color: '#f8fafc',
              border: 'none',
              fontWeight: 700,
              fontSize: '0.78rem',
              maxWidth: '160px',
              outline: 'none'
            }}
          >
            <option value="MACHINE-001" style={{ color: '#0f172a' }}>MACHINE-001 (Motor)</option>
            <option value="MACHINE-002" style={{ color: '#0f172a' }}>MACHINE-002 (Pump)</option>
            <option value="MACHINE-003" style={{ color: '#0f172a' }}>MACHINE-003 (Compressor)</option>
            <option value="MACHINE-004" style={{ color: '#0f172a' }}>MACHINE-004 (Gearbox GLB)</option>
          </select>
        </div>

        <div style={{ pointerEvents: 'auto', display: 'flex', gap: '0.4rem' }}>
          <button className="btn btn-secondary" onClick={() => setXray((x) => !x)} style={{ padding: '0.4rem 0.7rem' }}>
            <Eye size={14} /> {xray ? 'Solid' : 'X-Ray'}
          </button>
          <button className="btn btn-secondary" onClick={() => setExploded((e) => !e)} style={{ padding: '0.4rem 0.7rem' }}>
            <Layers size={14} /> {exploded ? 'Assemble' : 'Explode'}
          </button>
          <button
            className={`btn ${controlsOpen ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setControlsOpen((c) => !c)}
            style={{ padding: '0.4rem 0.6rem' }}
            title="Toggle Model Controls"
          >
            <SlidersHorizontal size={14} />
          </button>
        </div>
      </div>

      {/* Right Floating Touch Controls for Scale, Nudge, Auto-Rotate & Reset */}
      {controlsOpen && (
        <div
          style={{
            position: 'absolute',
            top: '3.6rem',
            right: '0.75rem',
            zIndex: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.4rem',
            background: 'rgba(15, 23, 42, 0.84)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(148, 163, 184, 0.28)',
            borderRadius: '8px',
            padding: '0.5rem',
            color: '#f8fafc'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.3rem' }}>
            <button
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.45rem' }}
              onClick={() => setModelScale((s) => Math.max(0.5, +(s - 0.15).toFixed(2)))}
              title="Scale Down"
            >
              <ZoomOut size={14} />
            </button>
            <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, minWidth: '38px', textAlign: 'center' }}>
              {modelScale.toFixed(1)}x
            </span>
            <button
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.45rem' }}
              onClick={() => setModelScale((s) => Math.min(2.2, +(s + 0.15).toFixed(2)))}
              title="Scale Up"
            >
              <ZoomIn size={14} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.25rem' }}>
            <div />
            <button
              className="btn btn-secondary"
              style={{ padding: '0.3rem' }}
              onClick={() => setModelOffset((o) => ({ ...o, y: +(o.y + 0.15).toFixed(2) }))}
              title="Move Up"
            >
              <ArrowUp size={13} />
            </button>
            <div />
            <button
              className="btn btn-secondary"
              style={{ padding: '0.3rem' }}
              onClick={() => setModelOffset((o) => ({ ...o, x: +(o.x - 0.15).toFixed(2) }))}
              title="Move Left"
            >
              <ArrowLeft size={13} />
            </button>
            <button
              className="btn btn-secondary"
              style={{ padding: '0.3rem' }}
              onClick={() => setModelOffset((o) => ({ ...o, y: +(o.y - 0.15).toFixed(2) }))}
              title="Move Down"
            >
              <ArrowDown size={13} />
            </button>
            <button
              className="btn btn-secondary"
              style={{ padding: '0.3rem' }}
              onClick={() => setModelOffset((o) => ({ ...o, x: +(o.x + 0.15).toFixed(2) }))}
              title="Move Right"
            >
              <ArrowRight size={13} />
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.3rem' }}>
            <button
              className={`btn ${autoRotate ? 'btn-primary' : 'btn-secondary'}`}
              style={{ flex: 1, padding: '0.35rem', fontSize: '0.72rem' }}
              onClick={() => setAutoRotate((r) => !r)}
              title="Auto-Rotate"
            >
              <RotateCw size={13} /> Spin
            </button>
            <button
              className="btn btn-secondary"
              style={{ flex: 1, padding: '0.35rem', fontSize: '0.72rem' }}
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
          onClick={() => setSelectedPart('')}
          style={{
            position: 'absolute',
            top: '3.6rem',
            left: '0.75rem',
            zIndex: 10,
            background: 'rgba(15, 76, 129, 0.92)',
            color: '#fff',
            border: '1px solid rgba(191, 219, 254, 0.5)',
            borderRadius: '4px',
            padding: '0.3rem 0.6rem',
            fontSize: '0.74rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          Part: {selectedPart} ×
        </button>
      )}

      {/* Camera Fallback Notice */}
      {cameraError && (
        <div
          style={{
            position: 'absolute',
            top: '3.6rem',
            left: '0.75rem',
            right: '0.75rem',
            zIndex: 10,
            background: 'rgba(180, 83, 9, 0.9)',
            color: '#fff',
            fontSize: '0.75rem',
            padding: '0.4rem 0.7rem',
            borderRadius: '5px',
            pointerEvents: 'none'
          }}
        >
          {cameraError}
        </div>
      )}

      {/* Bottom Collapsible AR Maintenance Assist Drawer */}
      {currentStep && (
        <div
          style={{
            position: 'absolute',
            bottom: '0.75rem',
            left: '0.75rem',
            right: '0.75rem',
            zIndex: 10,
            background: 'rgba(255, 255, 255, 0.96)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '8px',
            padding: '0.85rem 1rem',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
            maxHeight: drawerOpen ? '44dvh' : '58px',
            overflowY: 'auto'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <div>
              <span className="badge badge-info">
                STEP {currentStep.stepNumber} OF {procedure.steps.length}
              </span>{' '}
              <span className="badge badge-warn">{activeHighlight}</span>
            </div>
            <button
              className="btn btn-secondary"
              style={{ padding: '0.25rem 0.5rem' }}
              onClick={() => setDrawerOpen((o) => !o)}
            >
              {drawerOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
            </button>
          </div>

          <div style={{ fontWeight: 700, fontSize: '0.98rem', marginTop: '0.4rem', color: 'var(--text-primary)' }}>
            {currentStep.title}
          </div>

          {drawerOpen && (
            <div style={{ marginTop: '0.45rem' }}>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                {currentStep.instructions}
              </p>

              {currentStep.detailedSteps?.length > 0 && (
                <ol style={{ paddingLeft: '1.15rem', marginBottom: '0.6rem', fontSize: '0.78rem', color: 'var(--text-primary)' }}>
                  {currentStep.detailedSteps.map((s, i) => (
                    <li key={i} style={{ marginBottom: '0.2rem' }}>{s}</li>
                  ))}
                </ol>
              )}

              {(currentStep.dos?.length > 0 || currentStep.donts?.length > 0) && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.5rem', marginBottom: '0.6rem' }}>
                  <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '5px', padding: '0.5rem', fontSize: '0.74rem', color: '#14532d' }}>
                    <strong style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#15803d' }}>
                      <CheckCircle2 size={13} /> DOs
                    </strong>
                    {currentStep.dos?.map((d, i) => <div key={i}>• {d}</div>)}
                  </div>
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '5px', padding: '0.5rem', fontSize: '0.74rem', color: '#7f1d1d' }}>
                    <strong style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#b91c1c' }}>
                      <XCircle size={13} /> DON&apos;Ts
                    </strong>
                    {currentStep.donts?.map((d, i) => <div key={i}>• {d}</div>)}
                  </div>
                </div>
              )}

              {currentStep.isSafetyCritical && !isStepDone && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', fontWeight: 600, color: '#b91c1c', marginBottom: '0.55rem' }}>
                  <input type="checkbox" checked={safetyChecked} onChange={(e) => setSafetyChecked(e.target.checked)} />
                  <ShieldAlert size={14} /> Verify LOTO &amp; zero-energy safety gate
                </label>
              )}

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  className="btn btn-secondary"
                  disabled={stepIdx === 0}
                  onClick={() => {
                    setStepIdx((i) => i - 1);
                    setSafetyChecked(false);
                  }}
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <button
                  className="btn btn-success"
                  style={{ flex: 1 }}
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
            </div>
          )}
        </div>
      )}
    </div>
  );
}
