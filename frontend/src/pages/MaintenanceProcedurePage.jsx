import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gauge,
  HardHat,
  Layers,
  ListChecks,
  Lock,
  ShieldAlert,
  Wrench,
  XCircle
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
  const [loadError, setLoadError] = useState('');
  const sessionPromiseRef = useRef({ key: '', promise: null });

  useEffect(() => {
    let active = true;
    setProcedure(null);
    setSession(null);
    setLoadError('');
    setError('');
    setActiveStepIdx(0);
    setSafetyChecked(false);

    api
      .get(`/maintenance/procedures/${procedureCode}`)
      .then(async (res) => {
        if (!active) return;
        const loadedProc = res.data.procedure;
        setProcedure(loadedProc);
        setMachine(res.data.machine);

        // Reuse the in-flight session promise across React.StrictMode remounts to avoid duplicate DB rows
        const cacheKey = `${procedureCode}:${user?.badgeId || 'anon'}`;
        if (sessionPromiseRef.current.key !== cacheKey || !sessionPromiseRef.current.promise) {
          sessionPromiseRef.current = {
            key: cacheKey,
            promise: api.post('/maintenance/sessions', {
              machineId: loadedProc.machineId,
              procedureCode: loadedProc.procedureCode,
              technicianName: user?.name || 'Field Technician',
              technicianBadgeId: user?.badgeId || 'TECH-104',
              executionMode: 'WEB'
            })
          };
        }

        try {
          const sessionRes = await sessionPromiseRef.current.promise;
          if (active) setSession(sessionRes.data.session);
        } catch (sessionErr) {
          sessionPromiseRef.current = { key: '', promise: null };
          if (active) {
            setLoadError(sessionErr.response?.data?.message || 'Unable to start a guided maintenance session.');
          }
        }
      })
      .catch((err) => {
        if (active) setLoadError(err.response?.data?.message || 'Unable to load this maintenance procedure.');
      });

    return () => {
      active = false;
    };
  }, [procedureCode, user?.name, user?.badgeId]);

  if (!procedure || !session) {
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
              <span className="spinner" /> Initializing guided maintenance workflow…
            </div>
          </div>
        )}
      </main>
    );
  }

  const totalSteps = procedure.steps.length;
  const currentStep = procedure.steps[activeStepIdx];
  const isStepCompleted = session.completedSteps.some((c) => c.stepNumber === currentStep.stepNumber);
  const completedCount = session.completedSteps.length;
  const progressPct = Math.round((completedCount / totalSteps) * 100);
  const isComplete = session.status === 'COMPLETED';
  const targetMachineId = machine?.machineId || procedure.machineId;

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
      if (activeStepIdx < totalSteps - 1) {
        setActiveStepIdx((idx) => idx + 1);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to verify step');
    }
  };

  const completeDisabled = isStepCompleted || (currentStep.isSafetyCritical && !safetyChecked);

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <Link to={`/machines/${targetMachineId}`} className="back-link">
            <ArrowLeft size={14} /> {targetMachineId}
          </Link>
          <div className="header-badges">
            <span className="badge badge-info mono">{procedure.procedureCode}</span>
            <span className="badge badge-warn">
              <Clock size={12} /> Est. {procedure.estimatedMinutes} min
            </span>
            <span className={`badge ${isComplete ? 'badge-ok' : 'badge-neutral'}`}>
              {session.status.replace('_', ' ')}
            </span>
          </div>
          <h1>{procedure.title}</h1>
          <p className="meta-line">
            <span>
              Asset · <strong>{targetMachineId}</strong>
              {machine?.name ? ` — ${machine.name}` : ''}
            </span>
            <span className="meta-sep">/</span>
            <span>
              {completedCount} of {totalSteps} steps complete ({progressPct}%)
            </span>
          </p>
        </div>

        <div className="page-actions">
          <Link to={`/monitoring/${targetMachineId}`} className="btn btn-secondary">
            <Activity size={15} /> Live telemetry
          </Link>
        </div>
      </div>

      <section className="card progress-card" aria-label="Workflow progress">
        <div className="progress-top">
          <div>
            <span className="progress-label">Workflow progress</span>
            <div className="progress-figure">
              {completedCount}
              <small>/ {totalSteps} steps completed</small>
            </div>
          </div>
          <span className="progress-pct">{progressPct}%</span>
        </div>

        <div
          className="progress-track"
          role="progressbar"
          aria-label="Procedure completion"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={progressPct}
        >
          <div
            className={`progress-fill${isComplete ? ' is-complete' : ''}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="step-rail" role="group" aria-label="Procedure steps">
          {procedure.steps.map((step, idx) => {
            const done = session.completedSteps.some((c) => c.stepNumber === step.stepNumber);
            const isActive = idx === activeStepIdx;
            return (
              <button
                key={step.stepNumber}
                type="button"
                className={`step-card${isActive ? ' is-active' : ''}${done ? ' is-done' : ''}`}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => handleSelectStep(idx)}
              >
                <div className="step-card-top">
                  <span className="step-num">Step {String(step.stepNumber).padStart(2, '0')}</span>
                  {done ? (
                    <CheckCircle2 size={15} color="var(--teal)" aria-label="Completed" />
                  ) : step.isSafetyCritical ? (
                    <ShieldAlert size={15} color="var(--red)" aria-label="Safety critical" />
                  ) : null}
                </div>
                <div className="step-title">{step.title}</div>
                <div className="step-comp">{step.associatedComponentKey}</div>
              </button>
            );
          })}
        </div>
      </section>

      {procedure.requiredTools?.length > 0 && (
        <div className="tool-strip" aria-label="Required tools">
          <span className="tool-strip-label">
            <Wrench size={14} /> Required tools
          </span>
          {procedure.requiredTools.map((tool, index) => (
            <span className="tool-chip" key={index}>
              {tool}
            </span>
          ))}
        </div>
      )}

      {isComplete && (
        <div className="complete-banner" role="status">
          <span>
            <CheckCircle2 size={16} /> Procedure complete — all {totalSteps} steps verified. This session is
            logged to the audit trail and the machine is back online.
          </span>
          <Link to="/history" className="btn btn-secondary btn-sm">
            View audit history <ArrowRight size={14} />
          </Link>
        </div>
      )}

      <div className="procedure-grid">
        <section className="card step-panel" aria-labelledby="active-step-title">
          <div className="step-topline">
            <span className="badge badge-info">
              Active step {currentStep.stepNumber} of {totalSteps}
            </span>
            <span className="badge badge-accent">Target part · {currentStep.associatedComponentKey}</span>
            {currentStep.isSafetyCritical && (
              <span className="badge badge-crit">
                <ShieldAlert size={12} /> Safety critical
              </span>
            )}
          </div>

          <h2 className="step-heading" id="active-step-title">
            {currentStep.title}
          </h2>
          <p className="step-instructions">{currentStep.instructions}</p>

          {(currentStep.expectedMeasurement || currentStep.requiredPpe?.length > 0) && (
            <div className="info-pair">
              {currentStep.expectedMeasurement && (
                <div className="info-box">
                  <div className="info-box-label is-spec">
                    <Gauge size={13} /> Pass criteria / spec
                  </div>
                  <div className="info-box-value mono">{currentStep.expectedMeasurement}</div>
                </div>
              )}
              {currentStep.requiredPpe?.length > 0 && (
                <div className="info-box">
                  <div className="info-box-label is-ppe">
                    <HardHat size={13} /> Step PPE required
                  </div>
                  <div className="info-box-value">{currentStep.requiredPpe.join(' • ')}</div>
                </div>
              )}
            </div>
          )}

          {currentStep.detailedSteps?.length > 0 && (
            <div className="checklist-box">
              <div className="box-label">
                <ListChecks size={15} /> Detailed execution checklist
              </div>
              <ol className="checklist-list">
                {currentStep.detailedSteps.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ol>
            </div>
          )}

          {(currentStep.dos?.length > 0 || currentStep.donts?.length > 0) && (
            <div className="dos-grid">
              {currentStep.dos?.length > 0 && (
                <div className="rule-box do-box">
                  <div className="rule-head">
                    <CheckCircle2 size={14} /> Do&apos;s · best practice
                  </div>
                  <ul className="rule-list">
                    {currentStep.dos.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {currentStep.donts?.length > 0 && (
                <div className="rule-box dont-box">
                  <div className="rule-head">
                    <XCircle size={14} /> Don&apos;ts · prohibited
                  </div>
                  <ul className="rule-list">
                    {currentStep.donts.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className={`safety-gate${currentStep.isSafetyCritical ? ' is-critical' : ''}`}>
            <div className="safety-head">
              <ShieldAlert size={15} />
              {currentStep.isSafetyCritical ? 'Safety-critical gate' : 'Safety precaution'}
            </div>
            <p className="safety-text">{currentStep.safetyPrecautions}</p>

            {currentStep.isSafetyCritical && !isStepCompleted && (
              <label className="safety-check">
                <input
                  type="checkbox"
                  checked={safetyChecked}
                  onChange={(e) => setSafetyChecked(e.target.checked)}
                />
                <span>I verify that all safety isolation &amp; LOTO checks are physically completed.</span>
              </label>
            )}
          </div>

          {error && (
            <div className="alert-error" role="alert">
              {error}
            </div>
          )}

          <div className="step-nav">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={activeStepIdx === 0}
              onClick={() => handleSelectStep(activeStepIdx - 1)}
            >
              <ChevronLeft size={15} /> Previous
            </button>

            <button
              type="button"
              className="btn btn-success"
              disabled={completeDisabled}
              onClick={handleCompleteStep}
            >
              {isStepCompleted ? (
                <>
                  <CheckCircle2 size={15} /> Step verified &amp; completed
                </>
              ) : currentStep.isSafetyCritical && !safetyChecked ? (
                <>
                  <Lock size={15} /> Complete safety verification above
                </>
              ) : (
                <>
                  Mark step {currentStep.stepNumber} complete <ChevronRight size={15} />
                </>
              )}
            </button>
          </div>
        </section>

        <aside className="card stage-panel sticky-panel" aria-labelledby="guidance-twin-title">
          <div className="section-head" style={{ marginBottom: '0.8rem' }}>
            <div>
              <span className="section-kicker">Synchronized 3D guidance</span>
              <h2 className="section-title" id="guidance-twin-title">
                <Layers size={18} /> Kinematic guidance
              </h2>
            </div>
            <span className="stage-trigger-chip">
              <Activity size={12} /> {currentStep.animationTrigger}
            </span>
          </div>

          <div className="twin-stage">
            <span className="stage-corner-tag">
              Step {currentStep.stepNumber} / {currentStep.associatedComponentKey}
            </span>
            <InductionMotor3DViewer
              machineId={targetMachineId}
              highlightedComponent={currentStep.associatedComponentKey}
              xray={['Stator', 'Rotor', 'Impeller', 'ScrewRotors'].includes(currentStep.associatedComponentKey)}
              exploded={currentStep.animationTrigger === 'EXPLODE_INTERNAL_CORE'}
              animationTrigger={currentStep.animationTrigger}
            />
          </div>

          <div className="stage-legend">
            <span>
              <i className="legend-dot" /> Highlighted component
            </span>
            <span>
              <i className="legend-dot teal" /> Target part focus
            </span>
          </div>
        </aside>
      </div>
    </main>
  );
}
