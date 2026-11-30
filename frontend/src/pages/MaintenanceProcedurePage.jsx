import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldAlert, CheckCircle2, Lock, ChevronRight, ChevronLeft } from 'lucide-react';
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
      <div className="page-header">
        <div>
          <span className="badge badge-info mono">{procedure.procedureCode}</span>
          <h1 style={{ marginTop: '0.35rem' }}>{procedure.title}</h1>
          <p>
            Asset: {machine?.machineId} ({machine?.name}) • Progress: {session.completedSteps.length} / {procedure.steps.length} Steps
          </p>
        </div>
        <span className={`badge ${session.status === 'COMPLETED' ? 'badge-ok' : 'badge-warn'}`}>
          {session.status}
        </span>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <span className="badge badge-info">
              STEP {currentStep.stepNumber} OF {procedure.steps.length}
            </span>
            <span className="badge badge-warn">Target: {currentStep.associatedComponentKey}</span>
          </div>

          <h2 style={{ fontSize: '1.15rem', marginBottom: '0.6rem' }}>{currentStep.title}</h2>
          <p style={{ color: '#cbd5e1', marginBottom: '1rem' }}>{currentStep.instructions}</p>

          <div
            style={{
              background: currentStep.isSafetyCritical ? 'rgba(239, 68, 68, 0.14)' : '#090e1a',
              border: `1px solid ${currentStep.isSafetyCritical ? 'rgba(239, 68, 68, 0.45)' : '#334155'}`,
              padding: '0.85rem',
              borderRadius: '0.5rem',
              marginBottom: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: currentStep.isSafetyCritical ? '#fca5a5' : '#38bdf8', marginBottom: '0.35rem' }}>
              <ShieldAlert size={16} />
              {currentStep.isSafetyCritical ? 'SAFETY-CRITICAL GATE' : 'Safety Precaution'}
            </div>
            <p style={{ fontSize: '0.84rem' }}>{currentStep.safetyPrecautions}</p>

            {currentStep.isSafetyCritical && !isStepCompleted && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.75rem', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={safetyChecked}
                  onChange={(e) => setSafetyChecked(e.target.checked)}
                />
                I verify that all safety isolation & LOTO checks are physically completed.
              </label>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button
              className="btn btn-secondary"
              disabled={activeStepIdx === 0}
              onClick={() => setActiveStepIdx((i) => i - 1)}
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
                  <CheckCircle2 size={15} /> Step Verified & Completed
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

        <div className="card">
          <h2 style={{ fontSize: '1rem', marginBottom: '0.65rem' }}>
            Synchronized 3D Kinematic Guidance ({currentStep.animationTrigger})
          </h2>
          <InductionMotor3DViewer
            highlightedComponent={currentStep.associatedComponentKey}
            xray={currentStep.associatedComponentKey === 'Stator' || currentStep.associatedComponentKey === 'Rotor'}
            exploded={currentStep.animationTrigger === 'EXPLODE_INTERNAL_CORE'}
            animationTrigger={currentStep.animationTrigger}
          />
        </div>
      </div>
    </main>
  );
}
