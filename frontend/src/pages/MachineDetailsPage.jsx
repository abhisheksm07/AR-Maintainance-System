import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Glasses,
  Info,
  Layers,
  MapPin,
  Move3d,
  Smartphone,
  Wrench
} from 'lucide-react';
import api from '../services/api.js';
import InductionMotor3DViewer from '../components/InductionMotor3DViewer.jsx';
import TroubleshootGuidePanel from '../components/TroubleshootGuidePanel.jsx';

const STATUS_META = {
  OPERATIONAL: { className: 'badge-ok', Icon: CheckCircle2 },
  WARNING: { className: 'badge-warn', Icon: AlertTriangle },
  CRITICAL: { className: 'badge-crit', Icon: AlertTriangle },
  MAINTENANCE: { className: 'badge-info', Icon: Wrench }
};

export default function MachineDetailsPage() {
  const { machineId } = useParams();
  const [searchParams] = useSearchParams();
  const [machine, setMachine] = useState(null);
  const [procedures, setProcedures] = useState([]);
  const [openFaults, setOpenFaults] = useState([]);
  const [assists, setAssists] = useState([]);
  const [assistsLoading, setAssistsLoading] = useState(true);
  const [assistsError, setAssistsError] = useState('');
  const [qrData, setQrData] = useState(null);
  const [selectedCompKey, setSelectedCompKey] = useState('');
  const [xray, setXray] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [unityLaunchInfo, setUnityLaunchInfo] = useState(null);
  const [launchError, setLaunchError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    let active = true;
    setMachine(null);
    setLoadError('');
    setAssistsLoading(true);
    setAssistsError('');

    const qPart = searchParams.get('part') || '';
    const qXray = searchParams.get('xray') === '1';
    const qExplode = searchParams.get('explode') === '1';
    setXray(qXray);
    setExploded(qExplode);
    if (qPart) setSelectedCompKey(qPart);

    api
      .get(`/machines/${machineId}`)
      .then((res) => {
        if (!active) return;
        setMachine(res.data.machine);
        setProcedures(res.data.procedures || []);
        setOpenFaults(res.data.openFaults || []);
        if (!qPart && res.data.openFaults?.[0]?.affectedComponentKey) {
          setSelectedCompKey(res.data.openFaults[0].affectedComponentKey);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err.response?.data?.message || `Unable to load machine ${machineId}.`);
      });

    api
      .get(`/machines/${machineId}/assists`)
      .then((res) => {
        if (!active) return;
        setAssists(res.data.assists || []);
      })
      .catch(() => {
        if (!active) return;
        setAssistsError('Unable to load problem & fix guides for this machine.');
      })
      .finally(() => {
        if (active) setAssistsLoading(false);
      });

    api
      .get(`/machines/${machineId}/qrcode`)
      .then((res) => {
        if (active) setQrData(res.data);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [machineId, searchParams]);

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

  const handleCopy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((current) => (current === key ? '' : current)), 2000);
    } catch {
      setCopiedKey('');
    }
  };

  if (!machine) {
    return (
      <main className="page-container">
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
              <span className="spinner" /> Loading machine profile…
            </div>
          </div>
        )}
      </main>
    );
  }

  const statusMeta = STATUS_META[machine.status] || STATUS_META.MAINTENANCE;
  const StatusIcon = statusMeta.Icon;
  const selectedComp = machine.components?.find((c) => c.componentKey === selectedCompKey);

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <Link to="/machines" className="back-link">
            <ArrowLeft size={14} /> Machine library
          </Link>
          <div className="header-badges">
            <span className="badge badge-info mono">{machine.machineId}</span>
            <span className={`badge ${statusMeta.className}`}>
              <StatusIcon size={12} /> {machine.status}
            </span>
            {openFaults.length > 0 && (
              <span className="badge badge-crit">
                <AlertTriangle size={12} /> {openFaults.length} open fault{openFaults.length === 1 ? '' : 's'}
              </span>
            )}
          </div>
          <h1>{machine.name}</h1>
          <p className="meta-line">
            <span>Model · {machine.modelNumber}</span>
            <span className="meta-sep">/</span>
            <span>{machine.manufacturer}</span>
            <span className="meta-sep">/</span>
            <span>
              <MapPin size={13} /> {machine.location}
            </span>
          </p>
          {(machine.industrySector || machine.useCases?.length > 0) && (
            <div className="chip-row" style={{ marginTop: '0.45rem' }}>
              {machine.industrySector && (
                <span className="badge badge-info">{machine.industrySector}</span>
              )}
              {(machine.useCases || []).map((uc) => (
                <span key={uc} className="comp-chip">
                  {uc}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="page-actions">
          <Link to={`/monitoring/${machine.machineId}`} className="btn btn-secondary">
            <Activity size={15} /> Live telemetry
          </Link>
          {procedures[0] && (
            <Link to={`/procedures/${procedures[0].procedureCode}`} className="btn btn-primary">
              <Wrench size={15} /> Start guided maintenance
            </Link>
          )}
        </div>
      </div>

      {launchError && (
        <div className="alert-error" role="alert">
          {launchError}
        </div>
      )}

      {unityLaunchInfo && (
        <div className="alert-success token-panel" role="status">
          <div className="token-head">
            <CheckCircle2 size={16} /> Unity {unityLaunchInfo.mode} session token issued
            <span className="badge badge-ok">Valid 15m</span>
          </div>
          <div className="mono" style={{ fontSize: '0.7rem' }}>
            Session ID: {unityLaunchInfo.sessionId}
          </div>
          <div className="token-uri">Deep link: {unityLaunchInfo.deepLinkUri}</div>
          <div className="token-actions">
            <a href={unityLaunchInfo.deepLinkUri} className="btn btn-primary btn-sm">
              <ExternalLink size={14} /> Open Unity desktop / Android app
            </a>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => handleCopy(unityLaunchInfo.launchToken, 'launch-token')}
            >
              {copiedKey === 'launch-token' ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey === 'launch-token' ? 'Launch token copied' : 'Copy launch token for Unity Editor'}
            </button>
          </div>
        </div>
      )}

      <div className="details-grid">
        <section className="card twin-card" aria-labelledby="twin-title">
          <div className="twin-toolbar">
            <div className="twin-title-wrap">
              <span className="section-kicker">Interactive 3D · Component level</span>
              <h2 className="section-title" id="twin-title">
                <Layers size={18} /> Digital twin
              </h2>
              <span className="twin-live">Live render · {machine.category}</span>
            </div>
            <div className="twin-toggle-group">
              <button
                type="button"
                className={`btn btn-secondary btn-sm${xray ? ' is-active' : ''}`}
                aria-pressed={xray}
                onClick={() => setXray((value) => !value)}
              >
                <Eye size={14} /> {xray ? 'Solid shell' : 'X-ray view'}
              </button>
              <button
                type="button"
                className={`btn btn-secondary btn-sm${exploded ? ' is-active' : ''}`}
                aria-pressed={exploded}
                onClick={() => setExploded((value) => !value)}
              >
                <Layers size={14} /> {exploded ? 'Assemble' : 'Explode view'}
              </button>
            </div>
          </div>

          <div className="twin-stage">
            <span className="stage-corner-tag">Twin / {machine.machineId}</span>
            <span className="stage-hint">
              <Move3d size={12} /> Drag to orbit · scroll to zoom
            </span>
            <InductionMotor3DViewer
              machineId={machine.machineId}
              modelUrl={machine.assets?.modelUrl || ''}
              highlightedComponent={selectedCompKey}
              xray={xray}
              exploded={exploded}
              onSelectComponent={(key) => setSelectedCompKey(key)}
            />
          </div>

          <div className="twin-actions">
            <Link to={`/ar/${machine.machineId}`} className="btn btn-primary">
              <Smartphone size={15} /> Open mobile WebAR
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => handleLaunchUnity('AR')}>
              <Smartphone size={15} /> Launch Unity mobile AR
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => handleLaunchUnity('VR')}>
              <Glasses size={15} /> Launch Unity VR training
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => handleLaunchUnity('DIGITAL_TWIN')}>
              <ExternalLink size={15} /> Launch Unity digital twin
            </button>
          </div>
        </section>

        <div className="side-stack">
          <section className="card" aria-labelledby="components-title">
            <div className="section-head">
              <div>
                <span className="section-kicker">Component hierarchy</span>
                <h2 className="section-title" id="components-title">
                  <Layers size={18} /> Sub-components
                </h2>
                <p className="section-sub">Select a part to highlight it in the 3D twin and inspect its spec.</p>
              </div>
            </div>

            <div className="component-picker" role="group" aria-label="Sub-components">
              {(machine.components || []).map((component) => (
                <button
                  key={component.componentKey}
                  type="button"
                  className={`component-btn${selectedCompKey === component.componentKey ? ' is-active' : ''}`}
                  aria-pressed={selectedCompKey === component.componentKey}
                  onClick={() => setSelectedCompKey(component.componentKey)}
                >
                  {component.name.split(' (')[0]}
                </button>
              ))}
            </div>

            {selectedComp ? (
              <div className="component-detail">
                <div className="component-detail-name">
                  {openFaults.some((fault) => fault.affectedComponentKey === selectedComp.componentKey)
                    ? `⚠ ${selectedComp.name}`
                    : selectedComp.name}
                </div>
                <div className="detail-meta-grid">
                  <div className="detail-meta">
                    <span className="detail-meta-label">Part number</span>
                    <span className="detail-meta-value">{selectedComp.partNumber || '—'}</span>
                  </div>
                  <div className="detail-meta">
                    <span className="detail-meta-label">Material</span>
                    <span className="detail-meta-value">{selectedComp.material || 'Industrial alloy'}</span>
                  </div>
                </div>
                <p className="detail-desc">{selectedComp.description}</p>
                {selectedComp.normalOperatingRange && (
                  <span className="badge badge-info">{selectedComp.normalOperatingRange}</span>
                )}
              </div>
            ) : (
              <div className="detail-empty">
                <Info size={15} />
                <span>Click any component chip or directly click a mesh in the 3D viewport to inspect its specifications.</span>
              </div>
            )}
          </section>

          {qrData && (
            <section className="qr-card" aria-labelledby="qr-title">
              <div className="qr-frame">
                <img src={qrData.dataUrl} alt={`QR code for ${machine.machineId}`} />
              </div>
              <div className="qr-copy">
                <span className="qr-id">QR label · {qrData.qrIdentifier}</span>
                <h2 className="qr-title" id="qr-title">
                  Asset identification QR
                </h2>
                <p className="qr-text">
                  Affix this label to the physical machine housing for instant technician lookup and AR launch.
                </p>
                <a href={qrData.dataUrl} download={`${machine.machineId}_QR.png`} className="btn btn-light btn-sm">
                  <Download size={14} /> Download QR PNG
                </a>
              </div>
            </section>
          )}
        </div>
      </div>

      <TroubleshootGuidePanel
        guides={assists}
        loading={assistsLoading}
        error={assistsError}
        activeFaultTypes={openFaults.map((f) => f.faultType)}
        title={`${machine.name} — Problems & Fixes`}
        subtitle="Click Inspect in 3D on any problem to highlight the affected CAD part in the viewer above."
        onInspectIn3D={(guide) => {
          setSelectedCompKey(guide.affectedComponentKey);
          setXray(Boolean(guide.openInXray));
          setExploded(Boolean(guide.openExploded));
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </main>
  );
}
