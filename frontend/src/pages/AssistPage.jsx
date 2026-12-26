import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { io } from 'socket.io-client';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  Download,
  Gauge,
  LayoutDashboard,
  ListChecks,
  Lock,
  LogOut,
  MapPin,
  QrCode,
  Radio,
  RotateCw,
  ScanLine,
  Search,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Thermometer,
  Wifi,
  WifiOff,
  Wrench,
  X,
  XCircle
} from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import TroubleshootGuidePanel from '../components/TroubleshootGuidePanel.jsx';

const RECENT_STORAGE_KEY = 'indusxr_recent_machines';

const STATUS_META = {
  OPERATIONAL: { className: 'badge-ok', Icon: CheckCircle2 },
  WARNING: { className: 'badge-warn', Icon: AlertTriangle },
  CRITICAL: { className: 'badge-crit', Icon: AlertTriangle },
  MAINTENANCE: { className: 'badge-info', Icon: Wrench }
};

const START_STEPS = [
  {
    Icon: QrCode,
    title: 'Scan or type the asset ID',
    text: 'Point your phone camera at the machine QR label or pick an asset from the quick list.'
  },
  {
    Icon: Activity,
    title: 'See live health instantly',
    text: 'Temperature, speed, vibration, torque, and open faults stream in as you walk up to the machine.'
  },
  {
    Icon: ShieldAlert,
    title: 'Run the safe fix',
    text: 'Follow a step-by-step procedure with mandatory LOTO safety gates and a logged audit trail.'
  }
];

function readRecentIds() {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

export default function AssistPage() {
  const { user, logout } = useAuth();
  const [recentIds, setRecentIds] = useState(readRecentIds);
  const [machines, setMachines] = useState([]);
  const [lookupValue, setLookupValue] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [scanOpen, setScanOpen] = useState(false);

  const [machine, setMachine] = useState(null);
  const [procedures, setProcedures] = useState([]);
  const [openFaults, setOpenFaults] = useState([]);
  const [assists, setAssists] = useState([]);
  const [assistsLoading, setAssistsLoading] = useState(false);
  const [assistsError, setAssistsError] = useState('');

  const [latestReading, setLatestReading] = useState(null);
  const [datasetInfo, setDatasetInfo] = useState(null);
  const [telemetryScenario, setTelemetryScenario] = useState('NORMAL');
  const [lastTick, setLastTick] = useState(null);
  const [telemetryRefresh, setTelemetryRefresh] = useState(0);

  const [activeProcedure, setActiveProcedure] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [safetyChecked, setSafetyChecked] = useState(false);
  const [procError, setProcError] = useState('');
  const [startingProc, setStartingProc] = useState(false);
  const [completingStep, setCompletingStep] = useState(false);

  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(
      window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone
    );
  });

  const procPanelRef = useRef(null);

  // Load the asset shortlist for quick picks.
  useEffect(() => {
    let active = true;
    api
      .get('/machines')
      .then((res) => {
        if (active) setMachines(res.data.machines || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadMachine = useCallback(async (rawValue) => {
    let id = String(rawValue ?? '').trim();
    if (!id) {
      setLookupError('Enter a machine ID or scan an asset QR label.');
      return;
    }

    try {
      const parsed = JSON.parse(id);
      if (parsed && typeof parsed === 'object') {
        id = String(parsed.machineId || parsed.qrIdentifier || '').trim();
      }
    } catch {
      // Plain machine ID string.
    }

    if (!id) {
      setLookupError('That QR code does not contain a recognized machine ID.');
      return;
    }

    setLookupBusy(true);
    setLookupError('');
    setProcError('');

    try {
      const { data } = await api.get(`/machines/${encodeURIComponent(id)}`);
      const loaded = data.machine;

      setMachine(loaded);
      setProcedures(data.procedures || []);
      setOpenFaults(data.openFaults || []);
      setLookupValue(loaded.machineId);
      setAssistsLoading(true);
      setAssistsError('');
      api
        .get(`/machines/${encodeURIComponent(loaded.machineId)}/assists`)
        .then((aRes) => setAssists(aRes.data.assists || []))
        .catch(() => setAssistsError('Unable to load problem guides for this machine.'))
        .finally(() => setAssistsLoading(false));
      setActiveProcedure(null);
      setActiveSession(null);
      setActiveStepIdx(0);
      setSafetyChecked(false);
      setLatestReading(null);
      setLastTick(null);

      setRecentIds((prev) => {
        const next = [loaded.machineId, ...prev.filter((x) => x !== loaded.machineId)].slice(0, 5);
        try {
          localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota / privacy mode failures.
        }
        return next;
      });
    } catch (err) {
      setLookupError(err.response?.data?.message || `No machine found for "${id}".`);
    } finally {
      setLookupBusy(false);
    }
  }, []);

  // Restore the last-used asset (or ?machine=ID) on launch.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialId = params.get('machine') || readRecentIds()[0];
    if (initialId) loadMachine(initialId);
  }, [loadMachine]);

  // Online/offline awareness.
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // PWA install prompt.
  useEffect(() => {
    const onBeforeInstall = (event) => {
      event.preventDefault();
      setDeferredPrompt(event);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } catch {
      // Prompt dismissed.
    }
    setDeferredPrompt(null);
  };

  const handleLogout = () => {
    logout();
  };

  // Live telemetry + fault socket for the selected machine.
  useEffect(() => {
    const machineId = machine?.machineId;
    if (!machineId) {
      setLatestReading(null);
      setTelemetryScenario('NORMAL');
      setLastTick(null);
      return undefined;
    }

    let active = true;

    api
      .get(`/telemetry/${machineId}`)
      .then((res) => {
        if (!active) return;
        const readings = res.data.readings || [];
        setLatestReading(readings[readings.length - 1] || null);
        setTelemetryScenario(res.data.scenario || 'NORMAL');
        setDatasetInfo(res.data.datasetInfo || null);
        setLastTick(Date.now());
      })
      .catch(() => {});

    const socket = io('/', { path: '/socket.io' });

    socket.on('telemetry:update', (tick) => {
      if (tick.machineId === machineId.toUpperCase()) {
        setLatestReading(tick);
        setLastTick(Date.now());
      }
    });

    socket.on('fault:detected', (fault) => {
      if (fault.machineId === machineId.toUpperCase()) {
        setOpenFaults((prev) =>
          prev.some((item) => item._id === fault._id) ? prev : [fault, ...prev]
        );
      }
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [machine?.machineId, telemetryRefresh]);

  // QR scanner lifecycle.
  useEffect(() => {
    if (!scanOpen) return undefined;

    let cancelled = false;
    let scanner = null;
    const timer = window.setTimeout(() => {
      if (cancelled || !document.getElementById('assist-qr-reader')) return;
      try {
        scanner = new Html5QrcodeScanner(
          'assist-qr-reader',
          { fps: 10, qrbox: { width: 220, height: 220 }, rememberLastUsedCamera: true },
          false
        );
        scanner.render(
          (decodedText) => {
            Promise.resolve(scanner?.clear?.()).catch(() => {});
            setScanOpen(false);
            loadMachine(decodedText);
          },
          () => {
            // Ignore frame-by-frame scan misses.
          }
        );
      } catch {
        setLookupError('Unable to start the QR scanner on this device. Use manual lookup instead.');
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (scanner) {
        try {
          Promise.resolve(scanner.clear()).catch(() => {});
        } catch {
          // Scanner already released.
        }
      }
    };
  }, [scanOpen, loadMachine]);

  // Scroll the active procedure into view when a new session starts.
  useEffect(() => {
    if (!activeSession?._id) return;
    procPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [activeSession?._id]);

  const handleLookupSubmit = (event) => {
    event.preventDefault();
    loadMachine(lookupValue);
  };

  const launchProcedure = async (procedureOrCode) => {
    if (!machine) return;
    setProcError('');
    setStartingProc(true);

    try {
      let target = null;

      if (typeof procedureOrCode === 'string') {
        target = procedures.find((proc) => proc.procedureCode === procedureOrCode) || null;
        if (!target) {
          const { data } = await api.get(`/maintenance/procedures/${encodeURIComponent(procedureOrCode)}`);
          target = data.procedure;
        }
      } else {
        target = procedureOrCode;
        if (!target?.steps?.length) {
          const { data } = await api.get(
            `/maintenance/procedures/${encodeURIComponent(target.procedureCode)}`
          );
          target = data.procedure;
        }
      }

      if (!target) {
        throw new Error('Procedure not found');
      }

      const { data } = await api.post('/maintenance/sessions', {
        machineId: machine.machineId,
        procedureCode: target.procedureCode,
        technicianName: user?.name || 'Field Technician',
        technicianBadgeId: user?.badgeId || 'TECH-104',
        executionMode: 'WEB'
      });

      setActiveProcedure(target);
      setActiveSession(data.session);
      setActiveStepIdx(0);
      setSafetyChecked(false);
    } catch (err) {
      setProcError(
        err.response?.data?.message || 'Unable to start this maintenance procedure. Check the API connection.'
      );
    } finally {
      setStartingProc(false);
    }
  };

  const closeProcedure = () => {
    setActiveProcedure(null);
    setActiveSession(null);
    setActiveStepIdx(0);
    setSafetyChecked(false);
    setProcError('');
  };

  const handleSelectStep = (index) => {
    setActiveStepIdx(index);
    setSafetyChecked(false);
    setProcError('');
  };

  const handleCompleteStep = async () => {
    if (!activeSession || !activeProcedure || completingStep) return;
    const step = activeProcedure.steps?.[activeStepIdx];
    if (!step) return;

    setProcError('');
    setCompletingStep(true);

    try {
      const { data } = await api.patch(`/maintenance/sessions/${activeSession._id}/step`, {
        stepNumber: step.stepNumber,
        safetyVerified: step.isSafetyCritical ? safetyChecked : true
      });

      const updated = data.session;
      setActiveSession(updated);
      setSafetyChecked(false);

      if (activeStepIdx < activeProcedure.steps.length - 1) {
        setActiveStepIdx((index) => index + 1);
      }

      if (updated.status === 'COMPLETED') {
        setTelemetryRefresh((n) => n + 1);
        try {
          const { data: refreshed } = await api.get(`/machines/${machine.machineId}`);
          setMachine(refreshed.machine);
          setOpenFaults(refreshed.openFaults || []);
          setProcedures(refreshed.procedures || []);
        } catch {
          // Machine meta refresh is best-effort.
        }
      }
    } catch (err) {
      setProcError(err.response?.data?.message || 'Unable to verify this step. Please try again.');
    } finally {
      setCompletingStep(false);
    }
  };

  const reading = latestReading;
  const thresholds = {
    temperatureMaxC: Number(machine?.sensorConfig?.thresholds?.temperatureMaxC) || 75,
    rpmMin: Number(machine?.sensorConfig?.thresholds?.rpmMin) || 1400,
    rpmMax: Number(machine?.sensorConfig?.thresholds?.rpmMax) || 1550,
    vibrationMaxMmS: Number(machine?.sensorConfig?.thresholds?.vibrationMaxMmS) || 4.5,
    torqueMaxNm: Number(machine?.sensorConfig?.thresholds?.torqueMaxNm) || 65
  };
  const tempHigh = Number(reading?.temperatureC) > thresholds.temperatureMaxC;
  const rpmOut =
    reading != null && (Number(reading.rpm) < thresholds.rpmMin || Number(reading.rpm) > thresholds.rpmMax);
  const vibrationHigh = Number(reading?.vibrationMmS) > thresholds.vibrationMaxMmS;
  const torqueHigh = Number(reading?.torqueNm) > thresholds.torqueMaxNm;

  const statusMeta = machine ? STATUS_META[machine.status] || STATUS_META.MAINTENANCE : null;
  const StatusIcon = statusMeta?.Icon;

  const totalSteps = activeProcedure?.steps?.length || 0;
  const completedSteps = activeSession?.completedSteps || [];
  const completedCount = completedSteps.length;
  const progressPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;
  const isProcComplete = activeSession?.status === 'COMPLETED';
  const currentStep = activeProcedure?.steps?.[activeStepIdx] || null;
  const isStepDone = Boolean(
    currentStep && completedSteps.some((item) => item.stepNumber === currentStep.stepNumber)
  );
  const safetyBlocked = Boolean(
    currentStep?.isSafetyCritical && !safetyChecked && !isStepDone
  );

  const lastTickLabel = useMemo(() => {
    if (!lastTick) return 'Waiting for telemetry';
    return `Updated ${new Date(lastTick).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })}`;
  }, [lastTick]);

  const quickMachines = machines.length > 0 ? machines.slice(0, 8) : [];

  return (
    <div className="assist-app">
      <header className="assist-topbar">
        <div className="assist-topbar-inner">
          <Link to="/assist" className="assist-brand" aria-label="IndusXR Quick Assist home">
            <span className="assist-brand-mark">
              <Cpu size={18} strokeWidth={2.2} />
            </span>
            <span className="assist-brand-copy">
              <span className="assist-brand-title">
                Indus<em>XR</em>
              </span>
              <span className="assist-brand-sub">Quick Assist</span>
            </span>
          </Link>

          <div className="assist-top-actions">
            {deferredPrompt && (
              <button
                type="button"
                className="btn btn-primary btn-sm assist-install-btn"
                onClick={handleInstall}
              >
                <Download size={14} />
                <span className="assist-btn-label">Install</span>
              </button>
            )}
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  className="assist-icon-btn"
                  title="Open full console"
                  aria-label="Open full console"
                >
                  <LayoutDashboard size={18} />
                </Link>
                <button
                  type="button"
                  className="assist-icon-btn"
                  title={`Sign out ${user.name}`}
                  aria-label="Sign out"
                  onClick={handleLogout}
                >
                  <LogOut size={17} />
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-secondary btn-sm">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="assist-shell">
        <section className="assist-hero">
          <div className="assist-hero-copy">
            <span className="assist-kicker">
              <Sparkles size={12} /> Field technician companion
            </span>
            <h1>
              Assist fast, <em>right from the floor.</em>
            </h1>
            <p>
              Scan an asset, check live machine health, run a safety-gated procedure, and jump straight
              into AR guidance.
            </p>
          </div>
          <div className="assist-hero-status">
            <span className={`assist-status-pill ${online ? 'is-online' : 'is-offline'}`}>
              {online ? <Wifi size={13} /> : <WifiOff size={13} />}
              {online ? 'Online' : 'Offline'}
            </span>
            {isStandalone && (
              <span className="assist-status-pill is-installed">
                <CheckCircle2 size={13} /> Installed app
              </span>
            )}
            {user ? (
              <span className="assist-user-line">
                {user.name} · {user.badgeId || user.role}
              </span>
            ) : (
              <span className="assist-user-line">
                Preview mode ·{' '}
                <Link to="/login" className="assist-inline-link">
                  sign in
                </Link>{' '}
                to log under your badge
              </span>
            )}
          </div>
        </section>

        <section className="card assist-lookup-card" aria-label="Find an asset">
          <form className="assist-lookup-form" onSubmit={handleLookupSubmit}>
            <div className="assist-search-field">
              <Search size={17} />
              <input
                className="input"
                value={lookupValue}
                onChange={(event) => setLookupValue(event.target.value)}
                placeholder="Machine ID or QR identifier…"
                aria-label="Machine ID or QR identifier"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck="false"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={lookupBusy}>
              {lookupBusy ? <span className="spinner spinner-light" /> : <Search size={15} />}
              {lookupBusy ? 'Loading…' : 'Load asset'}
            </button>
            <button
              type="button"
              className={`btn btn-secondary${scanOpen ? ' is-active' : ''}`}
              onClick={() => setScanOpen((open) => !open)}
              aria-expanded={scanOpen}
            >
              {scanOpen ? <X size={16} /> : <QrCode size={16} />}
              {scanOpen ? 'Close scan' : 'Scan QR'}
            </button>
          </form>

          {lookupError && (
            <div className="alert-error assist-alert" role="alert">
              {lookupError}
            </div>
          )}

          {scanOpen && (
            <div className="assist-scan-panel">
              <div className="assist-scan-head">
                <strong>
                  <ScanLine size={15} /> Point the camera at the asset QR label
                </strong>
                <span>Camera access needs HTTPS or localhost.</span>
              </div>
              <div className="assist-scanner-stage">
                <div id="assist-qr-reader" />
              </div>
            </div>
          )}

          {(quickMachines.length > 0 || recentIds.length > 0) && (
            <div className="assist-quick-row">
              <span className="assist-quick-label">Quick pick</span>
              <div className="assist-quick-chips">
                {quickMachines.map((item) => (
                  <button
                    key={item.machineId}
                    type="button"
                    className={`assist-quick-chip${
                      machine?.machineId === item.machineId ? ' is-active' : ''
                    }`}
                    onClick={() => loadMachine(item.machineId)}
                  >
                    <span className="assist-quick-id">
                      <i
                        className={`assist-status-dot${
                          item.status === 'OPERATIONAL'
                            ? ' ok'
                            : item.status === 'MAINTENANCE'
                            ? ' idle'
                            : ' crit'
                        }`}
                        aria-hidden="true"
                      />
                      {item.machineId}
                    </span>
                    <small>{item.name}</small>
                  </button>
                ))}
                {quickMachines.length === 0 &&
                  recentIds.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`assist-quick-chip${
                        machine?.machineId === id ? ' is-active' : ''
                      }`}
                      onClick={() => loadMachine(id)}
                    >
                      <span className="assist-quick-id">{id}</span>
                      <small>Recent asset</small>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </section>

        {!machine && (
          <section className="assist-start-grid" aria-label="How quick assist works">
            {START_STEPS.map(({ Icon, title, text }, index) => (
              <article className="assist-start-card" key={title}>
                <span className="assist-start-num">{String(index + 1).padStart(2, '0')}</span>
                <span className="assist-start-icon">
                  <Icon size={18} />
                </span>
                <h2>{title}</h2>
                <p>{text}</p>
              </article>
            ))}
          </section>
        )}

        {machine && (
          <section className="card assist-machine-card" aria-label={`${machine.name} quick status`}>
            <div className="assist-machine-head">
              <div className="assist-machine-copy">
                <div className="assist-machine-badges">
                  <span className="badge badge-info mono">{machine.machineId}</span>
                  {statusMeta && StatusIcon && (
                    <span className={`badge ${statusMeta.className}`}>
                      <StatusIcon size={12} /> {machine.status}
                    </span>
                  )}
                  {openFaults.length > 0 && (
                    <span className="badge badge-crit">
                      <AlertTriangle size={12} /> {openFaults.length} open fault
                      {openFaults.length === 1 ? '' : 's'}
                    </span>
                  )}
                </div>
                <h2>{machine.name}</h2>
                <p className="assist-machine-meta">
                  <span>
                    {machine.modelNumber} · {machine.manufacturer}
                  </span>
                  <span className="assist-meta-sep">/</span>
                  <span>
                    <MapPin size={12} /> {machine.location}
                  </span>
                </p>
              </div>

              <div className="assist-machine-actions">
                <Link to={`/ar/${machine.machineId}`} className="btn btn-primary btn-sm">
                  <Smartphone size={14} /> Open AR
                </Link>
                <Link to={`/machines/${machine.machineId}`} className="btn btn-secondary btn-sm">
                  <Cpu size={14} /> Digital twin
                </Link>
              </div>
            </div>

            <div className="assist-live-head">
              <div>
                <span className="assist-live-title">
                  <Radio size={14} /> Live condition
                </span>
                <span className="assist-live-sub">
                  {datasetInfo?.source || reading?.source || 'BENCHMARK_TRACE'} ·{' '}
                  {datasetInfo?.datasetName || telemetryScenario}
                </span>
              </div>
              <span className="assist-live-stamp">
                <i className={`assist-live-dot${online ? '' : ' is-offline'}`} aria-hidden="true" />
                {online ? lastTickLabel : 'Offline — live data unavailable'}
              </span>
            </div>

            <div className="assist-metrics">
              <article className={`assist-metric${tempHigh ? ' is-alert' : ''}`}>
                <span className="assist-metric-label">
                  <Thermometer size={14} /> Casing temp
                </span>
                <div className="assist-metric-value">
                  {reading ? reading.temperatureC : '—'}
                  <small>°C</small>
                </div>
                <span className="assist-metric-limit">
                  {tempHigh ? 'Above limit' : `Limit ${thresholds.temperatureMaxC} °C`}
                </span>
              </article>

              <article className={`assist-metric${rpmOut ? ' is-alert' : ''}`}>
                <span className="assist-metric-label">
                  <Gauge size={14} /> Rotor speed
                </span>
                <div className="assist-metric-value">
                  {reading ? reading.rpm : '—'}
                  <small>RPM</small>
                </div>
                <span className="assist-metric-limit">
                  {rpmOut ? 'Out of band' : `Band ${thresholds.rpmMin}–${thresholds.rpmMax}`}
                </span>
              </article>

              <article className={`assist-metric${vibrationHigh ? ' is-alert' : ''}`}>
                <span className="assist-metric-label">
                  <Activity size={14} /> Vibration
                </span>
                <div className="assist-metric-value">
                  {reading ? reading.vibrationMmS : '—'}
                  <small>mm/s</small>
                </div>
                <span className="assist-metric-limit">
                  {vibrationHigh ? 'Above limit' : `Limit ${thresholds.vibrationMaxMmS} mm/s`}
                </span>
              </article>

              <article className={`assist-metric${torqueHigh ? ' is-alert' : ''}`}>
                <span className="assist-metric-label">
                  <RotateCw size={14} /> Shaft torque
                </span>
                <div className="assist-metric-value">
                  {reading ? reading.torqueNm : '—'}
                  <small>Nm</small>
                </div>
                <span className="assist-metric-limit">
                  {torqueHigh ? 'Above limit' : `Limit ${thresholds.torqueMaxNm} Nm`}
                </span>
              </article>
            </div>

            {openFaults.length > 0 && (
              <div className="assist-faults">
                <div className="assist-subhead">
                  <span>
                    <ShieldAlert size={15} /> Open faults
                  </span>
                  <span className="badge badge-crit">{openFaults.length}</span>
                </div>
                <div className="assist-fault-list">
                  {openFaults.map((fault) => (
                    <div className="assist-fault" key={fault._id || `${fault.faultType}-${fault.detectedAt}`}>
                      <div className="assist-fault-main">
                        <strong>{fault.faultType}</strong>
                        <span>
                          {fault.observedValue} / {fault.thresholdValue} · {fault.affectedComponentKey}
                        </span>
                      </div>
                      {fault.recommendedProcedureCode && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={startingProc}
                          onClick={() => launchProcedure(fault.recommendedProcedureCode)}
                        >
                          <Wrench size={13} /> Fix procedure
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {machine && !activeProcedure && (
          <section className="card assist-procs" aria-label="Maintenance procedures">
            <div className="assist-subhead assist-subhead-spread">
              <span>
                <Wrench size={15} /> Maintenance procedures
              </span>
              <span className="assist-subhead-note">{procedures.length} available</span>
            </div>

            {procError && (
              <div className="alert-error assist-alert" role="alert">
                {procError}
              </div>
            )}

            {procedures.length === 0 ? (
              <p className="assist-muted">
                No maintenance procedure is attached to this asset yet. Open the full console to inspect
                its digital twin and telemetry.
              </p>
            ) : (
              <div className="assist-proc-list">
                {procedures.map((proc) => (
                  <article className="assist-proc-item" key={proc.procedureCode}>
                    <div className="assist-proc-copy">
                      <h3>{proc.title}</h3>
                      <p>
                        <code>{proc.procedureCode}</code>
                        <span>·</span>
                        <span>{proc.steps?.length || 0} steps</span>
                        <span>·</span>
                        <span>
                          <Clock size={12} /> {proc.estimatedMinutes} min
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={startingProc}
                      onClick={() => launchProcedure(proc)}
                    >
                      {startingProc ? <span className="spinner spinner-light" /> : <Wrench size={14} />}
                      Start
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {machine && !activeProcedure && (
          <TroubleshootGuidePanel
            guides={assists}
            loading={assistsLoading}
            error={assistsError}
            compact={true}
            activeFaultTypes={openFaults.map((f) => f.faultType)}
            title="Common problems & quick fixes"
            subtitle="Active faults are pinned first. Expand a problem to triage or jump straight into AR / guided repair."
            onStartProcedure={(code) => launchProcedure(code)}
          />
        )}

        {activeProcedure && activeSession && currentStep && (
          <section
            className="card assist-proc-panel"
            aria-label="Active maintenance procedure"
            ref={procPanelRef}
          >
            <div className="assist-proc-head">
              <div>
                <span className="assist-kicker">
                  <Wrench size={12} /> Active procedure
                </span>
                <h2>{activeProcedure.title}</h2>
                <div className="assist-proc-meta">
                  <span className="badge badge-info mono">{activeProcedure.procedureCode}</span>
                  <span className="badge badge-neutral">
                    <Clock size={12} /> Est. {activeProcedure.estimatedMinutes} min
                  </span>
                  <span className={`badge ${isProcComplete ? 'badge-ok' : 'badge-warn'}`}>
                    {activeSession.status.replace('_', ' ')}
                  </span>
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={closeProcedure}>
                <X size={15} /> Close
              </button>
            </div>

            <div className="assist-progress-row">
              <span>
                {completedCount} of {totalSteps} steps complete
              </span>
              <strong>{progressPct}%</strong>
            </div>
            <div
              className="progress-track assist-progress-track"
              role="progressbar"
              aria-label="Procedure completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPct}
            >
              <div
                className={`progress-fill${isProcComplete ? ' is-complete' : ''}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div className="assist-step-rail" role="group" aria-label="Procedure steps">
              {activeProcedure.steps.map((step, index) => {
                const done = completedSteps.some((item) => item.stepNumber === step.stepNumber);
                const isActive = index === activeStepIdx;
                return (
                  <button
                    key={step.stepNumber}
                    type="button"
                    className={`assist-step-chip${isActive ? ' is-active' : ''}${
                      done ? ' is-done' : ''
                    }`}
                    aria-current={isActive ? 'step' : undefined}
                    onClick={() => handleSelectStep(index)}
                  >
                    <span className="assist-step-chip-num">
                      {done ? <CheckCircle2 size={13} /> : String(step.stepNumber).padStart(2, '0')}
                    </span>
                    <span className="assist-step-chip-title">{step.title}</span>
                  </button>
                );
              })}
            </div>

            {isProcComplete && (
              <div className="assist-complete" role="status">
                <CheckCircle2 size={16} />
                <span>
                  Procedure complete — all {totalSteps} steps verified and logged to the audit trail.
                </span>
              </div>
            )}

            <div className="assist-step-card">
              <div className="step-topline">
                <span className="badge badge-info">
                  Step {currentStep.stepNumber} of {totalSteps}
                </span>
                <span className="badge badge-accent">
                  Target · {currentStep.associatedComponentKey}
                </span>
                {currentStep.isSafetyCritical && (
                  <span className="badge badge-crit">
                    <ShieldAlert size={12} /> Safety critical
                  </span>
                )}
                {isStepDone && (
                  <span className="badge badge-ok">
                    <CheckCircle2 size={12} /> Verified
                  </span>
                )}
              </div>

              <h3>{currentStep.title}</h3>
              <p className="assist-step-instructions">{currentStep.instructions}</p>

              {(currentStep.expectedMeasurement || currentStep.requiredPpe?.length > 0) && (
                <div className="info-pair assist-info-pair">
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
                        <ShieldAlert size={13} /> PPE required
                      </div>
                      <div className="info-box-value">{currentStep.requiredPpe.join(' • ')}</div>
                    </div>
                  )}
                </div>
              )}

              {currentStep.detailedSteps?.length > 0 && (
                <div className="checklist-box assist-checklist">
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
                <div className="dos-grid assist-rules">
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

              {(currentStep.safetyPrecautions || currentStep.isSafetyCritical) && (
                <div
                  className={`safety-gate assist-safety${
                    currentStep.isSafetyCritical ? ' is-critical' : ''
                  }`}
                >
                  <div className="safety-head">
                    <ShieldAlert size={15} />
                    {currentStep.isSafetyCritical
                      ? 'Safety-critical gate'
                      : 'Safety precaution'}
                  </div>
                  {currentStep.safetyPrecautions && (
                    <p className="safety-text">{currentStep.safetyPrecautions}</p>
                  )}
                  {currentStep.isSafetyCritical && !isStepDone && (
                    <label className="safety-check">
                      <input
                        type="checkbox"
                        checked={safetyChecked}
                        onChange={(event) => setSafetyChecked(event.target.checked)}
                      />
                      <span>
                        I verify that all safety isolation &amp; LOTO checks are physically completed.
                      </span>
                    </label>
                  )}
                </div>
              )}

              {procError && (
                <div className="alert-error assist-alert" role="alert">
                  {procError}
                </div>
              )}

              <div className="assist-step-nav">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={activeStepIdx === 0}
                  onClick={() => handleSelectStep(activeStepIdx - 1)}
                >
                  <ChevronLeft size={15} /> Previous
                </button>

                {isStepDone ? (
                  activeStepIdx < totalSteps - 1 ? (
                    <button
                      type="button"
                      className="btn btn-primary assist-next-btn"
                      onClick={() => handleSelectStep(activeStepIdx + 1)}
                    >
                      Next step <ChevronRight size={15} />
                    </button>
                  ) : (
                    <button type="button" className="btn btn-success assist-next-btn" disabled>
                      <CheckCircle2 size={15} /> Step verified
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    className="btn btn-success assist-next-btn"
                    disabled={safetyBlocked || completingStep}
                    onClick={handleCompleteStep}
                  >
                    {completingStep ? (
                      <>
                        <span className="spinner spinner-light" /> Verifying…
                      </>
                    ) : safetyBlocked ? (
                      <>
                        <Lock size={15} /> Confirm safety gate above
                      </>
                    ) : (
                      <>
                        Mark step {currentStep.stepNumber} complete <ChevronRight size={15} />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {!isStandalone && (
          <section className="card assist-install-card" aria-label="Install quick assist on your phone">
            <div className="assist-install-icon">
              <Smartphone size={20} />
            </div>
            <div className="assist-install-copy">
              <h2>Keep Quick Assist on your phone</h2>
              <p>
                Install it as an app for one-tap access. The interface opens offline; live machine data
                needs a connection.
              </p>
              <span className="assist-install-hint">
                Android Chrome: <strong>Install app</strong> or menu → Add to Home screen. iPhone Safari:{' '}
                <strong>Share → Add to Home Screen</strong>.
              </span>
            </div>
            {deferredPrompt ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={handleInstall}>
                <Download size={14} /> Install app
              </button>
            ) : (
              <span className="assist-install-ready">
                <Sparkles size={13} /> PWA ready
              </span>
            )}
          </section>
        )}

        <footer className="assist-footer">
          <span>IndusXR · Quick Assist</span>
          <span className="assist-footer-links">
            <Link to="/dashboard">Full console</Link>
            <Link to="/scan">QR scanner</Link>
            <Link to="/history">Audit history</Link>
          </span>
        </footer>
      </main>
    </div>
  );
}
