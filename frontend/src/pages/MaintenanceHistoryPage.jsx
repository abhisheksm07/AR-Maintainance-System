import React, { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import {
  CheckCircle2,
  Clock3,
  FileClock,
  Glasses,
  History,
  RefreshCw,
  Wrench,
  XCircle
} from 'lucide-react';
import api from '../services/api.js';

const STATUS_CLASS = {
  COMPLETED: 'badge-ok',
  IN_PROGRESS: 'badge-warn',
  ABORTED: 'badge-crit'
};

function initialsOf(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'OP'
  );
}

function formatStamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { date: '—', time: '' };
  }
  return {
    date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
  };
}

export default function MaintenanceHistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/maintenance/history');
      setHistory(res.data.history || []);
    } catch {
      // Keep the last known audit trail when a background refresh fails.
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
    const socketUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
    const socket = io(socketUrl, { transports: ['websocket', 'polling'] });
    socket.on('audit:created', (record) => {
      setHistory((prev) => (prev.some((item) => item._id === record._id) ? prev : [record, ...prev]));
    });
    const timer = setInterval(() => loadHistory(true), 4000);
    return () => {
      socket.disconnect();
      clearInterval(timer);
    };
  }, [loadHistory]);

  const parseNotes = (h) => {
    const notes = h.notes || '';
    const parts = notes.split(' | ').map((p) => p.trim());
    const mainNote = parts[0] || 'Resolved component fault';
    let component = '';
    let cleared = '';

    for (let i = 1; i < parts.length; i++) {
      const part = parts[i];
      if (part.startsWith('Component:')) {
        component = part.replace('Component:', '').trim();
      } else if (part.startsWith('Cleared:')) {
        cleared = part.replace('Cleared:', '').trim();
      }
    }

    const steps = h.completedSteps || [];
    return { mainNote, component, cleared, steps };
  };

  const completedCount = history.filter((item) => item.status === 'COMPLETED').length;
  const openCount = history.filter((item) => item.status === 'IN_PROGRESS').length;
  const xrCount = history.filter((item) => item.executionMode && item.executionMode !== 'WEB').length;

  return (
    <main className="page-container">
      <div className="page-header">
        <div className="page-heading">
          <span className="eyebrow">Audit trail · Session ledger</span>
          <h1>
            Maintenance <span className="title-accent">history</span>
          </h1>
          <p>
            Every technician work order and 3D component fault resolution, captured across Web, Unity
            Digital Twin, AR, and VR sessions.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => loadHistory(false)}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'spin' : undefined} />
            {loading ? 'Refreshing…' : 'Refresh audit log'}
          </button>
        </div>
      </div>

      <div className="grid-4 history-stats">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Total sessions logged</span>
            <span className="stat-icon tone-blue">
              <FileClock size={18} />
            </span>
          </div>
          <div className="stat-value">{history.length}</div>
          <div className="stat-foot">
            <History size={13} /> Work orders in the audit ledger
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">Completed procedures</span>
            <span className="stat-icon tone-green">
              <CheckCircle2 size={18} />
            </span>
          </div>
          <div className="stat-value">{completedCount}</div>
          <div className="stat-foot">
            {completedCount > 0 ? 'Verified and closed on the floor' : 'No verified sessions yet'}
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-label">In progress</span>
            <span className="stat-icon tone-amber">
              <Clock3 size={18} />
            </span>
          </div>
          <div className="stat-value">{openCount}</div>
          <div className="stat-foot">
            {openCount > 0 ? 'Sessions still awaiting step verification' : 'No open sessions right now'}
          </div>
        </div>

        <div className="stat-card is-dark">
          <div className="stat-top">
            <span className="stat-label">Immersive XR sessions</span>
            <span className="stat-icon" style={{ background: 'rgba(255,90,31,0.16)', color: 'var(--accent)' }}>
              <Glasses size={18} />
            </span>
          </div>
          <div className="stat-value">{xrCount}</div>
          <div className="stat-foot">
            <Wrench size={13} /> Executed in Unity AR, VR, or digital twin
          </div>
        </div>
      </div>

      <section className="card card-flush" aria-labelledby="audit-ledger-title">
        <div className="section-head" style={{ padding: '1.3rem 1.35rem 1.05rem', marginBottom: 0 }}>
          <div>
            <span className="section-kicker">Chronological record</span>
            <h2 className="section-title" id="audit-ledger-title">
              <History size={18} /> Session audit log
            </h2>
            <p className="section-sub">
              Updates arrive live as technicians finish steps and resolve component faults.
            </p>
          </div>
          <span className="badge badge-neutral">{history.length} records</span>
        </div>

        {loading && history.length === 0 ? (
          <div className="loading-state">
            <span className="spinner" /> Loading audit trail…
          </div>
        ) : history.length === 0 ? (
          <div style={{ padding: '0 1.35rem 1.4rem' }}>
            <div className="empty-state">
              <span className="empty-icon">
                <History size={22} />
              </span>
              <h3>No maintenance sessions recorded</h3>
              <p>
                Start a guided procedure from any machine profile. Completed and in-progress sessions will
                appear here automatically.
              </p>
            </div>
          </div>
        ) : (
          <div className="table-wrap" style={{ border: 'none', borderRadius: 0, borderTop: '1px solid var(--line)' }}>
            <table className="table audit-table">
              <thead>
                <tr>
                  <th>Asset / procedure</th>
                  <th>Technician</th>
                  <th>Execution mode</th>
                  <th>Resolution / audit notes</th>
                  <th>Status</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {history.map((record) => {
                  const parsed = parseNotes(record);
                  const stamp = formatStamp(record.completedAt || record.createdAt);
                  const statusClass = STATUS_CLASS[record.status] || 'badge-neutral';
                  const StatusIcon =
                    record.status === 'COMPLETED'
                      ? CheckCircle2
                      : record.status === 'ABORTED'
                        ? XCircle
                        : Clock3;

                  return (
                    <tr key={record._id}>
                      <td>
                        <div className="audit-code">
                          <strong>{record.machineId}</strong>
                          <span>{record.procedureCode}</span>
                        </div>
                      </td>
                      <td>
                        <div className="tech-cell">
                          <span className="mini-avatar">{initialsOf(record.technicianName)}</span>
                          <div>
                            <span className="tech-name">{record.technicianName}</span>
                            <span className="tech-badge">{record.technicianBadgeId || 'TECH-000'}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            record.executionMode === 'WEB'
                              ? 'badge-info'
                              : record.executionMode === 'UNITY_DIGITAL_TWIN'
                                ? 'badge-warn'
                                : 'badge-accent'
                          }`}
                        >
                          {record.executionMode || 'WEB'}
                        </span>
                      </td>
                      <td>
                        <div className="audit-note">
                          <div className="audit-note-main">{parsed.mainNote}</div>
                          {(parsed.component || parsed.cleared) && (
                            <div className="audit-note-meta">
                              {parsed.component && (
                                <div className="audit-meta-line">
                                  <strong>Component:</strong> {parsed.component}
                                </div>
                              )}
                              {parsed.cleared && (
                                <div className="audit-meta-line is-cleared">
                                  <strong>Cleared faults:</strong> {parsed.cleared}
                                </div>
                              )}
                            </div>
                          )}
                          {parsed.steps.length > 0 && (
                            <ul className="audit-steps">
                              {parsed.steps.map((step, index) => (
                                <li className="audit-step" key={index}>
                                  <strong>
                                    Step {step.stepNumber || index + 1}
                                    {step.label ? ` (${step.label})` : ''}:
                                  </strong>{' '}
                                  {step.stateChange || 'Completed'}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${statusClass}`}>
                          <StatusIcon size={12} /> {(record.status || 'IN_PROGRESS').replace('_', ' ')}
                        </span>
                        {parsed.steps.length > 0 && (
                          <div className="mono" style={{ marginTop: '0.35rem', fontSize: '0.56rem', color: 'var(--text-3)' }}>
                            {parsed.steps.length} step{parsed.steps.length === 1 ? '' : 's'} logged
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="time-cell">
                          {stamp.date}
                          {stamp.time && <span>{stamp.time}</span>}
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
