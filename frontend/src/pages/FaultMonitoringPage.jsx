import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { AlertTriangle, CheckCircle2, Wrench } from 'lucide-react';
import api from '../services/api.js';

export default function FaultMonitoringPage() {
  const { machineId = 'MACHINE-001' } = useParams();
  const [readings, setReadings] = useState([]);
  const [faults, setFaults] = useState([]);
  const [scenario, setScenario] = useState('NORMAL');

  const loadTelemetry = () => {
    api.get(`/telemetry/${machineId}`).then((res) => {
      setReadings(res.data.readings || []);
      setFaults(res.data.faults || []);
      setScenario(res.data.scenario || 'NORMAL');
    });
  };

  useEffect(() => {
    loadTelemetry();
    const socket = io('/', { path: '/socket.io' });

    socket.on('telemetry:update', (tick) => {
      if (tick.machineId === machineId.toUpperCase()) {
        setReadings((prev) => [...prev.slice(-19), tick]);
      }
    });

    socket.on('fault:detected', (fault) => {
      if (fault.machineId === machineId.toUpperCase()) {
        setFaults((prev) => [fault, ...prev]);
      }
    });

    return () => socket.disconnect();
  }, [machineId]);

  const handleScenarioChange = async (nextScenario) => {
    await api.post(`/telemetry/${machineId}/simulate`, { scenario: nextScenario });
    setScenario(nextScenario);
    loadTelemetry();
  };

  const handleResolveFault = async (faultId) => {
    await api.patch(`/telemetry/faults/${faultId}/resolve`);
    loadTelemetry();
  };

  const latest = readings[readings.length - 1] || {
    temperatureC: 56.0,
    rpm: 1480,
    vibrationMmS: 1.8,
    torqueNm: 48.0,
    operatingStatus: 'NORMAL',
    source: 'SIMULATED'
  };

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1>Machine Telemetry & Rule-Based Fault Detection ({machineId})</h1>
          <p>
            Stream Source: <span className="badge badge-warn">{latest.source || 'SIMULATED'} SENSOR DATA</span>
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          {['NORMAL', 'OVERHEAT', 'BEARING_WEAR', 'OVERLOAD'].map((sc) => (
            <button
              key={sc}
              className={`btn ${scenario === sc ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => handleScenarioChange(sc)}
            >
              Simulate: {sc}
            </button>
          ))}
        </div>
      </div>

      <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Stator / Casing Temp</span>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: latest.temperatureC > 75 ? '#ef4444' : '#22c55e' }}>
            {latest.temperatureC} °C
          </div>
          <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Max Threshold: 75.0 °C</span>
        </div>

        <div className="card">
          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Rotor Speed</span>
          <div style={{ fontSize: '1.85rem', fontWeight: 700 }}>{latest.rpm} RPM</div>
          <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Nominal: 1400 – 1550 RPM</span>
        </div>

        <div className="card">
          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Bearing Vibration</span>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: latest.vibrationMmS > 4.5 ? '#dc2626' : '#0f4c81' }}>
            {latest.vibrationMmS} mm/s
          </div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Max Threshold: 4.5 mm/s</span>
        </div>

        <div className="card">
          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Shaft Torque</span>
          <div style={{ fontSize: '1.85rem', fontWeight: 700, color: latest.torqueNm > 65 ? '#d97706' : 'var(--text-primary)' }}>
            {latest.torqueNm} Nm
          </div>
          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Max Threshold: 65.0 Nm</span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <h2 style={{ fontSize: '1.05rem', marginBottom: '0.85rem' }}>Detected Fault Records & Recommended XR Procedures</h2>
        {faults.length === 0 ? (
          <p style={{ color: '#94a3b8', fontSize: '0.86rem' }}>No faults recorded. Trigger a simulation scenario above to test threshold rules.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Fault Type</th>
                <th>Parameter</th>
                <th>Observed / Threshold</th>
                <th>Affected Component</th>
                <th>Recommended Action</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {faults.map((f) => (
                <tr key={f._id}>
                  <td><strong>{f.faultType}</strong></td>
                  <td>{f.parameterName}</td>
                  <td className="mono">{f.observedValue} / {f.thresholdValue}</td>
                  <td><span className="badge badge-info">{f.affectedComponentKey}</span></td>
                  <td>
                    <Link to={`/procedures/${f.recommendedProcedureCode}`} className="btn btn-primary" style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}>
                      <Wrench size={13} /> Run {f.recommendedProcedureCode}
                    </Link>
                  </td>
                  <td>
                    {f.resolved ? (
                      <span className="badge badge-ok"><CheckCircle2 size={12} /> RESOLVED</span>
                    ) : (
                      <button className="btn btn-secondary" style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }} onClick={() => handleResolveFault(f._id)}>
                        <AlertTriangle size={12} /> Mark Resolved
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
