import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Layers,
  PlusCircle,
  Server,
  ShieldAlert,
  Trash2,
  Wrench
} from 'lucide-react';
import api from '../services/api.js';

const STATUS_CLASS = {
  OPERATIONAL: 'badge-ok',
  WARNING: 'badge-warn',
  CRITICAL: 'badge-crit',
  MAINTENANCE: 'badge-info'
};

const STATUS_ICON = {
  OPERATIONAL: CheckCircle2,
  WARNING: AlertTriangle,
  CRITICAL: ShieldAlert,
  MAINTENANCE: Wrench
};

export default function AdminDashboardPage() {
  const [machines, setMachines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api
      .get('/machines')
      .then((res) => setMachines(res.data.machines || []))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load the machine fleet.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (machineId) => {
    if (!window.confirm(`Delete ${machineId} from registry?`)) return;
    setError('');
    try {
      await api.delete(`/machines/${machineId}`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || `Unable to delete ${machineId}.`);
    }
  };

  const operationalCount = machines.filter((m) => m.status === 'OPERATIONAL').length;
  const attentionCount = machines.filter((m) => m.status === 'WARNING' || m.status === 'CRITICAL').length;
  const categoryCount = new Set(machines.map((m) => m.category).filter(Boolean)).size;

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <span className="eyebrow">Administration · Fleet governance</span>
          <h1>
            Fleet &amp; threshold <span className="title-accent">console</span>
          </h1>
          <p>
            Manage registered machinery, review telemetry thresholds, and keep the plant asset registry
            audit-ready.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/machines/register" className="btn btn-primary">
            <PlusCircle size={16} /> Register machine
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="grid-4" style={{ marginBottom: '1.25rem' }}>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Registered assets</span>
            <span className="stat-icon tone-blue">
              <Server size={18} />
            </span>
          </div>
          <div className="stat-value">{loading && machines.length === 0 ? '—' : machines.length}</div>
          <div className="stat-foot">
            <Layers size={13} /> Machines across the plant registry
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Operational</span>
            <span className="stat-icon tone-green">
              <CheckCircle2 size={18} />
            </span>
          </div>
          <div className="stat-value">{loading && machines.length === 0 ? '—' : operationalCount}</div>
          <div className="stat-foot">Assets reporting nominal health</div>
        </div>

        <div className={`stat-card${attentionCount > 0 ? ' is-alert' : ''}`}>
          <div className="stat-top">
            <span className="stat-label">Needs attention</span>
            <span className="stat-icon tone-red">
              <AlertTriangle size={18} />
            </span>
          </div>
          <div className="stat-value">{loading && machines.length === 0 ? '—' : attentionCount}</div>
          <div className="stat-foot">
            {attentionCount > 0 ? 'Warning or critical machines in the fleet' : 'No warning or critical assets'}
          </div>
        </div>

        <div className="stat-card is-dark">
          <div className="stat-top">
            <span className="stat-label">Machine categories</span>
            <span className="stat-icon" style={{ background: 'rgba(255,90,31,0.16)', color: 'var(--accent)' }}>
              <Cpu size={18} />
            </span>
          </div>
          <div className="stat-value">{loading && machines.length === 0 ? '—' : categoryCount}</div>
          <div className="stat-foot">
            <Activity size={13} /> Distinct equipment classes tracked
          </div>
        </div>
      </div>

      <section className="card card-flush" aria-labelledby="fleet-console-title">
        <div className="section-head" style={{ padding: '1.3rem 1.35rem 1.05rem', marginBottom: 0 }}>
          <div>
            <span className="section-kicker">Asset registry</span>
            <h2 className="section-title" id="fleet-console-title">
              <Server size={18} /> Registered machinery
            </h2>
            <p className="section-sub">
              Thresholds power rule-based fault detection. Select manage to inspect the asset profile and
              digital twin.
            </p>
          </div>
          <Link to="/machines" className="section-link">
            Open machine library <ArrowUpRight size={14} />
          </Link>
        </div>

        {loading && machines.length === 0 ? (
          <div className="loading-state">
            <span className="spinner" /> Loading fleet registry…
          </div>
        ) : machines.length === 0 ? (
          <div style={{ padding: '0 1.35rem 1.4rem' }}>
            <div className="empty-state">
              <span className="empty-icon">
                <Server size={22} />
              </span>
              <h3>No machines in the registry</h3>
              <p>Register the first asset to generate its QR label, digital twin, and telemetry thresholds.</p>
              <Link to="/machines/register" className="btn btn-primary btn-sm" style={{ marginTop: '0.35rem' }}>
                <PlusCircle size={14} /> Register machine
              </Link>
            </div>
          </div>
        ) : (
          <div className="table-wrap" style={{ border: 'none', borderRadius: 0, borderTop: '1px solid var(--line)' }}>
            <table className="table admin-table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Category</th>
                  <th>Telemetry thresholds</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {machines.map((machine) => {
                  const thresholds = machine.sensorConfig?.thresholds || {};
                  const StatusIcon = STATUS_ICON[machine.status] || Wrench;
                  const statusClass = STATUS_CLASS[machine.status] || 'badge-neutral';
                  const isProtected = machine.machineId === 'MACHINE-001';

                  return (
                    <tr key={machine.machineId}>
                      <td>
                        <div className="tech-cell">
                          <span className="mini-avatar">
                            <Cpu size={14} />
                          </span>
                          <div>
                            <span className="tech-badge" style={{ color: 'var(--accent-strong)' }}>
                              {machine.machineId}
                            </span>
                            <span className="tech-name">{machine.name}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="comp-chip">{machine.category}</span>
                      </td>
                      <td>
                        <div className="thresh-stack">
                          <span>
                            Temp <strong>{thresholds.temperatureMaxC ?? '—'} °C</strong>
                          </span>
                          <span>
                            Vib <strong>{thresholds.vibrationMaxMmS ?? '—'} mm/s</strong>
                          </span>
                          <span>
                            Torque <strong>{thresholds.torqueMaxNm ?? '—'} Nm</strong>
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${statusClass}`}>
                          <StatusIcon size={12} /> {machine.status}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <Link to={`/machines/${machine.machineId}`} className="btn btn-secondary btn-sm">
                            Manage <ArrowUpRight size={13} />
                          </Link>
                          {!isProtected && (
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDelete(machine.machineId)}
                              aria-label={`Delete ${machine.machineId}`}
                              title={`Delete ${machine.machineId}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
