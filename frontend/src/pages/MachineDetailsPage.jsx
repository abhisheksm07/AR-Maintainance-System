import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Eye,
  Layers,
  Download,
  ExternalLink,
  Wrench,
  Activity,
  Smartphone,
  Glasses
} from 'lucide-react';
import api from '../services/api.js';
import InductionMotor3DViewer from '../components/InductionMotor3DViewer.jsx';

export default function MachineDetailsPage() {
  const { machineId } = useParams();
  const [machine, setMachine] = useState(null);
  const [procedures, setProcedures] = useState([]);
  const [openFaults, setOpenFaults] = useState([]);
  const [qrData, setQrData] = useState(null);
  const [selectedCompKey, setSelectedCompKey] = useState('');
  const [xray, setXray] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [unityLaunchInfo, setUnityLaunchInfo] = useState(null);
  const [launchError, setLaunchError] = useState('');

  useEffect(() => {
    api.get(`/machines/${machineId}`).then((res) => {
      setMachine(res.data.machine);
      setProcedures(res.data.procedures || []);
      setOpenFaults(res.data.openFaults || []);
      if (res.data.openFaults?.[0]?.affectedComponentKey) {
        setSelectedCompKey(res.data.openFaults[0].affectedComponentKey);
      }
    });
    api.get(`/machines/${machineId}/qrcode`).then((res) => setQrData(res.data)).catch(() => {});
  }, [machineId]);

  const handleLaunchUnity = async (mode) => {
    setLaunchError('');
    try {
      const { data } = await api.post('/unity/launch-token', {
        machineId: machine.machineId,
        procedureCode: procedures[0]?.procedureCode || 'PROC-MTR-OVERHEAT-01',
        mode
      });
      setUnityLaunchInfo({ mode, ...data });
    } catch (err) {
      setLaunchError(
        err.response?.data?.message || 'Sign in first to generate a short-lived Unity XR Launch Token.'
      );
    }
  };

  if (!machine) {
    return <main className="page-container">Loading machine profile...</main>;
  }

  const selectedComp = machine.components?.find((c) => c.componentKey === selectedCompKey);

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span className="badge badge-info mono">{machine.machineId}</span>
            <span className={`badge ${machine.status === 'OPERATIONAL' ? 'badge-ok' : 'badge-crit'}`}>
              {machine.status}
            </span>
          </div>
          <h1 style={{ marginTop: '0.35rem' }}>{machine.name}</h1>
          <p>
            Model: {machine.modelNumber} • {machine.manufacturer} • {machine.location}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
          <Link to={`/monitoring/${machine.machineId}`} className="btn btn-secondary">
            <Activity size={15} /> Live Telemetry
          </Link>
          {procedures[0] && (
            <Link to={`/procedures/${procedures[0].procedureCode}`} className="btn btn-primary">
              <Wrench size={15} /> Start Guided Maintenance
            </Link>
          )}
        </div>
      </div>

      {launchError && <div className="alert-error">{launchError}</div>}

      {unityLaunchInfo && (
        <div className="alert-success" style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <strong>
            Unity {unityLaunchInfo.mode} Session Token Issued (Valid 15m | Session ID: {unityLaunchInfo.sessionId})
          </strong>
          <div className="mono" style={{ fontSize: '0.75rem', wordBreak: 'break-all' }}>
            Deep Link: {unityLaunchInfo.deepLinkUri}
          </div>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <a href={unityLaunchInfo.deepLinkUri} className="btn btn-primary" style={{ padding: '0.35rem 0.75rem' }}>
              <ExternalLink size={14} /> Open Unity Desktop/Android App
            </a>
            <button
              className="btn btn-secondary"
              style={{ padding: '0.35rem 0.75rem' }}
              onClick={() => navigator.clipboard.writeText(unityLaunchInfo.launchToken)}
            >
              Copy Launch Token for Unity Editor
            </button>
          </div>
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
        {/* Left: Interactive 3D Digital Twin Preview */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ fontSize: '1rem' }}>Interactive 3D Digital Twin</h2>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <button className="btn btn-secondary" onClick={() => setXray((x) => !x)}>
                <Eye size={14} /> {xray ? 'Solid Shell' : 'X-Ray'}
              </button>
              <button className="btn btn-secondary" onClick={() => setExploded((e) => !e)}>
                <Layers size={14} /> {exploded ? 'Assemble' : 'Explode'}
              </button>
            </div>
          </div>

          <InductionMotor3DViewer
            machineId={machine.machineId}
            highlightedComponent={selectedCompKey}
            xray={xray}
            exploded={exploded}
            onSelectComponent={(key) => setSelectedCompKey(key)}
          />

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.85rem', flexWrap: 'wrap' }}>
            <Link to={`/ar/${machine.machineId}`} className="btn btn-primary">
              <Smartphone size={14} /> Open Mobile WebAR
            </Link>
            <button className="btn btn-secondary" onClick={() => handleLaunchUnity('AR')}>
              <Smartphone size={14} /> Launch Unity Mobile AR
            </button>
            <button className="btn btn-secondary" onClick={() => handleLaunchUnity('VR')}>
              <Glasses size={14} /> Launch Unity VR Training
            </button>
            <button className="btn btn-secondary" onClick={() => handleLaunchUnity('DIGITAL_TWIN')}>
              <ExternalLink size={14} /> Launch Unity Digital Twin
            </button>
          </div>
        </div>

        {/* Right: Component Hierarchy, Selected Component Spec & QR Asset Tag */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="card">
            <h2 style={{ fontSize: '1rem', marginBottom: '0.65rem' }}>
              Sub-Components (Click to Highlight in 3D)
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.85rem' }}>
              {machine.components?.map((c) => (
                <button
                  key={c.componentKey}
                  className={`btn ${selectedCompKey === c.componentKey ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ padding: '0.35rem 0.65rem', fontSize: '0.78rem' }}
                  onClick={() => setSelectedCompKey(c.componentKey)}
                >
                  {c.name.split(' (')[0]}
                </button>
              ))}
            </div>

            {selectedComp ? (
              <div style={{ background: 'var(--bg-muted)', border: '1px solid var(--border-subtle)', padding: '0.85rem', borderRadius: '6px', fontSize: '0.84rem' }}>
                <div style={{ fontWeight: 700, color: 'var(--accent-blue)' }}>{selectedComp.name}</div>
                <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: '0.25rem 0' }}>
                  Part #: {selectedComp.partNumber} | Material: {selectedComp.material}
                </div>
                <p style={{ marginBottom: '0.35rem', color: 'var(--text-primary)' }}>{selectedComp.description}</p>
                <span className="badge badge-info">{selectedComp.normalOperatingRange}</span>
              </div>
            ) : (
              <p style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                Click any component button or directly click a mesh in the 3D viewport to inspect specifications.
              </p>
            )}
          </div>

          {qrData && (
            <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
              <img
                src={qrData.dataUrl}
                alt={`QR Code for ${machine.machineId}`}
                style={{ width: '120px', height: '120px', borderRadius: '0.45rem', background: '#fff', padding: '4px' }}
              />
              <div>
                <h3 style={{ fontSize: '0.95rem' }}>Asset Identification QR Code</h3>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: '0.35rem 0 0.7rem 0' }}>
                  Affix this QR label onto the physical machine housing for instant technician lookup.
                </p>
                <a href={qrData.dataUrl} download={`${machine.machineId}_QR.png`} className="btn btn-secondary">
                  <Download size={14} /> Download QR PNG
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
