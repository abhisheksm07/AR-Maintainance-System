import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Trash2 } from 'lucide-react';
import api from '../services/api.js';

export default function AdminDashboardPage() {
  const [machines, setMachines] = useState([]);

  const load = () => {
    api.get('/machines').then((res) => setMachines(res.data.machines || []));
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (machineId) => {
    if (!window.confirm(`Delete ${machineId} from registry?`)) return;
    await api.delete(`/machines/${machineId}`);
    load();
  };

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1>Administrator Fleet & Threshold Console</h1>
          <p>Manage registered machinery, download asset QR labels, and audit fleet readiness.</p>
        </div>
        <Link to="/machines/register" className="btn btn-primary">
          <PlusCircle size={16} /> Register Machine
        </Link>
      </div>

      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Machine ID</th>
              <th>Name</th>
              <th>Category</th>
              <th>Temp Max (°C)</th>
              <th>Vibration Max</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {machines.map((m) => (
              <tr key={m.machineId}>
                <td className="mono"><strong>{m.machineId}</strong></td>
                <td>{m.name}</td>
                <td>{m.category}</td>
                <td>{m.sensorConfig?.thresholds?.temperatureMaxC} °C</td>
                <td>{m.sensorConfig?.thresholds?.vibrationMaxMmS} mm/s</td>
                <td><span className="badge badge-ok">{m.status}</span></td>
                <td style={{ display: 'flex', gap: '0.5rem' }}>
                  <Link to={`/machines/${m.machineId}`} className="btn btn-secondary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.78rem' }}>
                    Manage
                  </Link>
                  {m.machineId !== 'MACHINE-001' && (
                    <button className="btn btn-danger" style={{ padding: '0.3rem 0.6rem' }} onClick={() => handleDelete(m.machineId)}>
                      <Trash2 size={13} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
