import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Factory,
  Glasses,
  History as HistoryIcon,
  MapPin,
  QrCode,
  Radio,
  Server,
  Smartphone,
  Sparkles,
  Wrench
} from 'lucide-react';
import api from '../services/api.js';

const STATUS_META = {
  OPERATIONAL: { className: 'badge-ok', Icon: CheckCircle2 },
  WARNING: { className: 'badge-warn', Icon: AlertTriangle },
  CRITICAL: { className: 'badge-crit', Icon: AlertTriangle },
  MAINTENANCE: { className: 'badge-info', Icon: Wrench }
};

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function MainDashboard() {
  const [machines, setMachines] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.allSettled([api.get('/machines'), api.get('/maintenance/history')]).then(([machinesRes, historyRes]) => {
      if (!active) return;
      if (machinesRes.status === 'fulfilled') {
        setMachines(machinesRes.value.data.machines || []);
      }
      if (historyRes.status === 'fulfilled') {
        setHistory(historyRes.value.data.history || []);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const alertCount = machines.filter((m) => m.status === 'CRITICAL' || m.status === 'WARNING').length;
  const completedCount = history.filter((h) => h.status === 'COMPLETED').length;
  const sourceModes = [...new Set(machines.map((m) => m.sensorConfig?.mode).filter(Boolean))];
  const telemetryLabel = sourceModes.length ? `${sourceModes.join(' + ')} stream` : 'Simulated stream';

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <span className="eyebrow">Plant operations · Live overview</span>
          <h1>
            Maintenance <span className="title-accent">command center</span>
          </h1>
          <p>
            Real-time asset health, QR field identification, and XR-guided workflows — every machine on the
            floor, connected in one operations view.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/assist" className="btn btn-primary">
            <Smartphone size={16} /> Open Quick Assist
          </Link>
          <Link to="/scan" className="btn btn-secondary">
            <QrCode size={16} /> Scan machine QR
          </Link>
          <Link to="/machines" className="btn btn-secondary">
            <Server size={16} /> Machine library
          </Link>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Registered industrial assets</span>
            <span className="stat-icon tone-blue">
              <Server size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '—' : machines.length}</div>
          <div className="stat-foot">
            <Factory size={13} /> Machinery tracked across the plant registry
          </div>
        </div>

        <div className={`stat-card${alertCount > 0 ? ' is-alert' : ''}`}>
          <div className="stat-top">
            <span className="stat-label">Active fault alerts</span>
            <span className="stat-icon tone-green">
              <AlertTriangle size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '—' : alertCount}</div>
          <div className="stat-foot">
            {alertCount > 0 ? 'Assets flagged warning or critical' : 'All monitored assets are nominal'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Completed XR work orders</span>
            <span className="stat-icon tone-teal">
              <Glasses size={18} />
            </span>
          </div>
          <div className="stat-value">{loading ? '—' : completedCount}</div>
          <div className="stat-foot">
            {history.length} total maintenance {history.length === 1 ? 'session' : 'sessions'} logged
          </div>
        </div>

        <div className="stat-card is-dark">
          <div className="stat-top">
            <span className="stat-label">Telemetry source</span>
            <span className="stat-icon tone-ink" style={{ background: 'rgba(255,90,31,0.16)' }}>
              <Radio size={18} style={{ color: 'var(--accent)' }} />
            </span>
          </div>
          <div className="stat-value is-compact">{telemetryLabel}</div>
          <div className="stat-foot">
            <Activity size={13} /> Live sensor ticks with rule-based fault detection
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <section className="card" aria-labelledby="monitored-machinery-title">
          <div className="section-head">
            <div>
              <span className="section-kicker">Asset health</span>
              <h2 className="section-title" id="monitored-machinery-title">
                <Factory size={18} /> Monitored machinery
              </h2>
            </div>
            <Link to="/machines" className="section-link">
              View registry <ArrowUpRight size={14} />
            </Link>
          </div>

          {loading ? (
            <div className="loading-state">
              <span className="spinner" /> Loading plant assets…
            </div>
          ) : machines.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">
                <Factory size={22} />
              </span>
              <h3>No machines registered yet</h3>
              <p>
                Register an asset to generate its QR label, digital twin, telemetry feed, and guided
                maintenance procedure.
              </p>
              <Link to="/machines" className="btn btn-secondary btn-sm" style={{ marginTop: '0.35rem' }}>
                <Server size={14} /> Open machine library
              </Link>
            </div>
          ) : (
            <div className="machine-list">
              {machines.map((machine) => {
                const meta = STATUS_META[machine.status] || STATUS_META.MAINTENANCE;
                const StatusIcon = meta.Icon;
                return (
                  <Link
                    key={machine.machineId}
                    to={`/machines/${machine.machineId}`}
                    className="machine-row"
                  >
                    <span className="machine-row-icon">
                      <Factory size={20} />
                    </span>
                    <div className="machine-row-main">
                      <span className="machine-row-id">{machine.machineId}</span>
                      <div className="machine-row-name">{machine.name}</div>
                      <div className="machine-row-loc">
                        <MapPin size={12} /> {machine.location || 'Plant floor'}
                        {machine.category ? ` · ${machine.category}` : ''}
                      </div>
                    </div>
                    <div className="machine-row-side">
                      <span className={`badge ${meta.className}`}>
                        <StatusIcon size={12} /> {machine.status}
                      </span>
                      <span className="row-arrow" aria-hidden="true">
                        <ArrowRight size={15} />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <div className="dashboard-side">
          <section className="launch-card" aria-labelledby="field-toolkit-title">
            <span className="launch-kicker">
              <Sparkles size={13} /> Field toolkit
            </span>
            <h2 className="launch-title" id="field-toolkit-title">
              From scan to fix, <em>in one flow.</em>
            </h2>
            <p className="launch-text">
              Jump into live sensor diagnostics or project the digital twin onto the plant floor with
              mobile WebAR.
            </p>
            <div className="launch-actions">
              <Link to="/monitoring/MACHINE-001" className="btn btn-light">
                <Activity size={15} /> Live telemetry
              </Link>
              <Link to="/ar/MACHINE-001" className="btn btn-on-dark">
                <Smartphone size={15} /> Open WebAR
              </Link>
            </div>
          </section>

          <section className="card" aria-labelledby="recent-activity-title">
            <div className="section-head">
              <div>
                <span className="section-kicker">Session trail</span>
                <h2 className="section-title" id="recent-activity-title">
                  <HistoryIcon size={18} /> Recent activity
                </h2>
              </div>
              {history.length > 0 && (
                <Link to="/history" className="section-link">
                  Full audit <ArrowUpRight size={14} />
                </Link>
              )}
            </div>

            {loading ? (
              <div className="loading-state" style={{ minHeight: 150 }}>
                <span className="spinner" /> Loading activity…
              </div>
            ) : history.length === 0 ? (
              <div className="empty-state compact">
                <span className="empty-icon">
                  <Wrench size={20} />
                </span>
                <h3>No maintenance sessions yet</h3>
                <p>Open a machine procedure to start the first guided workflow.</p>
              </div>
            ) : (
              <div className="activity-list">
                {history.slice(0, 5).map((item) => {
                  const done = item.status === 'COMPLETED';
                  return (
                    <div className="activity-item" key={item._id}>
                      <span className={`icon-tile icon-tile-sm ${done ? 'tone-teal' : 'tone-amber'}`}>
                        {done ? <CheckCircle2 size={15} /> : <Wrench size={15} />}
                      </span>
                      <div className="activity-main">
                        <div className="activity-title">
                          {item.machineId} <span>· {item.procedureCode}</span>
                        </div>
                        <div className="activity-meta">
                          <span>{item.technicianName}</span>
                          <span>·</span>
                          <span>{item.executionMode}</span>
                        </div>
                      </div>
                      <div className="activity-side">
                        <span className={`badge ${done ? 'badge-ok' : 'badge-warn'}`}>{item.status}</span>
                        <span className="activity-time">{formatWhen(item.completedAt || item.createdAt)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
