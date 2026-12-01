import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Lock,
  ChevronRight,
  ChevronLeft,
  Wrench,
  Clock,
  Gauge,
  HardHat,
  ListChecks
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import InductionMotor3DViewer from '../components/InductionMotor3DViewer.jsx';

export default function MaintenanceProcedurePage() {
  const { procedureCode } = useParams();
  const { user } = useAuth();
  const [procedure, setProcedure] = useState(null);
  const [machine, setMachine] = useState(null);
  const [session, setSession] = useState(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [safetyChecked, setSafetyChecked] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/maintenance/procedures/${procedureCode}`).then(async (res) => {
      setProcedure(res.data.procedure);
      setMachine(res.data.machine);

      const sessionRes = await api.post('/maintenance/sessions', {
        machineId: res.data.procedure.machineId,
        procedureCode: res.data.procedure.procedureCode,
        technicianName: user?.name || 'Field Technician',
        technicianBadgeId: user?.badgeId || 'TECH-104',
        executionMode: 'WEB'
      });
      setSession(sessionRes.data.session);
    });
  }, [procedureCode]);

  if (!procedure || !session) {
    return <main className="page-container">Initializing guided maintenance workflow...</main>;
  }

  const currentStep = procedure.steps[activeStepIdx];
  const isStepCompleted = session.completedSteps.some((c) => c.stepNumber === currentStep.stepNumber);
  const progressPct = Math.round((session.completedSteps.length / procedure.steps.length) * 100);

  const handleSelectStep = (idx) => {
    setActiveStepIdx(idx);
    setSafetyChecked(false);
    setError('');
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
      if (activeStepIdx < procedure.steps.length - 1) {
        setActiveStepIdx((i) => i + 1);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to verify step');
    }
  };

  return (
    <main className="page-container">
      {/* Header & Overall Progress */}
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="badge badge-info mono">{procedure.procedureCode}</span>
            <span className="badge badge-warn" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <Clock size={12} /> Est. {procedure.estimatedMinutes} mins
            </span>
          </div>
          <h1 style={{ marginTop: '0.4rem' }}>{procedure.title}</h1>
          <p>
            Asset: <strong>{machine?.machineId}</strong> ({machine?.name}) • Completed:{' '}
            <strong>
              {session.completedSteps.length} / {procedure.steps.length} Steps ({progressPct}%)
            </strong>
          </p>
        </div>
        <span className={`badge ${session.status === 'COMPLETED' ? 'badge-ok' : 'badge-warn'}`}>
          {session.status}
        </span>
      </div>

      {/* Progress Bar */}
      <div
        style={{
          height: '8px',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '999px',
          overflow: 'hidden',
          marginBottom: '1rem'
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: '100%',
            background: session.status === 'COMPLETED' ? '#15803d' : '#0f4c81',
            transition: 'width 0.3s ease'
          }}
        />
      </div>

      {/* Required Tools Bar */}
      {procedure.requiredTools?.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            flexWrap: 'wrap'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.8rem', color: 'var(--accent-blue)' }}>
            <Wrench size={14} /> Required Tools:
          </span>
          {procedure.requiredTools.map((tool, i) => (
            <span
              key={i}
              style={{
                fontSize: '0.75rem',
                background: 'var(--bg-muted)',
                border: '1px solid var(--border-subtle)',
                padding: '0.2rem 0.55rem',
                borderRadius: '4px',
                color: 'var(--text-primary)'
              }}
            >
              {tool}
            </span>
          ))}
        </div>
      )}

      {/* Highlighted Step Roadmap */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.55rem',
          marginBottom: '1rem'
        }}
      >
        {procedure.steps.map((step, idx) => {
          const done = session.completedSteps.some((c) => c.stepNumber === step.stepNumber);
          const isActive = idx === activeStepIdx;
          return (
            <button
              key={step.stepNumber}
              type="button"
              onClick={() => handleSelectStep(idx)}
              style={{
                textAlign: 'left',
                padding: '0.65rem 0.75rem',
                borderRadius: '6px',
                cursor: 'pointer',
                background: isActive
                  ? '#eff6ff'
                  : done
                  ? '#ecfdf5'
                  : 'var(--bg-surface)',
                border: isActive
                  ? '2px solid #0f4c81'
                  : done
                  ? '1px solid #86efac'
                  : '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                transition: 'all 0.14s ease'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                <span style={{ fontSize: '0.7rem', fontWeight: 800, color: isActive ? '#0f4c81' : done ? '#15803d' : 'var(--text-muted)' }}>
                  STEP {step.stepNumber}
                </span>
                {done ? (
                  <CheckCircle2 size={14} color="#15803d" />
                ) : step.isSafetyCritical ? (
                  <ShieldAlert size={14} color="#dc2626" />
                ) : null}
              </div>
              <div style={{ fontSize: '0.76rem', fontWeight: isActive ? 700 : 500, lineHeight: 1.25 }}>
                {step.title}
              </div>
              <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                {step.associatedComponentKey}
              </div>
            </button>
          );
        })}
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left: Detailed Step Card */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.4rem' }}>
            <span className="badge badge-info">
              ACTIVE STEP {currentStep.stepNumber} OF {procedure.steps.length}
            </span>
            <span className="badge badge-warn">Target Part: {currentStep.associatedComponentKey}</span>
          </div>

          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.5rem', color: 'var(--text-primary)' }}>{currentStep.title}</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '0.9rem', lineHeight: 1.5 }}>{currentStep.instructions}</p>

          {/* Expected Measurement & PPE */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem', marginBottom: '0.9rem' }}>
            {currentStep.expectedMeasurement && (
              <div style={{ background: 'var(--bg-muted)', border: '1px solid var(--border-subtle)', borderRadius: '6px', padding: '0.6rem 0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.7rem', fontWeight: 700, color: 'var(--accent-blue)', marginBottom: '0.2rem' }}>
                  <Gauge size={13} /> PASS CRITERIA / SPEC
                </div>
                <div className="mono" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{currentStep.expectedMeasurement}</div>
              </div>
            )}
            {currentStep.requiredPpe?.length > 0 && (
              <div style={{ background: 'var(--bg-muted)', border: '1px solid var(--border-subtle)', borderRadius: '6px', padding: '0.6rem 0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.7rem', fontWeight: 700, color: '#b45309', marginBottom: '0.2rem' }}>
                  <HardHat size={13} /> STEP PPE REQUIRED
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)' }}>{currentStep.requiredPpe.join(' • ')}</div>
              </div>
            )}
          </div>

          {/* Detailed Sub-Steps Checklist */}
          {currentStep.detailedSteps?.length > 0 && (
            <div style={{ background: 'var(--bg-muted)', border: '1px solid var(--border-subtle)', borderRadius: '6px', padding: '0.85rem', marginBottom: '0.9rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-blue)', marginBottom: '0.5rem' }}>
                <ListChecks size={15} /> DETAILED EXECUTION CHECKLIST
              </div>
              <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                {currentStep.detailedSteps.map((item, i) => (
                  <li key={i} style={{ lineHeight: 1.4 }}>{item}</li>
                ))}
              </ol>
            </div>
          )}

          {/* DO's and DON'Ts */}
          {(currentStep.dos?.length > 0 || currentStep.donts?.length > 0) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem', marginBottom: '0.9rem' }}>
              <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '6px', padding: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.78rem', color: '#15803d', marginBottom: '0.4rem' }}>
                  <CheckCircle2 size={15} /> DOs (Best Practices)
                </div>
                <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', color: '#14532d' }}>
                  {(currentStep.dos || []).map((d, i) => (
                    <li key={i} style={{ lineHeight: 1.35 }}>{d}</li>
                  ))}
                </ul>
              </div>

              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, fontSize: '0.78rem', color: '#b91c1c', marginBottom: '0.4rem' }}>
                  <XCircle size={15} /> DON&apos;Ts (Prohibited)
                </div>
                <ul style={{ margin: 0, paddingLeft: '1.1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', color: '#7f1d1d' }}>
                  {(currentStep.donts || []).map((d, i) => (
                    <li key={i} style={{ lineHeight: 1.35 }}>{d}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Safety Gate */}
          <div
            style={{
              background: currentStep.isSafetyCritical ? '#fef2f2' : '#eff6ff',
              border: `1px solid ${currentStep.isSafetyCritical ? '#fecaca' : '#bfdbfe'}`,
              padding: '0.85rem',
              borderRadius: '6px',
              marginBottom: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: currentStep.isSafetyCritical ? '#b91c1c' : '#0f4c81', marginBottom: '0.35rem' }}>
              <ShieldAlert size={16} />
              {currentStep.isSafetyCritical ? 'SAFETY-CRITICAL GATE' : 'Safety Precaution'}
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>{currentStep.safetyPrecautions}</p>

            {currentStep.isSafetyCritical && !isStepCompleted && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.75rem', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={safetyChecked}
                  onChange={(e) => setSafetyChecked(e.target.checked)}
                />
                I verify that all safety isolation &amp; LOTO checks are physically completed.
              </label>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button
              className="btn btn-secondary"
              disabled={activeStepIdx === 0}
              onClick={() => handleSelectStep(activeStepIdx - 1)}
            >
              <ChevronLeft size={15} /> Previous
            </button>

            <button
              className="btn btn-success"
              style={{ flex: 1 }}
              disabled={isStepCompleted || (currentStep.isSafetyCritical && !safetyChecked)}
              onClick={handleCompleteStep}
            >
              {isStepCompleted ? (
                <>
                  <CheckCircle2 size={15} /> Step Verified &amp; Completed
                </>
              ) : currentStep.isSafetyCritical && !safetyChecked ? (
                <>
                  <Lock size={15} /> Complete Safety Verification Above
                </>
              ) : (
                <>
                  Mark Step {currentStep.stepNumber} Complete <ChevronRight size={15} />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Synchronized 3D Guidance */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', marginBottom: '0.65rem' }}>
            Synchronized 3D Kinematic Guidance ({currentStep.animationTrigger})
          </h2>
          <InductionMotor3DViewer
            machineId={machine?.machineId || procedure.machineId}
            highlightedComponent={currentStep.associatedComponentKey}
            xray={['Stator', 'Rotor', 'Impeller', 'ScrewRotors'].includes(currentStep.associatedComponentKey)}
            exploded={currentStep.animationTrigger === 'EXPLODE_INTERNAL_CORE'}
            animationTrigger={currentStep.animationTrigger}
          />
        </div>
      </div>
    </main>
  );
}
