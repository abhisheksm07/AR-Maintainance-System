import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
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
  Factory,
  Glasses,
  Info,
  Layers,
  MapPin,
  Move3d,
  Smartphone,
  Tag,
  Wrench
} from 'lucide-react';
import api from '../services/api.js';
import InductionMotor3DViewer from '../components/InductionMotor3DViewer.jsx';
import TroubleshootGuidePanel from '../components/TroubleshootGuidePanel.jsx';
import { getPreviewModesForMachine, resolveMachineAnimationState } from '../data/machineAnimations.js';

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
  const [showPartLabels, setShowPartLabels] = useState(true);
  const [showEnvironment, setShowEnvironment] = useState(true);
  const [latestReading, setLatestReading] = useState(null);
  const [previewMode, setPreviewMode] = useState('');
  const [unityLaunchInfo, setUnityLaunchInfo] = useState(null);
  const [unityStatus, setUnityStatus] = useState({ connected: false, heartbeat: null });
  const [launchError, setLaunchError] = useState('');
  const [launchingMode, setLaunchingMode] = useState('');
  const [loadError, setLoadError] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const unityDrawerRef = useRef(null);

  // Live 2-way Unity Play Mode connection status via Socket.IO + initial GET /unity/status
  useEffect(() => {
    let active = true;
    api
      .get('/unity/status')
      .then((res) => {
        if (active) setUnityStatus(res.data);
      })
      .catch(() => {});

    const socket = io('/', { path: '/socket.io' });
    socket.on('unity:heartbeat', (snap) => {
      if (active) setUnityStatus(snap);
    });
    socket.on('telemetry:update', (payload) => {
      if (!active || !payload?.reading) return;
      if (payload.machineId?.toUpperCase() === machineId?.toUpperCase()) {
        setLatestReading(payload.reading);
      }
    });

    const interval = window.setInterval(() => {
      api
        .get('/unity/status')
        .then((res) => {
          if (active) setUnityStatus(res.data);
        })
        .catch(() => {});
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(interval);
      socket.disconnect();
    };
  }, []);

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
        .get('/telemetry/' + machineId)
        .then((res) => {
          const rows = res.data?.readings || [];
          setLatestReading(rows.length ? rows[rows.length - 1] : null);
        })
        .catch(() => setLatestReading(null));

    setPreviewMode('');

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

  const animationState = useMemo(
    () =>
      resolveMachineAnimationState({
        machineId,
        machine,
        reading: latestReading,
        openFaults,
        previewMode
      }),
    [machineId, machine, latestReading, openFaults, previewMode]
  );

  const previewModes = useMemo(() => getPreviewModesForMachine(assists), [assists]);

  const handleLaunchUnity = async (mode) => {
    setLaunchError('');
    setLaunchingMode(mode);
    try {
      const { data } = await api.post('/unity/launch-token', {
        machineId: machine.machineId,
        procedureCode: procedures[0]?.procedureCode || '',
        mode
      });
      setUnityLaunchInfo({ mode, ...data });
      if (data.unityStatus) setUnityStatus(data.unityStatus);
      window.setTimeout(() => {
        unityDrawerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err) {
      setLaunchError(
        err.response?.data?.message || 'Sign in first to generate a short-lived Unity XR Launch Token.'
      );
      window.setTimeout(() => {
        unityDrawerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } finally {
      setLaunchingMode('');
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

      {unityStatus.connected && !unityLaunchInfo && (
        <div className="alert-success" role="status" style={{ marginBottom: '0.9rem' }}>
          <CheckCircle2 size={15} style={{ verticalAlign: '-2px', marginRight: '0.4rem' }} />
          Unity Play Mode is live on <strong>{unityStatus.heartbeat?.machineId || '—'}</strong> ({unityStatus.heartbeat?.mode}). Click any Launch Unity button below to hot-switch it.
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
              <button
                type="button"
                className={`btn btn-secondary btn-sm${showPartLabels ? ' is-active' : ''}`}
                aria-pressed={showPartLabels}
                onClick={() => setShowPartLabels((value) => !value)}
              >
                <Tag size={14} /> Labels
              </button>
              <button
                type="button"
                className={`btn btn-secondary btn-sm${showEnvironment ? ' is-active' : ''}`}
                aria-pressed={showEnvironment}
                onClick={() => setShowEnvironment((value) => !value)}
              >
                <Factory size={14} /> Bay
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
              partLabels={machine.components || []}
              showPartLabels={showPartLabels}
              showEnvironment={showEnvironment}
              animationState={animationState}
              onSelectComponent={(key) => setSelectedCompKey(key)}
            />
          </div>

          <div className="state-preview-bar" role="group" aria-label="Simulation state preview">
            <span className="state-preview-label">Simulate:</span>
            <button
              type="button"
              className={`state-pill${previewMode === '' ? ' is-active' : ''}`}
              onClick={() => setPreviewMode('')}
            >
              Live ({animationState.label})
            </button>
            {previewModes.map((pm) => {
              const isRun = pm.mode === 'RUNNING';
              return (
                <button
                  key={pm.mode}
                  type="button"
                  className={`state-pill${previewMode === pm.mode ? ' is-active' : ''}${
                    isRun ? ' is-running' : ' is-fault'
                  }`}
                  onClick={() => setPreviewMode(pm.mode)}
                >
                  {pm.label}
                </button>
              );
            })}
          </div>

          <div className="twin-actions">
            <Link to={`/ar/${machine.machineId}`} className="btn btn-primary">
              <Smartphone size={15} /> Open mobile WebAR
            </Link>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={Boolean(launchingMode)}
              onClick={() => handleLaunchUnity('AR')}
            >
              <Smartphone size={15} /> {launchingMode === 'AR' ? 'Sending…' : 'Launch Unity mobile AR'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={Boolean(launchingMode)}
              onClick={() => handleLaunchUnity('VR')}
            >
              <Glasses size={15} /> {launchingMode === 'VR' ? 'Sending…' : 'Launch Unity VR training'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={Boolean(launchingMode)}
              onClick={() => handleLaunchUnity('DIGITAL_TWIN')}
            >
              <ExternalLink size={15} />{' '}
              {launchingMode === 'DIGITAL_TWIN' ? 'Sending…' : 'Launch Unity digital twin'}
            </button>
          </div>

          <div ref={unityDrawerRef}>
            {launchError && (
              <div className="alert-error" role="alert" style={{ marginTop: '0.75rem' }}>
                {launchError}{' '}
                <Link to="/login" style={{ fontWeight: 700, textDecoration: 'underline' }}>
                  Sign in
                </Link>
              </div>
            )}

            {unityLaunchInfo && (
              <div className="alert-success token-panel" role="status" style={{ marginTop: '0.75rem' }}>
                <div className="token-head">
                  <CheckCircle2 size={16} /> Sent to Unity ({unityLaunchInfo.mode})
                  <span className={`badge ${unityStatus.connected ? 'badge-ok' : 'badge-warn'}`}>
                    {unityStatus.connected
                      ? `Unity connected · ${unityStatus.heartbeat?.machineId || machine.machineId}`
                      : 'Waiting for Unity Play Mode…'}
                  </span>
                </div>
                <p style={{ fontSize: '0.76rem', margin: '0.25rem 0', opacity: 0.9 }}>
                  {unityStatus.connected
                    ? 'Unity Editor Play Mode is live and synced to this session. It will hot-switch automatically.'
                    : 'Open unity-client/AR Maintainance System in Unity Editor and press Play — it connects automatically via /api/unity/latest-session.'}
                </p>
                <div className="mono" style={{ fontSize: '0.68rem' }}>
                  Session: {unityLaunchInfo.sessionId} · Proc: {unityLaunchInfo.procedureCode || 'auto'} · Seq #{unityLaunchInfo.launchSeq}
                </div>
                <div className="token-actions">
                  <a href={unityLaunchInfo.deepLinkUri} className="btn btn-primary btn-sm">
                    <ExternalLink size={14} /> Open standalone Unity app (indusxr://)
                  </a>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleCopy(unityLaunchInfo.launchToken, 'launch-token')}
                  >
                    {copiedKey === 'launch-token' ? <Check size={14} /> : <Copy size={14} />}
                    {copiedKey === 'launch-token' ? 'Token copied' : 'Copy token'}
                  </button>
                </div>
              </div>
            )}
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
