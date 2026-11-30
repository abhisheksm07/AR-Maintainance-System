import React, { useEffect, useState } from 'react';
import api from '../services/api.js';

export default function MaintenanceHistoryPage() {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    api.get('/maintenance/history').then((res) => setHistory(res.data.history || []));
  }, []);

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1>Maintenance Audit Log & Progress History</h1>
          <p>Tracks technician work orders across Web, Unity 3D Digital Twin, AR Foundation, and VR Training sessions.</p>
        </div>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Machine ID</th>
              <th>Procedure</th>
              <th>Technician</th>
              <th>Execution Mode</th>
              <th>Steps Completed</th>
              <th>Status</th>
              <th>Started</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h) => (
              <tr key={h._id}>
                <td className="mono"><strong>{h.machineId}</strong></td>
                <td className="mono">{h.procedureCode}</td>
                <td>{h.technicianName} ({h.technicianBadgeId})</td>
                <td><span className="badge badge-info">{h.executionMode}</span></td>
                <td>{h.completedSteps?.length || 0} steps</td>
                <td>
                  <span className={`badge ${h.status === 'COMPLETED' ? 'badge-ok' : 'badge-warn'}`}>
                    {h.status}
                  </span>
                </td>
                <td style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  {new Date(h.createdAt).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
