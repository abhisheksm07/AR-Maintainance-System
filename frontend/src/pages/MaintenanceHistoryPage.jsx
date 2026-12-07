import React, { useEffect, useState, useCallback } from 'react';
import api from '../services/api.js';

export default function MaintenanceHistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/maintenance/history');
      setHistory(res.data.history || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <main className="page-container">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>Maintenance Audit Log & Progress History</h1>
          <p>Tracks technician work orders and 3D component fault resolutions across Web, Unity Digital Twin, AR, and VR sessions.</p>
        </div>
        <button className="btn btn-secondary" onClick={loadHistory} disabled={loading}>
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
            {history.map((h) => (
              <tr key={h._id}>
                <td className="mono"><strong>{h.machineId}</strong></td>
                <td className="mono">{h.procedureCode}</td>
                <td>{h.technicianName} ({h.technicianBadgeId})</td>
                <td>
                  <span className={`badge ${h.executionMode === 'UNITY_DIGITAL_TWIN' ? 'badge-warn' : 'badge-info'}`}>
                    {h.executionMode}
                  </span>
                </td>
                <td style={{ fontSize: '0.82rem', maxWidth: '320px' }}>
                  {h.notes || `${h.completedSteps?.length || 0} steps completed`}
                </td>
                <td>
                  <span className={`badge ${h.status === 'COMPLETED' ? 'badge-ok' : 'badge-warn'}`}>
                    {h.status}
                  </span>
                </td>
                <td style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  {new Date(h.completedAt || h.createdAt).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
