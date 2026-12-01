import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QrCode, Server, Activity, AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import api from '../services/api.js';

export default function MainDashboard() {
  const [machines, setMachines] = useState([]);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    api.get('/machines').then((res) => setMachines(res.data.machines || [])).catch(() => {});
    api.get('/maintenance/history').then((res) => setHistory(res.data.history || [])).catch(() => {});
  }, []);

  const criticalCount = machines.filter((m) => m.status === 'CRITICAL' || m.status === 'WARNING').length;

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1>Plant Maintenance Operations Dashboard</h1>
          <p>Real-time asset health, QR field identification, and Unity XR guided workflows.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <Link to="/scan" className="btn btn-primary">
            <QrCode size={16} /> Scan Machine QR
          </Link>
          <Link to="/machines" className="btn btn-secondary">
            <Server size={16} /> Machine Library
          </Link>
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Registered Industrial Assets</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: '0.25rem' }}>{machines.length}</div>
        </div>
        <div className="card">
          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Active Fault Alerts</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: '0.25rem', color: criticalCount ? '#ef4444' : '#22c55e' }}>
            {criticalCount}
          </div>
        </div>
        <div className="card">
          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Completed XR Work Orders</span>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, marginTop: '0.25rem', color: '#38bdf8' }}>
            {history.filter((h) => h.status === 'COMPLETED').length}
          </div>
        </div>
        <div className="card">
          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Telemetry Source</span>
          <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '0.5rem', color: '#fcd34d' }}>
            SIMULATED STREAM
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.9rem' }}>Monitored Machinery</h2>
          {machines.map((m) => (
            <div
              key={m.machineId}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.75rem',
                background: 'var(--bg-muted)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '6px',
                marginBottom: '0.6rem'
              }}
            >
              <div>
                <span className="mono" style={{ color: 'var(--accent-blue)', fontSize: '0.78rem', fontWeight: 700 }}>
                  {m.machineId}
                </span>
                <div style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>{m.name}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{m.location}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className={`badge ${m.status === 'OPERATIONAL' ? 'badge-ok' : 'badge-crit'}`}>
                  {m.status === 'OPERATIONAL' ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                  {m.status}
                </span>
                <Link to={`/machines/${m.machineId}`} className="btn btn-secondary" style={{ padding: '0.4rem 0.65rem' }}>
                  Open <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          ))}
        </div>

        <div className="card">
          <h2 style={{ fontSize: '1.05rem', marginBottom: '0.9rem' }}>Recent Maintenance Activity</h2>
          {history.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: '0.86rem' }}>
              No maintenance sessions logged yet. Open a machine procedure to begin.
            </p>
          ) : (
            history.slice(0, 5).map((item) => (
              <div
                key={item._id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '0.65rem 0',
                  borderBottom: '1px solid var(--border-subtle)',
                  fontSize: '0.84rem'
                }}
              >
                <div>
                  <strong>{item.machineId}</strong> — {item.procedureCode}
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                    {item.technicianName} • Mode: {item.executionMode}
                  </div>
                </div>
                <span className={`badge ${item.status === 'COMPLETED' ? 'badge-ok' : 'badge-warn'}`}>
                  {item.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
