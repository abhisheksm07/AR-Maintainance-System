import React, { useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import api from '../services/api.js';

export default function MaintenanceHistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/maintenance/history');
      setHistory(res.data.history || []);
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
    let mainNote = parts[0] || 'Resolved component fault';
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

  return (
    <main className="page-container">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>Maintenance Audit Log & Progress History</h1>
          <p>Tracks technician work orders and 3D component fault resolutions across Web, Unity Digital Twin, AR, and VR sessions.</p>
        </div>
        <button className="btn btn-secondary" onClick={() => loadHistory(false)} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh Audit Log'}
        </button>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Machine ID</th>
              <th>Procedure / Action</th>
              <th>Technician</th>
              <th>Execution Mode</th>
              <th>Resolution / Audit Notes</th>
              <th>Status</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h) => {
              const parsed = parseNotes(h);
              const stepCount = parsed.steps.length || 3;
              return (
                <tr key={h._id}>
                  <td className="mono"><strong>{h.machineId}</strong></td>
                  <td className="mono">{h.procedureCode}</td>
                  <td>{h.technicianName} ({h.technicianBadgeId})</td>
                  <td>
                    <span className={`badge ${h.executionMode === 'UNITY_DIGITAL_TWIN' ? 'badge-warn' : 'badge-info'}`}>
                      {h.executionMode}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.82rem', maxWidth: '340px' }}>
                    <div><strong>{parsed.mainNote}</strong></div>
                    {parsed.component && <div style={{ color: '#38bdf8', marginTop: '2px' }}>Component: {parsed.component}</div>}
                    {parsed.cleared && <div style={{ color: '#f87171', marginTop: '2px' }}>Cleared Faults: {parsed.cleared}</div>}
                    {parsed.steps.length > 0 && (
                      <ul style={{ margin: '4px 0 0 16px', padding: 0, fontSize: '0.78rem', color: '#cbd5e1' }}>
                        {parsed.steps.map((s, idx) => (
                          <li key={idx}>
                            <strong>Step {s.stepNumber || idx + 1} ({s.label || 'Step'}):</strong> {s.stateChange || 'Completed'}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${h.status === 'COMPLETED' ? 'badge-ok' : 'badge-warn'}`}>
                      {h.status} ({stepCount}/3)
                    </span>
                  </td>
                  <td style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                    {new Date(h.completedAt || h.createdAt).toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}
